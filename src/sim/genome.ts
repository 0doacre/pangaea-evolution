import { clamp, SeededRng } from './rng';
import type { DietType, Genome, PatternType, Phenotype } from './types';

export const GENOME_BOUNDS = {
  size: [0.45, 2.1],
  speedMuscle: [0.25, 1.5],
  armor: [0, 1],
  herbivory: [0, 1],
  carnivory: [0, 1],
  scavenging: [0, 1],
  aquatic: [0, 1],
  thermalOptimum: [0, 1],
  visionRange: [65, 280],
  visionFov: [0.7, 2.6],
  toxinGland: [0, 1],
  socialSignal: [0, 1],
  sexualPreference: [0, 1],
  offspringInvestment: [0.25, 0.75],
  lifespanFactor: [0.6, 1.8],
  mutationRate: [0.03, 0.28],
  saturation: [0.25, 0.95],
  lightness: [0.28, 0.82],
  bodyElongation: [0.75, 1.7],
} as const;

export function createGenome(partial: Partial<Genome>, rng: SeededRng): Genome {
  const rawPattern = partial.pattern ?? (rng.int(0, 2) as PatternType);
  const rawLegs = partial.legPairs ?? (rng.chance(0.45) ? 3 : 2);

  return {
    size: clamp(partial.size ?? rng.range(0.75, 1.25), ...GENOME_BOUNDS.size),
    speedMuscle: clamp(partial.speedMuscle ?? rng.range(0.55, 1.05), ...GENOME_BOUNDS.speedMuscle),
    armor: clamp(partial.armor ?? rng.range(0.05, 0.35), ...GENOME_BOUNDS.armor),
    herbivory: clamp(partial.herbivory ?? rng.range(0.2, 0.9), ...GENOME_BOUNDS.herbivory),
    carnivory: clamp(partial.carnivory ?? rng.range(0.02, 0.4), ...GENOME_BOUNDS.carnivory),
    scavenging: clamp(partial.scavenging ?? rng.range(0.05, 0.35), ...GENOME_BOUNDS.scavenging),
    aquatic: clamp(partial.aquatic ?? rng.range(0.1, 0.55), ...GENOME_BOUNDS.aquatic),
    thermalOptimum: clamp(
      partial.thermalOptimum ?? rng.range(0.25, 0.75),
      ...GENOME_BOUNDS.thermalOptimum,
    ),
    visionRange: clamp(partial.visionRange ?? rng.range(115, 200), ...GENOME_BOUNDS.visionRange),
    visionFov: clamp(partial.visionFov ?? rng.range(1.2, 2.0), ...GENOME_BOUNDS.visionFov),
    toxinGland: clamp(partial.toxinGland ?? rng.range(0, 0.25), ...GENOME_BOUNDS.toxinGland),
    socialSignal: clamp(partial.socialSignal ?? rng.range(0.2, 0.7), ...GENOME_BOUNDS.socialSignal),
    sexualPreference: clamp(
      partial.sexualPreference ?? rng.range(0.2, 0.8),
      ...GENOME_BOUNDS.sexualPreference,
    ),
    offspringInvestment: clamp(
      partial.offspringInvestment ?? rng.range(0.38, 0.58),
      ...GENOME_BOUNDS.offspringInvestment,
    ),
    lifespanFactor: clamp(
      partial.lifespanFactor ?? rng.range(0.85, 1.25),
      ...GENOME_BOUNDS.lifespanFactor,
    ),
    mutationRate: clamp(partial.mutationRate ?? rng.range(0.07, 0.14), ...GENOME_BOUNDS.mutationRate),
    hue: ((partial.hue ?? rng.range(0, 360)) % 360 + 360) % 360,
    saturation: clamp(partial.saturation ?? rng.range(0.45, 0.85), ...GENOME_BOUNDS.saturation),
    lightness: clamp(partial.lightness ?? rng.range(0.42, 0.68), ...GENOME_BOUNDS.lightness),
    pattern: (rawPattern === 1 || rawPattern === 2 ? rawPattern : 0) as PatternType,
    bodyElongation: clamp(
      partial.bodyElongation ?? rng.range(0.9, 1.4),
      ...GENOME_BOUNDS.bodyElongation,
    ),
    legPairs: rawLegs === 3 ? 3 : 2,
  };
}

