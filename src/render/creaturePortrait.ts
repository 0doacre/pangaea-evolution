import type { Creature, CreatureSnapshot } from '../sim/types';
import { drawCreatureBody } from './creatureDraw';

export function renderCreaturePortrait(
  canvas: HTMLCanvasElement,
  creature: Creature | CreatureSnapshot,
  animTime: number,
): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const cx = w * 0.5;
  const cy = h * 0.5;
  const bg = ctx.createRadialGradient(cx, cy, 4, cx, cy, Math.max(w, h) * 0.52);
  bg.addColorStop(0, '#132732');
  bg.addColorStop(1, '#091117');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, 6);
  ctx.lineTo(cx, h - 6);
  ctx.moveTo(6, cy);
  ctx.lineTo(w - 6, cy);
  ctx.stroke();

  const maxSpan = creature.phenotype.radius * creature.growthFactor * creature.genome.bodyElongation;
  const scale = Math.min(2.6, Math.max(1.2, (Math.min(w, h) * 0.28) / Math.max(8, maxSpan)));

  const proxy: Creature = {
    id: creature.id,
    speciesId: creature.speciesId,
    parentId: null,
    generation: creature.generation,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    angle: -0.35 + Math.sin(animTime * 1.1) * 0.12,
    energy: creature.energy,
    health: creature.health,
    age: creature.age,
    growthFactor: creature.growthFactor,
    walkPhase: animTime * 7,
    biteCooldown: 0,
    biteAnim: 0,
    reproCooldown: 0,
    hurtFlash: 0,
    childrenCount: creature.childrenCount,
    foodEaten: creature.foodEaten,
    kills: creature.kills,
    genome: creature.genome,
    phenotype: creature.phenotype,
    brain: creature.brain,
    hiddenState: creature.hiddenState,
    lastInputs: creature.lastInputs,
    lastOutputs: creature.lastOutputs,
    trail: [],
  };

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  drawCreatureBody(ctx, proxy, {
    isSelected: false,
    showVision: false,
    inWater: creature.genome.aquatic > 0.65,
    walkPhaseOverride: animTime * 7,
  });
  ctx.restore();
}
