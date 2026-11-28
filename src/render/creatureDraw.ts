import { clamp } from '../sim/rng';
import type { Creature, OverlayMode } from '../sim/types';

export interface CreatureDrawOptions {
  overlayMode?: OverlayMode;
  speciesHue?: number;
  isSelected?: boolean;
  isSpeciesHighlighted?: boolean;
  showVision?: boolean;
  inWater?: boolean;
  nightFactor?: number;
  walkPhaseOverride?: number;
}

const DIET_HUES: Record<Creature['phenotype']['diet'], number> = {
  herbivore: 136,
  carnivore: 6,
  omnivore: 262,
  scavenger: 38,
};

export function drawCreatureBody(
  ctx: CanvasRenderingContext2D,
  c: Creature,
  opts: CreatureDrawOptions = {},
): void {
  const g = c.genome;
  const p = c.phenotype;
  const r = p.radius * c.growthFactor;
  const elong = g.bodyElongation;
  const bodyLen = r * elong;
  const bodyWid = r * (0.94 / Math.sqrt(elong));
  const walkPhase = opts.walkPhaseOverride ?? c.walkPhase;
  const night = opts.nightFactor ?? 0;

  let hue = g.hue;
  let sat = g.saturation * 100;
  let light = g.lightness * 100;

  if (opts.overlayMode === 'diet') {
    hue = DIET_HUES[p.diet];
    sat = 78;
    light = 54;
  } else if (opts.overlayMode === 'species' && opts.speciesHue !== undefined) {
    hue = opts.speciesHue;
    sat = 80;
    light = 56;
  }

  const mainColor = `hsl(${Math.round(hue)}, ${Math.round(sat)}%, ${Math.round(light)}%)`;
  const darkColor = `hsl(${Math.round(hue)}, ${Math.round(sat)}%, ${Math.round(clamp(light - 18, 12, 75))}%)`;
  const lightColor = `hsl(${Math.round(hue)}, ${Math.round(sat)}%, ${Math.round(clamp(light + 16, 25, 88))}%)`;

  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.rotate(c.angle);

  // Cônes de vision (3 secteurs : gauche, centre, droite)
  if (opts.showVision || opts.isSelected) {
    const halfFov = g.visionFov * 0.5;
    const third = g.visionFov / 3;
    const range = g.visionRange;
    const sectors: [number, number, string][] = [
      [-halfFov, -halfFov + third, 'rgba(56, 189, 248, 0.08)'],
      [-halfFov + third, halfFov - third, 'rgba(52, 211, 153, 0.11)'],
      [halfFov - third, halfFov, 'rgba(56, 189, 248, 0.08)'],
    ];
    for (const [a0, a1, fill] of sectors) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, range, a0, a1);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
    }
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, range, -halfFov, halfFov);
    ctx.closePath();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Surlignage d'espèce ou sélection
  if (opts.isSpeciesHighlighted && !opts.isSelected) {
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(bodyLen, bodyWid) + 6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Onde aquatique si dans l'eau
  if (opts.inWater) {
    const ripple = (walkPhase * 0.18) % 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, bodyLen + 4 + ripple * 8, bodyWid + 4 + ripple * 8, 0, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(186, 230, 253, ${(1 - ripple) * 0.38})`;
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  // Ombre portée douce
  ctx.beginPath();
  ctx.ellipse(2.5, 3.5, bodyLen * 1.03, bodyWid * 1.03, 0, 0, Math.PI * 2);
  ctx.fillStyle = opts.inWater ? 'rgba(4, 24, 38, 0.22)' : 'rgba(0, 0, 0, 0.28)';
  ctx.fill();

  // Queue amphibie / nageoire caudale
  if (g.aquatic > 0.45) {
    const tailWag = Math.sin(walkPhase * 1.2) * (0.28 + g.aquatic * 0.22);
    const tailLen = bodyLen * (0.65 + g.aquatic * 0.45);
    ctx.save();
    ctx.translate(-bodyLen * 0.82, 0);
    ctx.rotate(tailWag);
    ctx.beginPath();
    ctx.moveTo(0, -bodyWid * 0.24);
    ctx.quadraticCurveTo(-tailLen * 0.65, -bodyWid * 0.48, -tailLen, 0);
    ctx.quadraticCurveTo(-tailLen * 0.65, bodyWid * 0.48, 0, bodyWid * 0.24);
    ctx.closePath();
    ctx.fillStyle = darkColor;
    ctx.fill();
    ctx.restore();
  }

  // Pattes / palmes articulées (2 ou 3 paires)
  const pairs = g.legPairs;
  ctx.lineCap = 'round';
  ctx.strokeStyle = darkColor;
  ctx.lineWidth = Math.max(1.5, r * 0.2);

  for (let i = 0; i < pairs; i++) {
    const t = pairs === 2 ? (i === 0 ? 0.34 : -0.34) : i === 0 ? 0.44 : i === 1 ? 0 : -0.44;
    const anchorX = bodyLen * t;
    const stride = Math.sin(walkPhase + i * 2.1);
    const legLen = bodyWid * (1.28 + (g.aquatic > 0.55 ? 0.12 : 0));

    for (const side of [-1, 1] as const) {
      const swing = stride * side * 0.42;
      const kneeX = anchorX + Math.sin(swing) * legLen * 0.55;
      const kneeY = side * (bodyWid * 0.72 + legLen * 0.38);
      const footX = anchorX + Math.sin(swing) * legLen * 0.95 - bodyLen * 0.08;
      const footY = side * (bodyWid * 0.76 + legLen * 0.72);

      ctx.beginPath();
      ctx.moveTo(anchorX, side * bodyWid * 0.52);
      ctx.lineTo(kneeX, kneeY);
      ctx.lineTo(footX, footY);
      ctx.stroke();

      if (g.aquatic > 0.55) {
        ctx.beginPath();
        ctx.arc(footX, footY, Math.max(1.4, r * 0.16), 0, Math.PI * 2);
        ctx.fillStyle = darkColor;
        ctx.fill();
      }
    }
  }

  // Manteau de fourrure si adapté au froid
  if (p.furLevel > 0.35) {
    const spikes = 14;
    const tuft = r * (0.14 + p.furLevel * 0.14);
    ctx.beginPath();
    for (let i = 0; i < spikes; i++) {
      const a = (i / spikes) * Math.PI * 2;
      const rr = i % 2 === 0 ? 1.06 : 0.96;
      const px = Math.cos(a) * (bodyLen * rr + tuft);
      const py = Math.sin(a) * (bodyWid * rr + tuft);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = lightColor;
    ctx.fill();
  }

  // Mandibules / crocs si carnivore ou omnivore
  if (g.carnivory > 0.28) {
    const snap = c.biteAnim * 0.36;
    const jawLen = r * (0.45 + g.carnivory * 0.35);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = Math.max(1.5, r * 0.16);
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(bodyLen * 0.82, side * bodyWid * 0.28);
      ctx.quadraticCurveTo(
        bodyLen * 0.98 + jawLen * 0.6,
        side * (bodyWid * 0.38 - snap * r * 0.22),
        bodyLen * 0.95 + jawLen,
        side * (bodyWid * 0.08 + (0.28 - snap) * r * 0.25),
      );
      ctx.stroke();
    }
  }

  // Antennes sensorielles si fort signal social ou vision longue
  if (g.socialSignal > 0.48 || g.visionRange > 175) {
    const antLen = r * 0.55;
    ctx.strokeStyle = lightColor;
    ctx.lineWidth = Math.max(1, r * 0.1);
    for (const side of [-1, 1] as const) {
      ctx.beginPath();
      ctx.moveTo(bodyLen * 0.8, side * bodyWid * 0.25);
      ctx.quadraticCurveTo(
        bodyLen + antLen * 0.45,
        side * (bodyWid * 0.52),
        bodyLen + antLen * 0.8,
        side * (bodyWid * 0.65),
      );
      ctx.stroke();
    }
  }

  // Corps principal
  ctx.beginPath();
  ctx.ellipse(0, 0, bodyLen, bodyWid, 0, 0, Math.PI * 2);
  ctx.fillStyle = mainColor;
  ctx.fill();
  ctx.lineWidth = Math.max(1, r * 0.1);
  ctx.strokeStyle = darkColor;
  ctx.stroke();

  // Motifs dorsaux (rayures ou taches) + contraste aposématique si venimeux
  const patternColor =
    g.toxinGland > 0.42
      ? '#facc15'
      : `hsl(${Math.round((hue + 28) % 360)}, ${Math.round(sat)}%, ${Math.round(clamp(light - 24, 14, 72))}%)`;

  if (g.pattern === 1) {
    ctx.strokeStyle = patternColor;
    ctx.lineWidth = Math.max(1.2, r * 0.16);
    for (const offset of [-0.36, 0, 0.36]) {
      ctx.beginPath();
      ctx.moveTo(bodyLen * offset, -bodyWid * 0.62);
      ctx.lineTo(bodyLen * offset, bodyWid * 0.62);
      ctx.stroke();
    }
  } else if (g.pattern === 2) {
    ctx.fillStyle = patternColor;
    const spots: [number, number, number][] = [
      [-bodyLen * 0.34, 0, r * 0.18],
      [bodyLen * 0.05, -bodyWid * 0.32, r * 0.15],
      [bodyLen * 0.05, bodyWid * 0.32, r * 0.15],
    ];
    for (const [sx, sy, sr] of spots) {
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Plaques de carapace chitineuse
  if (g.armor > 0.25) {
    ctx.fillStyle = `rgba(30, 41, 59, ${0.28 + g.armor * 0.45})`;
    ctx.strokeStyle = `rgba(226, 232, 240, ${0.25 + g.armor * 0.4})`;
    ctx.lineWidth = 1;
    for (const seg of [-0.35, 0.02]) {
      ctx.beginPath();
      ctx.ellipse(bodyLen * seg, 0, bodyLen * 0.24, bodyWid * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Tête légèrement différenciée + yeux orientés
  const headX = bodyLen * 0.58;
  const eyeX = bodyLen * 0.72;
  const eyeY = bodyWid * 0.38;
  const eyeR = Math.max(1.6, r * (0.17 + (g.visionRange / 280) * 0.07));

  ctx.beginPath();
  ctx.arc(headX, 0, bodyWid * 0.56, 0, Math.PI * 2);
  ctx.fillStyle = lightColor;
  ctx.globalAlpha = 0.22;
  ctx.fill();
  ctx.globalAlpha = 1;

  for (const side of [-1, 1] as const) {
    ctx.beginPath();
    ctx.arc(eyeX, side * eyeY, eyeR, 0, Math.PI * 2);
    ctx.fillStyle = night > 0.45 ? '#fef08a' : '#f8fafc';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(eyeX + eyeR * 0.28, side * eyeY, eyeR * 0.52, 0, Math.PI * 2);
    ctx.fillStyle = '#090d16';
    ctx.fill();
  }

  // Flash de dégât
  if (c.hurtFlash > 0.05) {
    ctx.beginPath();
    ctx.ellipse(0, 0, bodyLen, bodyWid, 0, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(248, 113, 113, ${c.hurtFlash * 0.55})`;
    ctx.fill();
  }

  ctx.restore();

  // Réticule de sélection et barre de vie/énergie (non tournée)
  if (opts.isSelected) {
    const selR = Math.max(bodyLen, bodyWid) + 9;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.beginPath();
    ctx.arc(0, 0, selR, 0, Math.PI * 2);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Mini jauge d'énergie au-dessus
    const barW = Math.max(24, selR * 1.4);
    const ratio = clamp(c.energy / p.maxEnergy, 0, 1);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.fillRect(-barW / 2, -selR - 9, barW, 4);
    ctx.fillStyle = ratio > 0.35 ? '#34d399' : '#f87171';
    ctx.fillRect(-barW / 2, -selR - 9, barW * ratio, 4);
    ctx.restore();
  }
}
