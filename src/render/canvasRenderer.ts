import { clamp, lerp } from '../sim/rng';
import {
  BIOME_INDEX,
  CELL_SIZE,
  GRID_COLS,
  GRID_ROWS,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from '../sim/terrain';
import type { OverlayMode, Plant, ToolMode } from '../sim/types';
import type { EvolutionWorld } from '../sim/world';
import { drawCreatureBody } from './creatureDraw';

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

export interface RenderOptions {
  overlayMode: OverlayMode;
  showVision: boolean;
  selectedCreatureId: number | null;
  highlightedSpeciesId: number | null;
  activeTool: ToolMode;
  brushWorldPos: { x: number; y: number } | null;
  brushRadius: number;
}

const TERRAIN_W = 480;
const TERRAIN_H = 300;

export function screenToWorld(
  sx: number,
  sy: number,
  viewW: number,
  viewH: number,
  cam: CameraState,
): { x: number; y: number } {
  return {
    x: (sx - viewW * 0.5) / cam.zoom + cam.x,
    y: (sy - viewH * 0.5) / cam.zoom + cam.y,
  };
}

export function hitTestCreature(
  world: EvolutionWorld,
  wx: number,
  wy: number,
  zoom: number,
): number | null {
  let bestId: number | null = null;
  let bestDist2 = Infinity;
  const hitPad = 14 / Math.max(0.4, zoom);

  for (let i = 0; i < world.creatures.length; i++) {
    const c = world.creatures[i];
    const r = c.phenotype.radius * c.growthFactor * c.genome.bodyElongation + hitPad;
    const dx = c.x - wx;
    const dy = c.y - wy;
    const d2 = dx * dx + dy * dy;
    if (d2 <= r * r && d2 < bestDist2) {
      bestDist2 = d2;
      bestId = c.id;
    }
  }
  return bestId;
}

export class TerrariumRenderer {
  private readonly terrainCanvas: HTMLCanvasElement;
  private readonly terrainCtx: CanvasRenderingContext2D;
  private readonly terrainImg: ImageData;

  private readonly overlayCanvas: HTMLCanvasElement;
  private readonly overlayCtx: CanvasRenderingContext2D;
  private readonly overlayImg: ImageData;

  private lastSeasonSnap = -1;
  private lastIceSnap = 0;
  private lastTempOffset = 0;

  constructor() {
    this.terrainCanvas = document.createElement('canvas');
    this.terrainCanvas.width = TERRAIN_W;
    this.terrainCanvas.height = TERRAIN_H;
    this.terrainCtx = this.terrainCanvas.getContext('2d')!;
    this.terrainImg = this.terrainCtx.createImageData(TERRAIN_W, TERRAIN_H);

    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.width = GRID_COLS;
    this.overlayCanvas.height = GRID_ROWS;
    this.overlayCtx = this.overlayCanvas.getContext('2d')!;
    this.overlayImg = this.overlayCtx.createImageData(GRID_COLS, GRID_ROWS);
  }

  render(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    world: EvolutionWorld,
    cam: CameraState,
    opts: RenderOptions,
  ): void {
    // 1. Fond abyssal autour de la carte
    ctx.fillStyle = '#081016';
    ctx.fillRect(0, 0, viewW, viewH);

    const seasonDiff = Math.abs(world.seasonPhase - this.lastSeasonSnap);
    const iceDiff = Math.abs(world.iceAgeShift - this.lastIceSnap);
    const tempDiff = Math.abs(world.config.temperatureOffset - this.lastTempOffset);

    if (
      world.terrain.terrainDirty ||
      seasonDiff > 0.035 ||
      iceDiff > 0.03 ||
      tempDiff > 0.03
    ) {
      this.rebuildTerrainImage(world);
      world.terrain.terrainDirty = false;
      this.lastSeasonSnap = world.seasonPhase;
      this.lastIceSnap = world.iceAgeShift;
      this.lastTempOffset = world.config.temperatureOffset;
    }

    ctx.save();
    ctx.translate(viewW * 0.5, viewH * 0.5);
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-cam.x, -cam.y);

    // Ombre extérieure du terrarium
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(-16, -12, WORLD_WIDTH + 32, WORLD_HEIGHT + 28);

    // 2. Carte terrain lissée
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.terrainCanvas, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // 3. Reflets discrets sur l'eau
    this.drawWaterShimmers(ctx, world);

    // 4. Calques analytiques ou brume toxique
    if (
      opts.overlayMode === 'thermal' ||
      opts.overlayMode === 'fertility' ||
      opts.overlayMode === 'pheromones'
    ) {
      this.rebuildOverlayImage(world, opts.overlayMode);
      ctx.save();
      ctx.globalAlpha = opts.overlayMode === 'pheromones' ? 0.68 : 0.56;
      ctx.drawImage(this.overlayCanvas, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
      ctx.restore();
    } else {
      this.drawToxinMist(ctx, world);
    }

    const halfW = (viewW * 0.5) / cam.zoom + 90;
    const halfH = (viewH * 0.5) / cam.zoom + 90;
    const minX = cam.x - halfW;
    const maxX = cam.x + halfW;
    const minY = cam.y - halfH;
    const maxY = cam.y + halfH;

    // 5. Cratères permanents/temporaires
    for (let i = 0; i < world.effects.length; i++) {
      const fx = world.effects[i];
      if (fx.kind !== 'crater') continue;
      const alpha = clamp(1 - fx.age / fx.duration, 0, 1);
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, fx.maxRadius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(28, 18, 12, ${alpha * 0.55})`;
      ctx.fill();
      ctx.strokeStyle = `rgba(234, 88, 12, ${alpha * 0.45})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // 6. Carcasses
    for (let i = 0; i < world.carcasses.length; i++) {
      const carc = world.carcasses[i];
      if (carc.x < minX || carc.x > maxX || carc.y < minY || carc.y > maxY) continue;
      const ratio = clamp(carc.energy / carc.maxEnergy, 0.15, 1);
      ctx.save();
      ctx.translate(carc.x, carc.y);
      ctx.fillStyle = `rgba(120, 72, 52, ${0.35 + ratio * 0.5})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, carc.radius * 1.15, carc.radius * 0.72, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = `rgba(226, 212, 194, ${0.25 + ratio * 0.45})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-carc.radius * 0.6, 0);
      ctx.lineTo(carc.radius * 0.6, 0);
      ctx.stroke();
      ctx.restore();
    }

    // 7. Flore
    const season = world.getSeason();
    for (let i = 0; i < world.plants.length; i++) {
      const p = world.plants[i];
      if (p.x < minX || p.x > maxX || p.y < minY || p.y > maxY) continue;
      this.drawPlant(ctx, p, season, world.simTime);
    }

    // 8. Traces discrètes au sol
    if (world.config.showTrails) {
      for (let i = 0; i < world.creatures.length; i++) {
        const c = world.creatures[i];
        if (c.trail.length < 2) continue;
        if (c.x < minX || c.x > maxX || c.y < minY || c.y > maxY) continue;
        ctx.beginPath();
        ctx.moveTo(c.trail[0].x, c.trail[0].y);
        for (let k = 1; k < c.trail.length; k++) {
          ctx.lineTo(c.trail[k].x, c.trail[k].y);
        }
        ctx.strokeStyle = 'rgba(15, 23, 42, 0.18)';
        ctx.lineWidth = Math.max(1, c.phenotype.radius * 0.35);
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    }

    // 9. Faune (sélectionnée dessinée en dernier pour être toujours nette)
    const nightFactor = clamp(1 - world.getDayLight(), 0, 0.85);
    let selectedCreature = null;

    for (let i = 0; i < world.creatures.length; i++) {
      const c = world.creatures[i];
      if (c.id === opts.selectedCreatureId) {
        selectedCreature = c;
        continue;
      }
      if (c.x < minX || c.x > maxX || c.y < minY || c.y > maxY) continue;
      const sp = world.speciesMap.get(c.speciesId);
      const inWater = world.terrain.biome[world.terrain.getCellIndex(c.x, c.y)] === BIOME_INDEX.water;

      drawCreatureBody(ctx, c, {
        overlayMode: opts.overlayMode,
        speciesHue: sp?.hue,
        isSelected: false,
        isSpeciesHighlighted:
          opts.highlightedSpeciesId !== null && c.speciesId === opts.highlightedSpeciesId,
        showVision: opts.showVision && cam.zoom > 0.55,
        inWater,
        nightFactor,
      });
    }

    if (selectedCreature) {
      const sp = world.speciesMap.get(selectedCreature.speciesId);
      const inWater =
        world.terrain.biome[world.terrain.getCellIndex(selectedCreature.x, selectedCreature.y)] ===
        BIOME_INDEX.water;
      drawCreatureBody(ctx, selectedCreature, {
        overlayMode: opts.overlayMode,
        speciesHue: sp?.hue,
        isSelected: true,
        isSpeciesHighlighted: false,
        showVision: true,
        inWater,
        nightFactor,
      });
    }

    // 10. Effets visuels éphémères
    for (let i = 0; i < world.effects.length; i++) {
      const fx = world.effects[i];
      if (fx.kind === 'crater') continue;
      const t = clamp(fx.age / fx.duration, 0, 1);
      const alpha = (1 - t) * (fx.kind === 'shockwave' ? 0.85 : 0.72);
      ctx.beginPath();
      ctx.arc(fx.x, fx.y, Math.max(2, fx.radius), 0, Math.PI * 2);
      ctx.strokeStyle = fx.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = fx.kind === 'shockwave' ? 6 * (1 - t * 0.6) : 2;
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 11. Voile jour/nuit & nuage de cendres
    const dayLight = world.getDayLight();
    if (dayLight < 0.88) {
      const nightAlpha = clamp((0.88 - dayLight) * 0.36, 0, 0.28);
      ctx.fillStyle = `rgba(9, 17, 38, ${nightAlpha})`;
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    }
    if (world.ashCloud > 0.02) {
      ctx.fillStyle = `rgba(55, 38, 28, ${world.ashCloud * 0.32})`;
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    }

    // 12. Bordure du terrarium et curseur pinceau
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    if (opts.activeTool !== 'inspect' && opts.brushWorldPos) {
      const colors: Record<ToolMode, string> = {
        inspect: '#38bdf8',
        feed: '#4ade80',
        mutagen: '#c084fc',
        toxin: '#a855f7',
        mountain: '#94a3b8',
        water: '#38bdf8',
        clear: '#facc15',
      };
      ctx.beginPath();
      ctx.arc(opts.brushWorldPos.x, opts.brushWorldPos.y, opts.brushRadius, 0, Math.PI * 2);
      ctx.strokeStyle = colors[opts.activeTool];
      ctx.lineWidth = 2 / cam.zoom;
      ctx.setLineDash([6 / cam.zoom, 4 / cam.zoom]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  private drawWaterShimmers(ctx: CanvasRenderingContext2D, world: EvolutionWorld): void {
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.16)';
    ctx.lineWidth = 1.4;
    const t = world.simTime;
    for (let row = 1; row < GRID_ROWS - 1; row += 2) {
      for (let col = 1; col < GRID_COLS - 1; col += 3) {
        const idx = row * GRID_COLS + col;
        if (world.terrain.biome[idx] !== BIOME_INDEX.water) continue;
        const wx = (col + 0.5) * CELL_SIZE + Math.sin(t * 0.8 + row) * 4;
        const wy = (row + 0.5) * CELL_SIZE;
        ctx.beginPath();
        ctx.moveTo(wx - 8, wy);
        ctx.quadraticCurveTo(wx, wy - 2.5, wx + 8, wy);
        ctx.stroke();
      }
    }
  }

  private drawToxinMist(ctx: CanvasRenderingContext2D, world: EvolutionWorld): void {
    for (let row = 0; row < GRID_ROWS; row++) {
      for (let col = 0; col < GRID_COLS; col++) {
        const tox = world.terrain.toxin[row * GRID_COLS + col];
        if (tox < 0.08) continue;
        ctx.fillStyle = `rgba(168, 85, 247, ${clamp(tox * 0.34, 0, 0.55)})`;
        ctx.fillRect(col * CELL_SIZE, row * CELL_SIZE, CELL_SIZE + 1, CELL_SIZE + 1);
      }
    }
  }

  private drawPlant(
    ctx: CanvasRenderingContext2D,
    p: Plant,
    season: string,
    simTime: number,
  ): void {
    const scale = clamp(0.45 + (p.energy / p.maxEnergy) * 0.65, 0.42, 1.12);
    const sway = Math.sin(simTime * 1.4 + p.x * 0.03 + p.variant * 6) * 0.8;

    ctx.save();
    ctx.translate(p.x, p.y);

    if (p.kind === 'tree') {
      const r = p.radius * scale;
      // Ombre
      ctx.beginPath();
      ctx.ellipse(3, 4, r * 1.08, r * 0.92, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
      ctx.fill();

      const canopyColor =
        season === 'autumn'
          ? p.variant > 0.5
            ? '#d97706'
            : '#b45309'
          : season === 'winter'
            ? '#3b6e61'
            : p.variant > 0.5
              ? '#166534'
              : '#15803d';

      ctx.beginPath();
      ctx.arc(sway * 0.4, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = canopyColor;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(-r * 0.22 + sway * 0.6, -r * 0.22, r * 0.62, 0, Math.PI * 2);
      ctx.fillStyle =
        season === 'autumn'
          ? '#f59e0b'
          : season === 'winter'
            ? 'rgba(226, 232, 240, 0.52)'
            : '#22c55e';
      ctx.fill();
    } else if (p.kind === 'berry') {
      const r = p.radius * scale;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = season === 'autumn' ? '#65a30d' : '#16a34a';
      ctx.fill();
      if (p.energy > p.maxEnergy * 0.35) {
        ctx.fillStyle = p.variant > 0.5 ? '#fb7185' : '#f59e0b';
        for (const [bx, by] of [
          [-r * 0.4, -r * 0.2],
          [r * 0.35, -r * 0.3],
          [0, r * 0.35],
        ]) {
          ctx.beginPath();
          ctx.arc(bx, by, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (p.kind === 'cactus') {
      const r = p.radius * scale;
      ctx.fillStyle = '#15803d';
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.55, r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-r * 0.55, -r * 0.1, r * 0.28, r * 0.52, -0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(r * 0.55, r * 0.1, r * 0.28, r * 0.48, 0.35, 0, Math.PI * 2);
      ctx.fill();
      if (season === 'spring' && p.variant > 0.45) {
        ctx.beginPath();
        ctx.arc(0, -r * 0.82, 2, 0, Math.PI * 2);
        ctx.fillStyle = '#f472b6';
        ctx.fill();
      }
    } else if (p.kind === 'lichen') {
      const r = p.radius * scale;
      ctx.fillStyle = 'rgba(134, 239, 172, 0.65)';
      ctx.beginPath();
      ctx.arc(-r * 0.25, 0, r * 0.68, 0, Math.PI * 2);
      ctx.arc(r * 0.32, r * 0.12, r * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // grass
      const r = p.radius * scale;
      ctx.strokeStyle = season === 'autumn' ? '#a3a837' : '#4ade80';
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      for (const bx of [-2.4, 0, 2.4]) {
        ctx.beginPath();
        ctx.moveTo(bx, 2);
        ctx.quadraticCurveTo(bx + sway, -r * 0.6, bx * 1.3 + sway * 1.4, -r * 1.1);
        ctx.stroke();
      }
      if (season === 'spring' && p.variant > 0.65) {
        ctx.beginPath();
        ctx.arc(sway, -r * 1.05, 1.5, 0, Math.PI * 2);
        ctx.fillStyle = p.variant > 0.82 ? '#fde047' : '#f9a8d4';
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private rebuildTerrainImage(world: EvolutionWorld): void {
    const data = this.terrainImg.data;
    const tGrid = world.terrain;
    const season = world.getSeason();
    const snowShift =
      (season === 'winter' ? 0.14 : season === 'autumn' ? 0.04 : 0) -
      world.iceAgeShift * 0.85 -
      world.config.temperatureOffset * 0.5;

    const sampleElev = (c: number, r: number): number =>
      tGrid.elevation[
        clamp(r, 0, GRID_ROWS - 1) * GRID_COLS + clamp(c, 0, GRID_COLS - 1)
      ];
    const cellSlope = (c: number, r: number): number =>
      (sampleElev(c - 1, r) - sampleElev(c + 1, r)) * 11 +
      (sampleElev(c, r - 1) - sampleElev(c, r + 1)) * 11;

    for (let py = 0; py < TERRAIN_H; py++) {
      const gy = (py / (TERRAIN_H - 1)) * (GRID_ROWS - 1);
      const y0 = Math.floor(gy);
      const y1 = Math.min(GRID_ROWS - 1, y0 + 1);
      const ty = gy - y0;

      for (let px = 0; px < TERRAIN_W; px++) {
        const gx = (px / (TERRAIN_W - 1)) * (GRID_COLS - 1);
        const x0 = Math.floor(gx);
        const x1 = Math.min(GRID_COLS - 1, x0 + 1);
        const tx = gx - x0;

        const i00 = y0 * GRID_COLS + x0;
        const i10 = y0 * GRID_COLS + x1;
        const i01 = y1 * GRID_COLS + x0;
        const i11 = y1 * GRID_COLS + x1;

        const elev = lerp(
          lerp(tGrid.elevation[i00], tGrid.elevation[i10], tx),
          lerp(tGrid.elevation[i01], tGrid.elevation[i11], tx),
          ty,
        );
        const moist = lerp(
          lerp(tGrid.moisture[i00], tGrid.moisture[i10], tx),
          lerp(tGrid.moisture[i01], tGrid.moisture[i11], tx),
          ty,
        );
        const temp = lerp(
          lerp(tGrid.baseTemp[i00], tGrid.baseTemp[i10], tx),
          lerp(tGrid.baseTemp[i01], tGrid.baseTemp[i11], tx),
          ty,
        );

        // Ombrage topographique lissé (sans effet de grille)
        const slope = lerp(
          lerp(cellSlope(x0, y0), cellSlope(x1, y0), tx),
          lerp(cellSlope(x0, y1), cellSlope(x1, y1), tx),
          ty,
        );
        const shade = clamp(1 + slope * 0.28, 0.76, 1.2);

        // Micro-grain organique déterministe léger
        const grain = (((px * 73856093) ^ (py * 19349663)) & 15) / 15 - 0.5;

        let r = 0;
        let g = 0;
        let b = 0;

        if (elev < 0.34) {
          // Eau avec profondeur progressive
          const depth = clamp(elev / 0.34, 0, 1);
          r = lerp(11, 34, depth);
          g = lerp(46, 108, depth);
          b = lerp(74, 134, depth);
          if (elev > 0.315) {
            // Liseré turquoise près du rivage
            const foam = (elev - 0.315) / 0.025;
            r = lerp(r, 78, foam * 0.45);
            g = lerp(g, 165, foam * 0.45);
            b = lerp(b, 176, foam * 0.45);
          }
        } else if (elev >= 0.83) {
          // Montagne rocheuse + cimes enneigées
          const snow = clamp((elev - 0.86) * 8 + snowShift * 2, 0, 1);
          r = lerp(84, 224, snow) * shade;
          g = lerp(92, 234, snow) * shade;
          b = lerp(104, 245, snow) * shade;
        } else if (elev < 0.39) {
          // Plage / rivage
          r = 178 * shade;
          g = 158 * shade;
          b = 112 * shade;
        } else {
          // Biomes terrestres avec transitions continues
          const effTemp = temp - snowShift;
          if (effTemp < 0.27) {
            // Toundra / manteau neigeux
            const snowCover = clamp((0.27 - effTemp) * 4.5, 0, 1);
            r = lerp(106, 208, snowCover) * shade;
            g = lerp(126, 224, snowCover) * shade;
            b = lerp(124, 236, snowCover) * shade;
          } else if (temp > 0.67 && moist < 0.42) {
            // Désert doré
            const arid = clamp((temp - 0.62) * 2.5, 0, 1);
            r = lerp(164, 206, arid) * shade;
            g = lerp(142, 168, arid) * shade;
            b = lerp(86, 98, arid) * shade;
          } else {
            // Prairie <-> Forêt selon humidité et saison
            const lush = clamp((moist - 0.32) / 0.42, 0, 1);
            const springBoost = season === 'spring' ? 1.06 : season === 'autumn' ? 0.94 : 1;
            r = lerp(74, 38, lush) * (season === 'autumn' ? 1.25 : 1) * shade;
            g = lerp(118, 88, lush) * springBoost * shade;
            b = lerp(62, 54, lush) * shade;
          }
        }

        const outIdx = (py * TERRAIN_W + px) * 4;
        data[outIdx] = clamp(Math.round(r + grain * 9), 0, 255);
        data[outIdx + 1] = clamp(Math.round(g + grain * 9), 0, 255);
        data[outIdx + 2] = clamp(Math.round(b + grain * 9), 0, 255);
        data[outIdx + 3] = 255;
      }
    }

    this.terrainCtx.putImageData(this.terrainImg, 0, 0);
  }

  private rebuildOverlayImage(world: EvolutionWorld, mode: OverlayMode): void {
    const data = this.overlayImg.data;
    const tGrid = world.terrain;
    const count = GRID_COLS * GRID_ROWS;

    for (let i = 0; i < count; i++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      if (mode === 'thermal') {
        const t = clamp(tGrid.temp[i], 0, 1);
        if (t < 0.5) {
          const u = t * 2;
          r = lerp(30, 56, u);
          g = lerp(80, 210, u);
          b = lerp(240, 170, u);
        } else {
          const u = (t - 0.5) * 2;
          r = lerp(56, 244, u);
          g = lerp(210, 72, u);
          b = lerp(170, 42, u);
        }
        a = 195;
      } else if (mode === 'fertility') {
        const f = clamp(tGrid.fertility[i] / 1.2, 0, 1);
        r = lerp(42, 34, f);
        g = lerp(48, 215, f);
        b = lerp(58, 128, f);
        a = 195;
      } else if (mode === 'pheromones') {
        const pf = clamp(tGrid.pheroFood[i] * 1.4, 0, 1);
        const pa = clamp(tGrid.pheroAlarm[i] * 1.6, 0, 1);
        const pm = clamp(tGrid.pheroMate[i] * 1.6, 0, 1);
        r = clamp(pa * 255 + pm * 180, 0, 255);
        g = clamp(pf * 245 + pm * 60, 0, 255);
        b = clamp(pm * 255 + pf * 90, 0, 255);
        a = clamp((pf + pa + pm) * 210, 0, 230);
      }

      const off = i * 4;
      data[off] = Math.round(r);
      data[off + 1] = Math.round(g);
      data[off + 2] = Math.round(b);
      data[off + 3] = Math.round(a);
    }

    this.overlayCtx.putImageData(this.overlayImg, 0, 0);
  }
}
