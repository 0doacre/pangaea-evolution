import { clamp, fbm2D, lerp } from './rng';
import type { BiomeType, PresetId, WorldConfig } from './types';

export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 1500;
export const CELL_SIZE = 25;
export const GRID_COLS = WORLD_WIDTH / CELL_SIZE; // 96
export const GRID_ROWS = WORLD_HEIGHT / CELL_SIZE; // 60
export const GRID_COUNT = GRID_COLS * GRID_ROWS; // 5760

export const BIOME_ORDER: readonly BiomeType[] = [
  'water',
  'sand',
  'meadow',
  'forest',
  'desert',
  'tundra',
  'mountain',
];

export const BIOME_INDEX: Record<BiomeType, number> = {
  water: 0,
  sand: 1,
  meadow: 2,
  forest: 3,
  desert: 4,
  tundra: 5,
  mountain: 6,
};

export const BIOME_LABELS: Record<BiomeType, string> = {
  water: 'Eau',
  sand: 'Rivage',
  meadow: 'Prairie',
  forest: 'Forêt',
  desert: 'Désert',
  tundra: 'Toundra',
  mountain: 'Montagne',
};

export class TerrainGrid {
  readonly elevation = new Float32Array(GRID_COUNT);
  readonly moisture = new Float32Array(GRID_COUNT);
  readonly baseTemp = new Float32Array(GRID_COUNT);
  readonly temp = new Float32Array(GRID_COUNT);
  readonly fertility = new Float32Array(GRID_COUNT);
  readonly toxin = new Float32Array(GRID_COUNT);
  readonly pheroFood = new Float32Array(GRID_COUNT);
  readonly pheroAlarm = new Float32Array(GRID_COUNT);
  readonly pheroMate = new Float32Array(GRID_COUNT);
  readonly biome = new Uint8Array(GRID_COUNT);

  private readonly scratch = new Float32Array(GRID_COUNT);
  terrainDirty = true;