export function classifyDiet(genome: Genome): DietType {
  const { herbivory, carnivory, scavenging } = genome;
  if (herbivory >= 0.35 && carnivory >= 0.35 && Math.abs(herbivory - carnivory) < 0.26) {
    return 'omnivore';
  }
  if (carnivory >= herbivory && carnivory >= scavenging) {
    return 'carnivore';
  }
  if (scavenging >= herbivory && scavenging > carnivory) {
    return 'scavenger';
  }
  return 'herbivore';
}

export function computePhenotype(genome: Genome, neuralConnectionsCount = 16): Phenotype {
  const radius = 5.8 + genome.size * 5.6;
  const maxEnergy = 110 + Math.pow(genome.size, 1.45) * 95;
  const maxHealth = 52 + Math.pow(genome.size, 1.3) * 54 + genome.armor * 78;

  const dietSum = genome.herbivory + genome.carnivory + genome.scavenging;
  const specialistFactor = 1 / Math.max(1, Math.pow(Math.max(0.01, dietSum), 1.22));
  const herbEfficiency = genome.herbivory * specialistFactor;
  const carnEfficiency = genome.carnivory * specialistFactor;
  const scavEfficiency = genome.scavenging * specialistFactor;

  const sizeSpeedFactor = 1 / (0.65 + genome.size * 0.35);
  const armorSpeedPenalty = 1 - genome.armor * 0.26;
  const baseSpeed = (48 + genome.speedMuscle * 78) * sizeSpeedFactor * armorSpeedPenalty;

  const landSpeed = baseSpeed * (1 - genome.aquatic * 0.24);
  const swimSpeed = baseSpeed * (0.26 + genome.aquatic * 0.9);
  const turnSpeed = (2.4 + genome.speedMuscle * 1.55) / (0.68 + genome.size * 0.32);

  const neuralCost = neuralConnectionsCount * 0.014;
  const sizeCost = Math.pow(genome.size, 1.65) * 1.05;
  const armorCost = genome.armor * 0.42;
  const muscleCost = genome.speedMuscle * 0.32;
  const visionCost = (genome.visionRange / 280) * 0.24 + (genome.visionFov / 2.6) * 0.1;
  const toxinCost = genome.toxinGland * 0.22;
  const basalMetabolism =
    sizeCost + armorCost + muscleCost + visionCost + toxinCost + neuralCost;

  const biteDamage = (10 + genome.size * 14 + genome.carnivory * 18) * (0.4 + carnEfficiency * 0.9);
  const defense = 1 + genome.armor * 1.7 + genome.size * 0.35;
  const toxinResistance = clamp(0.18 + genome.toxinGland * 0.62 + genome.scavenging * 0.25, 0, 0.95);
  const furLevel = clamp((0.52 - genome.thermalOptimum) * 1.9, 0, 1);

  const maxAge = (115 + genome.size * 42) * genome.lifespanFactor;
  const maturityAge = clamp(8.5 + genome.size * 4.2, 8, 20);
  const reproThreshold = maxEnergy * clamp(0.46 + genome.offspringInvestment * 0.36, 0.55, 0.84);

  return {
    radius,
    maxEnergy,
    maxHealth,
    landSpeed,
    swimSpeed,
    turnSpeed,
    basalMetabolism,
    diet: classifyDiet(genome),
    herbEfficiency,
    carnEfficiency,
    scavEfficiency,
    biteDamage,
    defense,
    toxinResistance,
    furLevel,
    maxAge,
    maturityAge,
    reproThreshold,
    neuralCost,
  };
}

