export type BiomeType =
  | 'water'
  | 'sand'
  | 'meadow'
  | 'forest'
  | 'desert'
  | 'tundra'
  | 'mountain';

export type PlantKind = 'grass' | 'berry' | 'tree' | 'cactus' | 'lichen';

export type DietType = 'herbivore' | 'carnivore' | 'omnivore' | 'scavenger';

export type SeasonType = 'spring' | 'summer' | 'autumn' | 'winter';

export type PresetId =
  | 'pangaea'
  | 'archipelago'
  | 'arms-race'
  | 'oasis'
  | 'eternal-winter';

export type OverlayMode =
  | 'natural'
  | 'thermal'
  | 'fertility'
  | 'pheromones'
  | 'diet'
  | 'species';

export type ToolMode =
  | 'inspect'
  | 'feed'
  | 'mutagen'
  | 'toxin'
  | 'mountain'
  | 'water'
  | 'clear';

export type CatastropheType = 'asteroid' | 'ice-age' | 'radiation' | 'bloom';

export type PatternType = 0 | 1 | 2; // 0: uni, 1: rayé, 2: tacheté

export interface Genome {
  size: number; // 0.45..2.1
  speedMuscle: number; // 0.25..1.5
  armor: number; // 0..1
  herbivory: number; // 0..1
  carnivory: number; // 0..1
  scavenging: number; // 0..1
  aquatic: number; // 0..1 (aptitude amphibie)
  thermalOptimum: number; // 0..1 (0 = polaire/fourrure, 1 = désertique)
  visionRange: number; // 65..280
  visionFov: number; // 0.7..2.6 rad
  toxinGland: number; // 0..1
  socialSignal: number; // 0..1
  sexualPreference: number; // 0..1 (> 0.55 = sexué)
  offspringInvestment: number; // 0.25..0.75 (stratégie r vs K)
  lifespanFactor: number; // 0.6..1.8
  mutationRate: number; // 0.03..0.28
  hue: number; // 0..360
  saturation: number; // 0.25..0.95
  lightness: number; // 0.28..0.82
  pattern: PatternType; // 0..2
  bodyElongation: number; // 0.75..1.7
  legPairs: 2 | 3; // 4 ou 6 pattes
}

export interface Phenotype {
  radius: number;
  maxEnergy: number;
  maxHealth: number;
  landSpeed: number;
  swimSpeed: number;
  turnSpeed: number;
  basalMetabolism: number;
  diet: DietType;
  herbEfficiency: number;
  carnEfficiency: number;
  scavEfficiency: number;
  biteDamage: number;
  defense: number;
  toxinResistance: number;
  furLevel: number;
  maxAge: number;
  maturityAge: number;
  reproThreshold: number;
  neuralCost: number;
}

export interface BrainConnection {
  from: number; // index dans [0 .. INPUT_COUNT + hiddenCount - 1]
  to: number; // index dans [INPUT_COUNT .. INPUT_COUNT + hiddenCount + OUTPUT_COUNT - 1]
  weight: number;
  recurrent: boolean;
}

export interface Brain {
  hiddenCount: number;
  connections: BrainConnection[];
}

export interface TrailPoint {
  x: number;
  y: number;
}

export interface Creature {
  id: number;
  speciesId: number;
  parentId: number | null;
  generation: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  energy: number;
  health: number;
  age: number;
  growthFactor: number;
  walkPhase: number;
  biteCooldown: number;
  biteAnim: number;
  reproCooldown: number;
  hurtFlash: number;
  childrenCount: number;
  foodEaten: number;
  kills: number;
  genome: Genome;
  phenotype: Phenotype;
  brain: Brain;
  hiddenState: number[];
  lastInputs: number[];
  lastOutputs: number[];
  trail: TrailPoint[];
}

export interface Plant {
  id: number;
  x: number;
  y: number;
  kind: PlantKind;
  energy: number;
  maxEnergy: number;
  radius: number;
  seedCooldown: number;
  variant: number;
}

export interface Carcass {
  id: number;
  x: number;
  y: number;
  energy: number;
  maxEnergy: number;
  radius: number;
  age: number;
  hue: number;
}

export interface Species {
  id: number;
  parentId: number | null;
  name: string;
  founderGenome: Genome;
  diet: DietType;
  hue: number;
  birthTime: number;
  extinctionTime: number | null;
  population: number;
  peakPopulation: number;
  totalMembers: number;
  maxGeneration: number;
}

export interface EcoEvent {
  id: number;
  time: number;
  kind: 'speciation' | 'extinction' | 'catastrophe' | 'abiogenesis' | 'season';
  title: string;
  detail: string;
  speciesId?: number;
  color?: string;
}

export interface HistoryPoint {
  time: number;
  total: number;
  herbivore: number;
  carnivore: number;
  omnivore: number;
  scavenger: number;
  plants: number;
  speciesAlive: number;
  avgSize: number;
  avgSpeed: number;
  avgArmor: number;
  avgAquatic: number;
  avgThermal: number;
  avgCarnivory: number;
  avgBrainEdges: number;
}

export type VisualEffectKind = 'shockwave' | 'birth' | 'bite' | 'toxin' | 'mutagen' | 'crater';

export interface VisualEffect {
  id: number;
  kind: VisualEffectKind;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  age: number;
  duration: number;
  color: string;
}

export interface WorldConfig {
  mutationScale: number; // 0.3..3.0
  fertilityRate: number; // 0.2..2.5
  temperatureOffset: number; // -0.4..0.4
  metabolismScale: number; // 0.5..2.0
  speciationThreshold: number; // 0.14..0.65
  dayNightEnabled: boolean;
  seasonsEnabled: boolean;
  autoReseed: boolean;
  showTrails: boolean;
}

export interface DietCounts {
  herbivore: number;
  carnivore: number;
  omnivore: number;
  scavenger: number;
}

export interface SpeciesSummary {
  id: number;
  parentId: number | null;
  name: string;
  diet: DietType;
  hue: number;
  birthTime: number;
  extinctionTime: number | null;
  population: number;
  peakPopulation: number;
  totalMembers: number;
  maxGeneration: number;
}

export interface CreatureSnapshot {
  id: number;
  speciesId: number;
  speciesName: string;
  generation: number;
  x: number;
  y: number;
  energy: number;
  health: number;
  age: number;
  growthFactor: number;
  childrenCount: number;
  foodEaten: number;
  kills: number;
  biome: BiomeType;
  localTemp: number;
  genome: Genome;
  phenotype: Phenotype;
  brain: Brain;
  hiddenState: number[];
  lastInputs: number[];
  lastOutputs: number[];
}

export interface WorldSnapshot {
  presetId: PresetId;
  simTime: number;
  tick: number;
  population: number;
  plantCount: number;
  carcassCount: number;
  speciesAlive: number;
  totalSpecies: number;
  maxGeneration: number;
  totalBirths: number;
  totalDeaths: number;
  season: SeasonType;
  seasonProgress: number; // 0..1
  dayPhase: number; // 0..1 (0.5 = midi)
  dayLight: number; // 0.2..1.0
  ashCloud: number; // 0..1
  radiationBoost: number; // 0..1
  iceAgeShift: number; // -0.45..0
  dietCounts: DietCounts;
  selectedCreature: CreatureSnapshot | null;
  speciesList: SpeciesSummary[];
  events: EcoEvent[];
  history: HistoryPoint[];
  config: WorldConfig;
}

export interface PresetMeta {
  id: PresetId;
  name: string;
  subtitle: string;
  description: string;
}