  generate(preset: PresetId, seed: number): void {
    this.toxin.fill(0);
    this.pheroFood.fill(0);
    this.pheroAlarm.fill(0);
    this.pheroMate.fill(0);

    for (let row = 0; row < GRID_ROWS; row++) {
      const ny = row / (GRID_ROWS - 1);
      for (let col = 0; col < GRID_COLS; col++) {
        const nx = col / (GRID_COLS - 1);
        const idx = row * GRID_COLS + col;

        const n1 = fbm2D(nx * 4.2, ny * 2.8, seed + 11, 4);
        const n2 = fbm2D(nx * 6.5, ny * 4.5, seed + 101, 3);
        const n3 = fbm2D(nx * 3.1, ny * 2.3, seed + 211, 3);
        const warpX = (fbm2D(nx * 3.4, ny * 3.4, seed + 307, 3) - 0.5) * 0.14;
        const warpY = (fbm2D(nx * 3.4, ny * 3.4, seed + 409, 3) - 0.5) * 0.14;
        const wx = nx + warpX;
        const wy = ny + warpY;

        let elev = 0.52;
        let moist = 0.5;
        let bTemp = 0.52;

        if (preset === 'pangaea') {
          const dx = (wx - 0.5) * 1.95;
          const dy = (wy - 0.5) * 1.95;
          const distEdge = Math.sqrt(dx * dx + dy * dy);
          const edgeDrop = clamp((distEdge - 0.72) * 1.4, 0, 0.85);
          // Rivière sinueuse traversant le centre
          const riverY = 0.52 + Math.sin(nx * 7.2 + 0.6) * 0.14 + (n2 - 0.5) * 0.05;
          const riverDist = Math.abs(ny - riverY);
          const riverCut = riverDist < 0.045 && nx > 0.12 && nx < 0.88 ? (0.045 - riverDist) * 7.5 : 0;

          elev = clamp(0.45 + n1 * 0.48 - edgeDrop - riverCut, 0.05, 0.98);
          // Chaîne montagneuse au nord-ouest
          if (ny < 0.28 && nx < 0.62) {
            elev = clamp(elev + (0.28 - ny) * 0.95 * (0.6 + n2 * 0.6), 0.1, 0.98);
          }

          bTemp = clamp(0.18 + ny * 0.62 + (n3 - 0.5) * 0.18 - Math.max(0, elev - 0.7) * 0.5, 0.05, 0.95);
          moist = clamp(0.36 + n2 * 0.48 + (riverDist < 0.14 ? 0.22 : 0) - Math.max(0, bTemp - 0.65) * 0.4, 0.05, 0.98);
        } else if (preset === 'archipelago') {
          const islands = [
            { x: 0.25, y: 0.29, r: 0.23, temp: 0.48, moist: 0.62 }, // NO tempérée
            { x: 0.74, y: 0.27, r: 0.22, temp: 0.19, moist: 0.45 }, // NE froide
            { x: 0.28, y: 0.73, r: 0.23, temp: 0.64, moist: 0.72 }, // SO forêt tropicale
            { x: 0.75, y: 0.72, r: 0.22, temp: 0.78, moist: 0.26 }, // SE aride
          ];
          let bestShape = 0;
          let islandTemp = 0.5;
          let islandMoist = 0.5;
          for (const isl of islands) {
            const dx = (wx - isl.x) * 1.42;
            const dy = wy - isl.y;
            const d = Math.sqrt(dx * dx + dy * dy);
            const s = clamp(1 - d / isl.r, 0, 1);
            if (s > bestShape) {
              bestShape = s;
              islandTemp = isl.temp;
              islandMoist = isl.moist;
            }
          }
          // Petit îlot central servant de pont évolutif
          const midD = Math.hypot((wx - 0.5) * 1.45, wy - 0.5);
          const midS = clamp(1 - midD / 0.12, 0, 1) * 0.76;
          const shape = Math.max(bestShape, midS);

          elev = clamp(0.11 + shape * 0.66 + (n1 - 0.46) * 0.36 + (n2 - 0.5) * 0.14, 0.04, 0.95);
          bTemp = clamp(islandTemp + (n3 - 0.5) * 0.16, 0.06, 0.94);
          moist = clamp(islandMoist + (n2 - 0.5) * 0.25, 0.1, 0.95);
        } else if (preset === 'arms-race') {
          const riverX = 0.5 + Math.sin(ny * 6.5) * 0.11;
          const riverDist = Math.abs(nx - riverX);
          const riverCut = riverDist < 0.032 ? (0.032 - riverDist) * 9 : 0;
          const border = Math.min(nx, 1 - nx, ny, 1 - ny);
          const rim = border < 0.05 ? (0.05 - border) * 3 : 0;
          elev = clamp(0.48 + n1 * 0.34 - riverCut - rim, 0.1, 0.9);
          bTemp = clamp(0.44 + ny * 0.22 + (n3 - 0.5) * 0.15, 0.2, 0.8);
          moist = clamp(0.45 + n2 * 0.38 + (riverDist < 0.12 ? 0.2 : 0), 0.18, 0.92);
        } else if (preset === 'oasis') {
          const oases = [
            { x: 0.25, y: 0.34, r: 0.15 },
            { x: 0.54, y: 0.64, r: 0.16 },
            { x: 0.78, y: 0.32, r: 0.14 },
          ];
          let oasisStrength = 0;
          let pondCut = 0;
          for (const oa of oases) {
            const d = Math.hypot((nx - oa.x) * 1.45, ny - oa.y);
            oasisStrength = Math.max(oasisStrength, clamp(1 - d / oa.r, 0, 1));
            if (d < 0.055) pondCut = Math.max(pondCut, (0.055 - d) * 6.5);
          }
          elev = clamp(0.5 + n1 * 0.34 - pondCut, 0.08, 0.93);
          bTemp = clamp(0.76 - oasisStrength * 0.26 + (n3 - 0.5) * 0.14, 0.38, 0.96);
          moist = clamp(0.16 + oasisStrength * 0.72 + (n2 - 0.5) * 0.14, 0.05, 0.95);
        } else {
          // eternal-winter
          const lakeD = Math.hypot((nx - 0.52) * 1.3, ny - 0.55);
          const lakeCut = lakeD < 0.16 ? (0.16 - lakeD) * 2.5 : 0;
          elev = clamp(0.46 + n1 * 0.46 - lakeCut, 0.08, 0.96);
          bTemp = clamp(0.16 + (1 - Math.abs(ny - 0.55)) * 0.14 + (n3 - 0.5) * 0.14, 0.03, 0.42);
          moist = clamp(0.4 + n2 * 0.42, 0.15, 0.9);
        }

        this.elevation[idx] = elev;
        this.moisture[idx] = moist;
        this.baseTemp[idx] = bTemp;
        this.temp[idx] = bTemp;
      }
    }

    this.recomputeBiomes(true);
  }