export function mutateGenome(genome: Genome, rng: SeededRng, globalScale = 1): Genome {
  const rate = clamp(genome.mutationRate * globalScale, 0.01, 0.75);
  const step = (val: number, span: number, min: number, max: number): number => {
    if (!rng.chance(rate)) return val;
    const delta = rng.gaussian() * span * 0.18 * clamp(globalScale, 0.4, 2.2);
    return clamp(val + delta, min, max);
  };

  let pattern = genome.pattern;
  if (rng.chance(rate * 0.22)) {
    pattern = rng.int(0, 2) as PatternType;
  }

  let legPairs = genome.legPairs;
  if (rng.chance(rate * 0.1)) {
    legPairs = legPairs === 2 ? 3 : 2;
  }

  const hueShift = rng.chance(rate * 0.9) ? rng.gaussian() * 24 : 0;

  return {
    size: step(genome.size, 1.65, ...GENOME_BOUNDS.size),
    speedMuscle: step(genome.speedMuscle, 1.25, ...GENOME_BOUNDS.speedMuscle),
    armor: step(genome.armor, 1, ...GENOME_BOUNDS.armor),
    herbivory: step(genome.herbivory, 1, ...GENOME_BOUNDS.herbivory),
    carnivory: step(genome.carnivory, 1, ...GENOME_BOUNDS.carnivory),
    scavenging: step(genome.scavenging, 1, ...GENOME_BOUNDS.scavenging),
    aquatic: step(genome.aquatic, 1, ...GENOME_BOUNDS.aquatic),
    thermalOptimum: step(genome.thermalOptimum, 1, ...GENOME_BOUNDS.thermalOptimum),
    visionRange: step(genome.visionRange, 215, ...GENOME_BOUNDS.visionRange),
    visionFov: step(genome.visionFov, 1.9, ...GENOME_BOUNDS.visionFov),
    toxinGland: step(genome.toxinGland, 1, ...GENOME_BOUNDS.toxinGland),
    socialSignal: step(genome.socialSignal, 1, ...GENOME_BOUNDS.socialSignal),
    sexualPreference: step(genome.sexualPreference, 1, ...GENOME_BOUNDS.sexualPreference),
    offspringInvestment: step(genome.offspringInvestment, 0.5, ...GENOME_BOUNDS.offspringInvestment),
    lifespanFactor: step(genome.lifespanFactor, 1.2, ...GENOME_BOUNDS.lifespanFactor),
    mutationRate: step(genome.mutationRate, 0.25, ...GENOME_BOUNDS.mutationRate),
    hue: ((genome.hue + hueShift) % 360 + 360) % 360,
    saturation: step(genome.saturation, 0.7, ...GENOME_BOUNDS.saturation),
    lightness: step(genome.lightness, 0.54, ...GENOME_BOUNDS.lightness),
    pattern,
    bodyElongation: step(genome.bodyElongation, 0.95, ...GENOME_BOUNDS.bodyElongation),
    legPairs,
  };
}

export function crossoverGenome(a: Genome, b: Genome, rng: SeededRng): Genome {
  const mix = (va: number, vb: number): number => {
    const r = rng.next();
    if (r < 0.35) return va;
    if (r < 0.7) return vb;
    return (va + vb) * 0.5;
  };

  // Moyenne circulaire pour la teinte
  const radA = (a.hue * Math.PI) / 180;
  const radB = (b.hue * Math.PI) / 180;
  const hueAvg =
    ((Math.atan2(Math.sin(radA) + Math.sin(radB), Math.cos(radA) + Math.cos(radB)) * 180) /
      Math.PI +
      360) %
    360;

  return {
    size: mix(a.size, b.size),
    speedMuscle: mix(a.speedMuscle, b.speedMuscle),
    armor: mix(a.armor, b.armor),
    herbivory: mix(a.herbivory, b.herbivory),
    carnivory: mix(a.carnivory, b.carnivory),
    scavenging: mix(a.scavenging, b.scavenging),
    aquatic: mix(a.aquatic, b.aquatic),
    thermalOptimum: mix(a.thermalOptimum, b.thermalOptimum),
    visionRange: mix(a.visionRange, b.visionRange),
    visionFov: mix(a.visionFov, b.visionFov),
    toxinGland: mix(a.toxinGland, b.toxinGland),
    socialSignal: mix(a.socialSignal, b.socialSignal),
    sexualPreference: mix(a.sexualPreference, b.sexualPreference),
    offspringInvestment: mix(a.offspringInvestment, b.offspringInvestment),
    lifespanFactor: mix(a.lifespanFactor, b.lifespanFactor),
    mutationRate: mix(a.mutationRate, b.mutationRate),
    hue: rng.chance(0.5) ? (rng.chance(0.5) ? a.hue : b.hue) : hueAvg,
    saturation: mix(a.saturation, b.saturation),
    lightness: mix(a.lightness, b.lightness),
    pattern: rng.chance(0.5) ? a.pattern : b.pattern,
    bodyElongation: mix(a.bodyElongation, b.bodyElongation),
    legPairs: rng.chance(0.5) ? a.legPairs : b.legPairs,
  };
}