  recomputeBiomes(resetFertility = false): void {
    for (let i = 0; i < GRID_COUNT; i++) {
      const elev = this.elevation[i];
      const moist = this.moisture[i];
      const bTemp = this.baseTemp[i];

      let b = BIOME_INDEX.meadow;
      if (elev < 0.34) {
        b = BIOME_INDEX.water;
      } else if (elev >= 0.83) {
        b = BIOME_INDEX.mountain;
      } else if (elev < 0.39) {
        b = BIOME_INDEX.sand;
      } else if (bTemp < 0.27) {
        b = BIOME_INDEX.tundra;
      } else if (bTemp > 0.67 && moist < 0.42) {
        b = BIOME_INDEX.desert;
      } else if (moist > 0.55) {
        b = BIOME_INDEX.forest;
      } else {
        b = BIOME_INDEX.meadow;
      }
      this.biome[i] = b;

      if (resetFertility) {
        let baseFert = 0.55;
        if (b === BIOME_INDEX.water) baseFert = 0.2;
        else if (b === BIOME_INDEX.mountain) baseFert = 0.05;
        else if (b === BIOME_INDEX.sand) baseFert = 0.32;
        else if (b === BIOME_INDEX.desert) baseFert = 0.18;
        else if (b === BIOME_INDEX.tundra) baseFert = 0.34;
        else if (b === BIOME_INDEX.forest) baseFert = 0.82;
        else baseFert = 0.68;
        this.fertility[i] = clamp(baseFert + moist * 0.14, 0.05, 1);
      }
    }
    this.terrainDirty = true;
  }

  updateFields(
    dt: number,
    seasonPhase: number,
    dayLight: number,
    config: WorldConfig,
    ashCloud: number,
    iceAgeShift: number,
  ): void {
    const seasonalWave = config.seasonsEnabled
      ? Math.sin(seasonPhase * Math.PI * 2 - Math.PI * 0.35) * 0.14
      : 0;
    const diurnalWave = config.dayNightEnabled ? (dayLight - 0.72) * 0.08 : 0;
    const globalShift = seasonalWave + diurnalWave + config.temperatureOffset + iceAgeShift - ashCloud * 0.22;

    for (let i = 0; i < GRID_COUNT; i++) {
      this.temp[i] = clamp(this.baseTemp[i] + globalShift, 0, 1);

      // Régénération lente de la fertilité naturelle
      const b = this.biome[i];
      if (b !== BIOME_INDEX.mountain && b !== BIOME_INDEX.water) {
        const targetFert =
          b === BIOME_INDEX.forest
            ? 0.85
            : b === BIOME_INDEX.meadow
              ? 0.72
              : b === BIOME_INDEX.tundra
                ? 0.35
                : b === BIOME_INDEX.sand
                  ? 0.35
                  : 0.2;
        this.fertility[i] = clamp(
          lerp(this.fertility[i], targetFert * config.fertilityRate, dt * 0.025),
          0.04,
          1.25,
        );
      }
    }

    this.diffuseAndDecay(this.pheroFood, dt, 0.28, 0.24);
    this.diffuseAndDecay(this.pheroAlarm, dt, 0.34, 0.35);
    this.diffuseAndDecay(this.pheroMate, dt, 0.3, 0.26);
    this.diffuseAndDecay(this.toxin, dt, 0.08, 0.032);
  }

  private diffuseAndDecay(
    field: Float32Array,
    dt: number,
    diffusion: number,
    decay: number,
  ): void {
    const diff = clamp(diffusion * dt, 0, 0.22);
    const keep = clamp(1 - decay * dt, 0, 1);
    const s = this.scratch;

    for (let row = 0; row < GRID_ROWS; row++) {
      const rUp = row > 0 ? row - 1 : row;
      const rDn = row < GRID_ROWS - 1 ? row + 1 : row;
      const rowOff = row * GRID_COLS;
      const upOff = rUp * GRID_COLS;
      const dnOff = rDn * GRID_COLS;

      for (let col = 0; col < GRID_COLS; col++) {
        const cLt = col > 0 ? col - 1 : col;
        const cRt = col < GRID_COLS - 1 ? col + 1 : col;
        const idx = rowOff + col;
        const center = field[idx];
        const avgNeighbors =
          (field[rowOff + cLt] + field[rowOff + cRt] + field[upOff + col] + field[dnOff + col]) *
          0.25;
        const next = (center + (avgNeighbors - center) * diff) * keep;
        s[idx] = next < 0.0005 ? 0 : next;
      }
    }

    field.set(s);
  }

  getCellIndex(x: number, y: number): number {
    const col = clamp(Math.floor(x / CELL_SIZE), 0, GRID_COLS - 1);
    const row = clamp(Math.floor(y / CELL_SIZE), 0, GRID_ROWS - 1);
    return row * GRID_COLS + col;
  }

  getBiomeAt(x: number, y: number): BiomeType {
    return BIOME_ORDER[this.biome[this.getCellIndex(x, y)]];
  }

  sampleField(field: Float32Array, x: number, y: number): number {
    const gx = clamp(x / CELL_SIZE - 0.5, 0, GRID_COLS - 1.001);
    const gy = clamp(y / CELL_SIZE - 0.5, 0, GRID_ROWS - 1.001);
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const x1 = Math.min(GRID_COLS - 1, x0 + 1);
    const y1 = Math.min(GRID_ROWS - 1, y0 + 1);
    const tx = gx - x0;
    const ty = gy - y0;

    const v00 = field[y0 * GRID_COLS + x0];
    const v10 = field[y0 * GRID_COLS + x1];
    const v01 = field[y1 * GRID_COLS + x0];
    const v11 = field[y1 * GRID_COLS + x1];

    return lerp(lerp(v00, v10, tx), lerp(v01, v11, tx), ty);
  }

  addField(field: Float32Array, x: number, y: number, delta: number, maxVal = 4): void {
    const idx = this.getCellIndex(x, y);
    field[idx] = clamp(field[idx] + delta, 0, maxVal);
  }

  paintCircle(
    cx: number,
    cy: number,
    radius: number,
    callback: (idx: number, falloff: number, worldX: number, worldY: number) => void,
  ): void {
    const minCol = Math.max(0, Math.floor((cx - radius) / CELL_SIZE));
    const maxCol = Math.min(GRID_COLS - 1, Math.floor((cx + radius) / CELL_SIZE));
    const minRow = Math.max(0, Math.floor((cy - radius) / CELL_SIZE));
    const maxRow = Math.min(GRID_ROWS - 1, Math.floor((cy + radius) / CELL_SIZE));
    const r2 = radius * radius;

    for (let row = minRow; row <= maxRow; row++) {
      const wy = (row + 0.5) * CELL_SIZE;
      const dy = wy - cy;
      for (let col = minCol; col <= maxCol; col++) {
        const wx = (col + 0.5) * CELL_SIZE;
        const dx = wx - cx;
        const d2 = dx * dx + dy * dy;
        if (d2 <= r2) {
          const falloff = 1 - Math.sqrt(d2) / Math.max(1, radius);
          callback(row * GRID_COLS + col, falloff, wx, wy);
        }
      }
    }
  }
}