export function geneticDistance(a: Genome, b: Genome): number {
  const diffs: [number, number][] = [
    [(a.size - b.size) / 1.65, 1.3],
    [(a.speedMuscle - b.speedMuscle) / 1.25, 1.1],
    [a.armor - b.armor, 1.1],
    [a.herbivory - b.herbivory, 1.4],
    [a.carnivory - b.carnivory, 1.4],
    [a.scavenging - b.scavenging, 1.2],
    [a.aquatic - b.aquatic, 1.3],
    [a.thermalOptimum - b.thermalOptimum, 1.2],
    [(a.visionRange - b.visionRange) / 215, 0.8],
    [a.toxinGland - b.toxinGland, 1.0],
    [a.sexualPreference - b.sexualPreference, 0.7],
    [(a.bodyElongation - b.bodyElongation) / 0.95, 0.7],
    [a.legPairs === b.legPairs ? 0 : 1, 0.6],
  ];

  const rawHueDiff = Math.abs(a.hue - b.hue);
  const hueDiff = Math.min(rawHueDiff, 360 - rawHueDiff) / 180;
  diffs.push([hueDiff, 0.45]);

  let sumSq = 0;
  let weightSum = 0;
  for (let i = 0; i < diffs.length; i++) {
    const [d, w] = diffs[i];
    sumSq += d * d * w;
    weightSum += w;
  }
  return Math.sqrt(sumSq / weightSum);
}

const GENUS_HERB = ['Sylvacervus', 'Campivagus', 'Floriphagus', 'Terrabos', 'Pratogaz'];
const GENUS_CARN = ['Veloraptor', 'Arenavorax', 'Ferripreda', 'Denticulus', 'Venator'];
const GENUS_OMNI = ['Panvagus', 'Versipellis', 'Omnicorax', 'Adaptorius', 'Mischopus'];
const GENUS_SCAV = ['Necrophilus', 'Humivora', 'Corvopoda', 'Cineriphus', 'Detritor'];
const GENUS_AQUA = ['Ripanectes', 'Lutravis', 'Paludopus', 'Amphinectes'];
const GENUS_COLD = ['Nivipellis', 'Glaciopus', 'Boreotherium', 'Frigicorax'];

const EPITHETS = [
  'velox',
  'magna',
  'tenuis',
  'ferox',
  'armata',
  'pilosa',
  'aquatica',
  'pallida',
  'rubra',
  'viridis',
  'noctis',
  'solaris',
  'montana',
  'arenaria',
  'robustus',
  'agilis',
  'toxica',
  'errans',
  'gregaria',
  'minor',
];

export function generateLatinName(
  genome: Genome,
  rng: SeededRng,
  usedNames: Set<string>,
): string {
  const diet = classifyDiet(genome);
  let generaPool: readonly string[];
  if (genome.aquatic > 0.65) {
    generaPool = GENUS_AQUA;
  } else if (genome.thermalOptimum < 0.28) {
    generaPool = GENUS_COLD;
  } else if (diet === 'carnivore') {
    generaPool = GENUS_CARN;
  } else if (diet === 'omnivore') {
    generaPool = GENUS_OMNI;
  } else if (diet === 'scavenger') {
    generaPool = GENUS_SCAV;
  } else {
    generaPool = GENUS_HERB;
  }

  let epithet: string;
  if (genome.speedMuscle > 1.15) epithet = 'velox';
  else if (genome.size > 1.55) epithet = 'magna';
  else if (genome.size < 0.68) epithet = 'minor';
  else if (genome.armor > 0.55) epithet = 'armata';
  else if (genome.toxinGland > 0.45) epithet = 'toxica';
  else if (genome.thermalOptimum < 0.25) epithet = 'pilosa';
  else if (genome.aquatic > 0.62) epithet = 'aquatica';
  else if (genome.thermalOptimum > 0.78) epithet = 'arenaria';
  else epithet = rng.pick(EPITHETS);

  const genus = rng.pick(generaPool);
  const candidate = `${genus} ${epithet}`;
  if (!usedNames.has(candidate)) {
    usedNames.add(candidate);
    return candidate;
  }

  for (let i = 0; i < 20; i++) {
    const alt = `${rng.pick(generaPool)} ${rng.pick(EPITHETS)}`;
    if (!usedNames.has(alt)) {
      usedNames.add(alt);
      return alt;
    }
  }

  let suffix = 2;
  while (usedNames.has(`${candidate} ${roman(suffix)}`)) {
    suffix++;
  }
  const unique = `${candidate} ${roman(suffix)}`;
  usedNames.add(unique);
  return unique;
}

function roman(n: number): string {
  const table: [number, string][] = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rem = n;
  let out = '';
  for (const [val, sym] of table) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}
