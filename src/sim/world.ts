import {
  createInstinctBrain,
  crossoverBrain,
  mutateBrain,
  stepBrain,
} from './brain';
import {
  computePhenotype,
  createGenome,
  crossoverGenome,
  generateLatinName,
  geneticDistance,
  mutateGenome,
} from './genome';
import { getPresetSetup } from './presets';
import { clamp, SeededRng } from './rng';
import { SpatialHash } from './spatialHash';
import {
  BIOME_INDEX,
  BIOME_ORDER,
  CELL_SIZE,
  GRID_COLS,
  GRID_COUNT,
  GRID_ROWS,
  TerrainGrid,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './terrain';
import type {
  BiomeType,
  Carcass,
  CatastropheType,
  Creature,
  CreatureSnapshot,
  DietCounts,
  EcoEvent,
  Genome,
  HistoryPoint,
  Plant,
  PlantKind,
  PresetId,
  SeasonType,
  Species,
  SpeciesSummary,
  ToolMode,
  VisualEffect,
  WorldConfig,
  WorldSnapshot,
} from './types';

export const FIXED_DT = 1 / 30;
export const MAX_CREATURES = 420;
export const MAX_PLANTS = 750;
export const MAX_CARCASSES = 220;
const DAY_DURATION = 60; // secondes simulées pour un cycle jour/nuit
const YEAR_DURATION = 160; // secondes simulées pour 4 saisons

export function createDefaultConfig(): WorldConfig {
  return {
    mutationScale: 1.0,
    fertilityRate: 1.05,
    temperatureOffset: 0,
    metabolismScale: 1.0,
    speciationThreshold: 0.27,
    dayNightEnabled: true,
    seasonsEnabled: true,
    autoReseed: true,
    showTrails: true,
  };
}

export class EvolutionWorld {
  readonly terrain = new TerrainGrid();
  readonly rng: SeededRng;

  presetId: PresetId;
  config: WorldConfig;

  simTime = 0;
  tick = 0;
  dayPhase = 0.42; // démarre en matinée lumineuse
  seasonPhase = 0.08; // démarre au printemps
  ashCloud = 0;
  radiationBoost = 0;
  iceAgeShift = 0;

  creatures: Creature[] = [];
  plants: Plant[] = [];
  carcasses: Carcass[] = [];
  speciesMap = new Map<number, Species>();
  events: EcoEvent[] = [];
  history: HistoryPoint[] = [];
  effects: VisualEffect[] = [];

  totalBirths = 0;
  totalDeaths = 0;
  maxGeneration = 1;

  private nextCreatureId = 1;
  private nextPlantId = 1;
  private nextCarcassId = 1;
  private nextSpeciesId = 1;
  private nextEventId = 1;
  private nextEffectId = 1;
  private lastHistoryTime = -10;
  private lastSeasonIndex = 0;
  private usedSpeciesNames = new Set<string>();

  private readonly creatureHash = new SpatialHash<Creature>(WORLD_WIDTH, WORLD_HEIGHT, 90);
  private readonly plantHash = new SpatialHash<Plant>(WORLD_WIDTH, WORLD_HEIGHT, 80);
  private readonly carcassHash = new SpatialHash<Carcass>(WORLD_WIDTH, WORLD_HEIGHT, 80);

  constructor(preset: PresetId = 'pangaea', seed = 4242) {
    this.rng = new SeededRng(seed);
    this.presetId = preset;
    this.config = createDefaultConfig();
    this.reset(preset, seed);
  }

  reset(preset: PresetId = this.presetId, seed = Math.floor(Math.random() * 1_000_000) + 1): void {
    this.rng.setState(seed);
    this.presetId = preset;
    this.config = createDefaultConfig();

    const setup = getPresetSetup(preset);
    Object.assign(this.config, setup.config);

    this.simTime = 0;
    this.tick = 0;
    this.dayPhase = 0.42;
    this.seasonPhase = 0.08;
    this.lastSeasonIndex = 0;
    this.ashCloud = 0;
    this.radiationBoost = 0;
    this.iceAgeShift = 0;

    this.creatures = [];
    this.plants = [];
    this.carcasses = [];
    this.speciesMap.clear();
    this.events = [];
    this.history = [];
    this.effects = [];
    this.usedSpeciesNames.clear();

    this.totalBirths = 0;
    this.totalDeaths = 0;
    this.maxGeneration = 1;
    this.nextCreatureId = 1;
    this.nextPlantId = 1;
    this.nextCarcassId = 1;
    this.nextSpeciesId = 1;
    this.nextEventId = 1;
    this.nextEffectId = 1;
    this.lastHistoryTime = -10;

    this.terrain.generate(preset, seed);
    this.terrain.updateFields(
      0.1,
      this.seasonPhase,
      this.getDayLight(),
      this.config,
      this.ashCloud,
      this.iceAgeShift,
    );

    this.spawnInitialPlants(setup.initialPlants);

    for (const lineage of setup.lineages) {
      const founderGenome = createGenome(lineage.genome, this.rng);
      const sp = this.createSpecies(founderGenome, null, 0);
      for (let i = 0; i < lineage.count; i++) {
        const pos = this.findSpawnPoint(lineage);
        const g = mutateGenome(founderGenome, this.rng, 0.35);
        const pheno = computePhenotype(g, 18);
        const brain = createInstinctBrain(pheno.diet, this.rng);
        const c = this.makeCreature({
          speciesId: sp.id,
          parentId: null,
          generation: 1,
          x: pos.x,
          y: pos.y,
          genome: g,
          brain,
          energy: pheno.maxEnergy * this.rng.range(0.62, 0.85),
          age: this.rng.range(pheno.maturityAge * 0.7, pheno.maturityAge * 1.6),
        });
        this.creatures.push(c);
        sp.population++;
        sp.totalMembers++;
        sp.peakPopulation = Math.max(sp.peakPopulation, sp.population);
      }
    }

    this.pushEvent(
      'abiogenesis',
      'Genèse du terrarium',
      `${this.creatures.length} organismes répartis sur ${this.speciesMap.size} lignées fondatrices.`,
    );
    this.recordHistory();
  }

  private findSpawnPoint(prefs?: {
    preferWater?: boolean;
    preferCold?: boolean;
    preferWarm?: boolean;
  }): { x: number; y: number } {
    let bestX = WORLD_WIDTH * 0.5;
    let bestY = WORLD_HEIGHT * 0.5;
    let bestScore = -1e9;

    for (let attempt = 0; attempt < 40; attempt++) {
      const x = this.rng.range(90, WORLD_WIDTH - 90);
      const y = this.rng.range(90, WORLD_HEIGHT - 90);
      const idx = this.terrain.getCellIndex(x, y);
      const b = this.terrain.biome[idx];
      if (b === BIOME_INDEX.mountain) continue;
      if (!prefs?.preferWater && b === BIOME_INDEX.water) continue;

      let score = this.terrain.fertility[idx] * 2;
      if (prefs?.preferWater && (b === BIOME_INDEX.water || b === BIOME_INDEX.sand)) score += 3;
      if (prefs?.preferCold) score += (1 - this.terrain.baseTemp[idx]) * 2.5;
      if (prefs?.preferWarm) score += this.terrain.baseTemp[idx] * 2.5;
      if (b === BIOME_INDEX.meadow || b === BIOME_INDEX.forest) score += 0.8;

      if (score > bestScore) {
        bestScore = score;
        bestX = x;
        bestY = y;
      }
    }
    return { x: bestX, y: bestY };
  }

  private spawnInitialPlants(targetCount: number): void {
    let tries = 0;
    while (this.plants.length < targetCount && tries < targetCount * 6) {
      tries++;
      const x = this.rng.range(45, WORLD_WIDTH - 45);
      const y = this.rng.range(45, WORLD_HEIGHT - 45);
      const idx = this.terrain.getCellIndex(x, y);
      const b = this.terrain.biome[idx];
      if (b === BIOME_INDEX.water || b === BIOME_INDEX.mountain) continue;

      const fert = this.terrain.fertility[idx];
      if (!this.rng.chance(clamp(fert * 0.95, 0.12, 0.95))) continue;

      this.plants.push(this.makePlant(x, y, BIOME_ORDER[b]));
    }
  }

  private makePlant(x: number, y: number, biome: BiomeType): Plant {
    let kind: PlantKind = 'grass';
    const r = this.rng.next();
    if (biome === 'forest') {
      kind = r < 0.34 ? 'tree' : r < 0.72 ? 'berry' : 'grass';
    } else if (biome === 'meadow') {
      kind = r < 0.62 ? 'grass' : r < 0.88 ? 'berry' : 'tree';
    } else if (biome === 'desert') {
      kind = r < 0.78 ? 'cactus' : 'grass';
    } else if (biome === 'tundra') {
      kind = r < 0.8 ? 'lichen' : 'grass';
    } else {
      kind = r < 0.76 ? 'grass' : 'cactus';
    }

    const maxEnergy =
      kind === 'tree'
        ? 85
        : kind === 'berry'
          ? 64
          : kind === 'cactus'
            ? 56
            : kind === 'lichen'
              ? 44
              : 52;
    const radius =
      kind === 'tree'
        ? 11
        : kind === 'berry'
          ? 7.2
          : kind === 'cactus'
            ? 6.8
            : kind === 'lichen'
              ? 5.5
              : 5.8;

    return {
      id: this.nextPlantId++,
      x,
      y,
      kind,
      energy: maxEnergy * this.rng.range(0.65, 1),
      maxEnergy,
      radius,
      seedCooldown: this.rng.range(6, 22),
      variant: this.rng.next(),
    };
  }

  private makeCreature(params: {
    speciesId: number;
    parentId: number | null;
    generation: number;
    x: number;
    y: number;
    genome: Genome;
    brain: Creature['brain'];
    energy: number;
    age: number;
  }): Creature {
    const phenotype = computePhenotype(params.genome, params.brain.connections.length);
    const growthFactor = clamp(0.56 + (params.age / phenotype.maturityAge) * 0.44, 0.56, 1);

    return {
      id: this.nextCreatureId++,
      speciesId: params.speciesId,
      parentId: params.parentId,
      generation: params.generation,
      x: params.x,
      y: params.y,
      vx: 0,
      vy: 0,
      angle: this.rng.range(0, Math.PI * 2),
      energy: clamp(params.energy, 10, phenotype.maxEnergy),
      health: phenotype.maxHealth,
      age: params.age,
      growthFactor,
      walkPhase: this.rng.range(0, Math.PI * 2),
      biteCooldown: 0,
      biteAnim: 0,
      reproCooldown: this.rng.range(1.5, 4),
      hurtFlash: 0,
      childrenCount: 0,
      foodEaten: 0,
      kills: 0,
      genome: params.genome,
      phenotype,
      brain: params.brain,
      hiddenState: new Array<number>(params.brain.hiddenCount).fill(0),
      lastInputs: new Array<number>(16).fill(0),
      lastOutputs: new Array<number>(6).fill(0),
      trail: [],
    };
  }

  private createSpecies(founderGenome: Genome, parentId: number | null, birthTime: number): Species {
    const pheno = computePhenotype(founderGenome, 16);
    const name = generateLatinName(founderGenome, this.rng, this.usedSpeciesNames);
    const sp: Species = {
      id: this.nextSpeciesId++,
      parentId,
      name,
      founderGenome: { ...founderGenome },
      diet: pheno.diet,
      hue: founderGenome.hue,
      birthTime,
      extinctionTime: null,
      population: 0,
      peakPopulation: 0,
      totalMembers: 0,
      maxGeneration: 1,
    };
    this.speciesMap.set(sp.id, sp);
    return sp;
  }

  getSeason(): SeasonType {
    const p = ((this.seasonPhase % 1) + 1) % 1;
    if (p < 0.25) return 'spring';
    if (p < 0.5) return 'summer';
    if (p < 0.75) return 'autumn';
    return 'winter';
  }

  getDayLight(): number {
    if (!this.config.dayNightEnabled) return 0.92;
    // dayPhase 0 = minuit, 0.5 = midi
    const wave = 0.5 - 0.5 * Math.cos(this.dayPhase * Math.PI * 2);
    return clamp(0.24 + wave * 0.76 - this.ashCloud * 0.28, 0.16, 1);
  }

  step(dt = FIXED_DT): void {
    this.tick++;
    this.simTime += dt;

    if (this.config.dayNightEnabled) {
      this.dayPhase = (this.dayPhase + dt / DAY_DURATION) % 1;
    }
    if (this.config.seasonsEnabled) {
      this.seasonPhase = (this.seasonPhase + dt / YEAR_DURATION) % 1;
      const seasonIdx = Math.floor(this.seasonPhase * 4) % 4;
      if (seasonIdx !== this.lastSeasonIndex) {
        this.lastSeasonIndex = seasonIdx;
        const labels: Record<SeasonType, string> = {
          spring: 'Printemps',
          summer: 'Été',
          autumn: 'Automne',
          winter: 'Hiver',
        };
        const season = this.getSeason();
        this.pushEvent('season', `Saison : ${labels[season]}`, 'Les conditions climatiques évoluent.');
      }
    }

    // Décroissance des catastrophes temporaires
    if (this.ashCloud > 0) this.ashCloud = Math.max(0, this.ashCloud - dt * 0.018);
    if (this.radiationBoost > 0) this.radiationBoost = Math.max(0, this.radiationBoost - dt * 0.022);
    if (this.iceAgeShift < 0) this.iceAgeShift = Math.min(0, this.iceAgeShift + dt * 0.0075);

    const dayLight = this.getDayLight();

    // Mise à jour champs toutes les 3 ticks
    if (this.tick % 3 === 0) {
      this.terrain.updateFields(
        dt * 3,
        this.seasonPhase,
        dayLight,
        this.config,
        this.ashCloud,
        this.iceAgeShift,
      );
    }

    this.updateEffects(dt);
    this.updatePlants(dt, dayLight);
    this.updateCarcasses(dt);
    this.rebuildSpatialHashes();
    this.updateCreatures(dt);

    // Abiogenèse de secours si population critique
    if (this.config.autoReseed && this.creatures.length < 10 && this.tick % 30 === 0) {
      this.reseedLife();
    }

    if (this.simTime - this.lastHistoryTime >= 2.0) {
      this.recordHistory();
    }
  }

  private updateEffects(dt: number): void {
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.age += dt;
      if (fx.age >= fx.duration) {
        this.effects.splice(i, 1);
      } else {
        const t = fx.age / fx.duration;
        fx.radius = fx.maxRadius * (fx.kind === 'crater' ? 1 : t);
      }
    }
  }

  private updatePlants(dt: number, dayLight: number): void {
    const season = this.getSeason();
    const seasonGrowth =
      season === 'spring'
        ? 1.25
        : season === 'summer'
          ? 1.05
          : season === 'autumn'
            ? 0.72
            : 0.38;
    const coldPenalty = clamp(1 + this.iceAgeShift * 1.4, 0.25, 1);
    const globalGrowth =
      dayLight * seasonGrowth * coldPenalty * (1 - this.ashCloud * 0.6) * this.config.fertilityRate;

    const newPlants: Plant[] = [];

    for (let i = this.plants.length - 1; i >= 0; i--) {
      const p = this.plants[i];
      const idx = this.terrain.getCellIndex(p.x, p.y);
      const b = this.terrain.biome[idx];

      if (b === BIOME_INDEX.water || b === BIOME_INDEX.mountain || p.energy <= 0.5) {
        this.plants.splice(i, 1);
        continue;
      }

      const toxin = this.terrain.toxin[idx];
      if (toxin > 0.35) {
        p.energy -= toxin * 4.5 * dt;
      }

      const fert = this.terrain.fertility[idx];
      const growthRate = (3.4 + fert * 4.2) * globalGrowth;
      p.energy = Math.min(p.maxEnergy, p.energy + growthRate * dt);
      p.seedCooldown -= dt;

      if (
        p.seedCooldown <= 0 &&
        p.energy > p.maxEnergy * 0.82 &&
        this.plants.length + newPlants.length < MAX_PLANTS &&
        this.rng.chance(0.24 * clamp(globalGrowth, 0.15, 1.5))
      ) {
        p.seedCooldown = this.rng.range(11, 24);
        const angle = this.rng.range(0, Math.PI * 2);
        const dist = this.rng.range(26, 95);
        const sx = clamp(p.x + Math.cos(angle) * dist, 35, WORLD_WIDTH - 35);
        const sy = clamp(p.y + Math.sin(angle) * dist, 35, WORLD_HEIGHT - 35);
        const sIdx = this.terrain.getCellIndex(sx, sy);
        const sb = this.terrain.biome[sIdx];
        if (sb !== BIOME_INDEX.water && sb !== BIOME_INDEX.mountain && this.terrain.toxin[sIdx] < 0.3) {
          const child = this.makePlant(sx, sy, BIOME_ORDER[sb]);
          child.energy = child.maxEnergy * 0.45;
          newPlants.push(child);
        }
      }
    }

    for (const np of newPlants) {
      this.plants.push(np);
    }

    // Germination spontanée douce si la flore chute trop bas
    if (this.plants.length < 150 && this.tick % 6 === 0) {
      const x = this.rng.range(50, WORLD_WIDTH - 50);
      const y = this.rng.range(50, WORLD_HEIGHT - 50);
      const idx = this.terrain.getCellIndex(x, y);
      const b = this.terrain.biome[idx];
      if (b !== BIOME_INDEX.water && b !== BIOME_INDEX.mountain && this.terrain.toxin[idx] < 0.25) {
        this.plants.push(this.makePlant(x, y, BIOME_ORDER[b]));
      }
    }
  }

  private updateCarcasses(dt: number): void {
    for (let i = this.carcasses.length - 1; i >= 0; i--) {
      const c = this.carcasses[i];
      c.age += dt;
      c.energy -= dt * 1.1; // décomposition lente vers humus
      if (this.tick % 10 === 0) {
        this.terrain.addField(this.terrain.fertility, c.x, c.y, 0.015, 1.35);
      }
      if (c.energy <= 0.5 || c.age > 75) {
        this.terrain.addField(this.terrain.fertility, c.x, c.y, 0.08, 1.35);
        this.carcasses.splice(i, 1);
      }
    }
  }

  private rebuildSpatialHashes(): void {
    this.creatureHash.clear();
    for (let i = 0; i < this.creatures.length; i++) {
      this.creatureHash.insert(this.creatures[i]);
    }
    this.plantHash.clear();
    for (let i = 0; i < this.plants.length; i++) {
      this.plantHash.insert(this.plants[i]);
    }
    this.carcassHash.clear();
    for (let i = 0; i < this.carcasses.length; i++) {
      this.carcassHash.insert(this.carcasses[i]);
    }
  }

  private updateCreatures(dt: number): void {
    const newborns: Creature[] = [];
    const deadIndices: number[] = [];

    for (let i = 0; i < this.creatures.length; i++) {
      const c = this.creatures[i];
      c.age += dt;
      c.biteCooldown = Math.max(0, c.biteCooldown - dt);
      c.biteAnim = Math.max(0, c.biteAnim - dt * 2.8);
      c.reproCooldown = Math.max(0, c.reproCooldown - dt);
      c.hurtFlash = Math.max(0, c.hurtFlash - dt * 3);
      c.growthFactor = clamp(0.56 + (c.age / c.phenotype.maturityAge) * 0.44, 0.56, 1);

      const inputs = this.computeSensoryInputs(c);
      c.lastInputs = inputs;
      const outputs = stepBrain(c.brain, inputs, c.hiddenState);
      c.lastOutputs = outputs;

      const forwardCtrl = clamp(outputs[0] * 0.58 + 0.46, 0.04, 1);
      const turnCtrl = clamp(outputs[1], -1, 1);
      const biteCtrl = outputs[2];
      const signalCtrl = outputs[3];
      const reproCtrl = outputs[4];
      const sprintCtrl =
        outputs[5] > 0.35 && c.energy > c.phenotype.maxEnergy * 0.25 ? clamp(outputs[5], 0, 1) : 0;

      c.angle += turnCtrl * c.phenotype.turnSpeed * dt;

      const cellIdx = this.terrain.getCellIndex(c.x, c.y);
      const biome = this.terrain.biome[cellIdx];
      const localTemp = this.terrain.temp[cellIdx];
      const localToxin = this.terrain.toxin[cellIdx];

      let terrainSpeedMult = 1;
      let terrainCostMult = 1;
      if (biome === BIOME_INDEX.water) {
        terrainSpeedMult = c.phenotype.swimSpeed / Math.max(1, c.phenotype.landSpeed);
        terrainCostMult = c.genome.aquatic > 0.45 ? 1.05 : 1.7;
      } else if (biome === BIOME_INDEX.forest) {
        terrainSpeedMult = 1 - clamp((c.genome.size - 1.05) * 0.14, 0, 0.24);
      } else if (biome === BIOME_INDEX.sand || biome === BIOME_INDEX.desert) {
        terrainSpeedMult = 0.92;
      } else if (biome === BIOME_INDEX.tundra) {
        terrainSpeedMult = 0.84 + c.phenotype.furLevel * 0.16;
      }

      const baseSpeed = c.phenotype.landSpeed * terrainSpeedMult * (0.62 + 0.38 * c.growthFactor);
      const targetSpeed = baseSpeed * forwardCtrl * (1 + sprintCtrl * 0.52);

      const desiredVx = Math.cos(c.angle) * targetSpeed;
      const desiredVy = Math.sin(c.angle) * targetSpeed;
      c.vx += (desiredVx - c.vx) * Math.min(1, dt * 8);
      c.vy += (desiredVy - c.vy) * Math.min(1, dt * 8);

      const nextX = c.x + c.vx * dt;
      const nextY = c.y + c.vy * dt;
      const rMargin = c.phenotype.radius * c.growthFactor + 6;

      let resolvedX = clamp(nextX, rMargin, WORLD_WIDTH - rMargin);
      let resolvedY = clamp(nextY, rMargin, WORLD_HEIGHT - rMargin);

      if (resolvedX !== nextX || resolvedY !== nextY) {
        c.angle += Math.PI * 0.55;
      }

      // Collision douce contre les montagnes
      const nextBiome = this.terrain.biome[this.terrain.getCellIndex(resolvedX, resolvedY)];
      if (nextBiome === BIOME_INDEX.mountain) {
        const tryX = this.terrain.biome[this.terrain.getCellIndex(resolvedX, c.y)];
        const tryY = this.terrain.biome[this.terrain.getCellIndex(c.x, resolvedY)];
        if (tryX !== BIOME_INDEX.mountain) {
          resolvedY = c.y;
          c.vy *= -0.4;
        } else if (tryY !== BIOME_INDEX.mountain) {
          resolvedX = c.x;
          c.vx *= -0.4;
        } else {
          resolvedX = c.x;
          resolvedY = c.y;
          c.vx *= -0.5;
          c.vy *= -0.5;
        }
        c.angle += this.rng.range(1.1, 2.2) * (this.rng.chance(0.5) ? 1 : -1);
      }

      const movedDist = Math.hypot(resolvedX - c.x, resolvedY - c.y);
      c.x = resolvedX;
      c.y = resolvedY;
      c.walkPhase += movedDist * 0.24;

      if (this.config.showTrails && this.tick % 5 === 0) {
        c.trail.push({ x: c.x, y: c.y });
        if (c.trail.length > 9) c.trail.shift();
      } else if (!this.config.showTrails && c.trail.length > 0) {
        c.trail.length = 0;
      }

      // Coûts métaboliques et stress environnementaux
      const moveBurn =
        (forwardCtrl * forwardCtrl * 0.72 + sprintCtrl * 1.45) *
        c.genome.speedMuscle *
        Math.pow(c.genome.size, 1.05) *
        terrainCostMult;
      const thermalDiff = Math.abs(localTemp - c.genome.thermalOptimum);
      const thermalTolerance = 0.26 + c.phenotype.furLevel * 0.08;
      const thermalStress = Math.max(0, thermalDiff - thermalTolerance) * 4.2;

      const energyCost =
        (c.phenotype.basalMetabolism + moveBurn + thermalStress) *
        this.config.metabolismScale *
        dt;
      c.energy -= energyCost;

      if (localToxin > 0.14) {
        const poisonDmg = localToxin * 12 * (1 - c.phenotype.toxinResistance) * dt;
        c.health -= poisonDmg;
      } else if (c.energy > c.phenotype.maxEnergy * 0.45 && c.health < c.phenotype.maxHealth) {
        // Régénération naturelle douce quand bien nourri
        c.health = Math.min(c.phenotype.maxHealth, c.health + 2.8 * dt);
      }

      // Alimentation
      this.handleFeeding(c, biteCtrl);

      // Émission de phéromones
      if (this.tick % 4 === 0) {
        if (signalCtrl > 0.35 && c.energy >= c.phenotype.reproThreshold * 0.75) {
          this.terrain.addField(this.terrain.pheroMate, c.x, c.y, 0.22 * c.genome.socialSignal);
        } else if (signalCtrl < -0.35 || c.hurtFlash > 0.3) {
          this.terrain.addField(this.terrain.pheroAlarm, c.x, c.y, 0.28);
        }
      }

      // Reproduction
      if (
        c.energy >= c.phenotype.reproThreshold &&
        c.age >= c.phenotype.maturityAge &&
        c.reproCooldown <= 0 &&
        reproCtrl > -0.25 &&
        this.creatures.length + newborns.length < MAX_CREATURES
      ) {
        const child = this.tryReproduce(c);
        if (child) newborns.push(child);
      }

      if (c.energy <= 0 || c.health <= 0 || c.age >= c.phenotype.maxAge) {
        deadIndices.push(i);
      }
    }

    // Morts (ordre décroissant)
    for (let k = deadIndices.length - 1; k >= 0; k--) {
      const idx = deadIndices[k];
      const dead = this.creatures[idx];
      this.creatures.splice(idx, 1);
      this.totalDeaths++;

      if (this.carcasses.length < MAX_CARCASSES) {
        const carcEnergy = clamp(
          26 + dead.phenotype.maxEnergy * 0.34 + Math.max(0, dead.energy) * 0.35,
          24,
          145,
        );
        this.carcasses.push({
          id: this.nextCarcassId++,
          x: dead.x,
          y: dead.y,
          energy: carcEnergy,
          maxEnergy: carcEnergy,
          radius: dead.phenotype.radius * 0.85,
          age: 0,
          hue: dead.genome.hue,
        });
      }

      const sp = this.speciesMap.get(dead.speciesId);
      if (sp) {
        sp.population = Math.max(0, sp.population - 1);
        if (sp.population === 0 && sp.extinctionTime === null) {
          sp.extinctionTime = this.simTime;
          if (sp.totalMembers >= 4) {
            this.pushEvent(
              'extinction',
              `Extinction : ${sp.name}`,
              `Lignée éteinte après ${Math.round(this.simTime - sp.birthTime)} s (pic ${sp.peakPopulation}).`,
              sp.id,
              `hsl(${Math.round(sp.hue)}, 75%, 60%)`,
            );
          }
        }
      }
    }

    // Naissances
    for (const child of newborns) {
      this.creatures.push(child);
    }
  }

  private computeSensoryInputs(c: Creature): number[] {
    const inputs = new Array<number>(16).fill(0);
    const range = c.genome.visionRange;
    const range2 = range * range;
    const halfFov = c.genome.visionFov * 0.5;
    const sectorBound = halfFov / 3;
    const cosA = Math.cos(c.angle);
    const sinA = Math.sin(c.angle);

    const accumulateSector = (dx: number, dy: number, baseIdx: number, weight = 1): void => {
      const d2 = dx * dx + dy * dy;
      if (d2 <= 1e-4 || d2 > range2) return;
      const dist = Math.sqrt(d2);
      // Angle relatif via rotation inverse
      const lx = dx * cosA + dy * sinA;
      const ly = -dx * sinA + dy * cosA;
      const relAngle = Math.atan2(ly, lx);
      if (Math.abs(relAngle) > halfFov) return;

      const strength = (1 - dist / range) * weight;
      const sector = relAngle < -sectorBound ? 0 : relAngle > sectorBound ? 2 : 1;
      if (strength > inputs[baseIdx + sector]) {
        inputs[baseIdx + sector] = clamp(strength, 0, 1);
      }
    };

    // Plantes (0..2)
    this.plantHash.queryRadius(c.x, c.y, range, (p) => {
      if (p.energy > 4) accumulateSector(p.x - c.x, p.y - c.y, 0, clamp(p.energy / p.maxEnergy + 0.25, 0.3, 1));
    });

    // Proies/carcasses (3..5) & Prédateurs (6..8)
    const isScav = c.phenotype.diet === 'scavenger';
    if (isScav || c.phenotype.scavEfficiency > 0.2) {
      this.carcassHash.queryRadius(c.x, c.y, range, (carc) => {
        accumulateSector(carc.x - c.x, carc.y - c.y, 3, isScav ? 1 : 0.65);
      });
    }

    this.creatureHash.queryRadius(c.x, c.y, range, (other) => {
      if (other.id === c.id) return;
      const dx = other.x - c.x;
      const dy = other.y - c.y;
      if (other.speciesId !== c.speciesId) {
        if (
          other.phenotype.carnEfficiency > 0.34 &&
          other.phenotype.biteDamage > c.phenotype.biteDamage * 0.72
        ) {
          accumulateSector(dx, dy, 6, 1);
        }
        if (c.phenotype.carnEfficiency > 0.2 && other.phenotype.radius <= c.phenotype.radius * 1.45) {
          accumulateSector(dx, dy, 3, 1);
        }
      }
    });

    // Capteur d'obstacle / eau devant (9)
    const probeDist = c.phenotype.radius + 32;
    const px = clamp(c.x + cosA * probeDist, 0, WORLD_WIDTH - 1);
    const py = clamp(c.y + sinA * probeDist, 0, WORLD_HEIGHT - 1);
    const aheadBiome = this.terrain.biome[this.terrain.getCellIndex(px, py)];
    const nearEdge =
      px <= 28 || px >= WORLD_WIDTH - 28 || py <= 28 || py >= WORLD_HEIGHT - 28;
    if (aheadBiome === BIOME_INDEX.mountain || nearEdge) {
      inputs[9] = 1;
    } else if (aheadBiome === BIOME_INDEX.water && c.genome.aquatic < 0.45) {
      inputs[9] = 0.75;
    }

    inputs[10] = clamp((c.energy / c.phenotype.maxEnergy) * 2 - 1, -1, 1);
    inputs[11] = clamp((c.health / c.phenotype.maxHealth) * 2 - 1, -1, 1);

    const localTemp = this.terrain.sampleField(this.terrain.temp, c.x, c.y);
    inputs[12] = clamp((localTemp - c.genome.thermalOptimum) * 2.5, -1, 1);

    // Gradient gauche / droite de phéromones
    const sideAngle = 0.75;
    const feelDist = 34;
    const lx = clamp(c.x + Math.cos(c.angle - sideAngle) * feelDist, 0, WORLD_WIDTH - 1);
    const ly = clamp(c.y + Math.sin(c.angle - sideAngle) * feelDist, 0, WORLD_HEIGHT - 1);
    const rx = clamp(c.x + Math.cos(c.angle + sideAngle) * feelDist, 0, WORLD_WIDTH - 1);
    const ry = clamp(c.y + Math.sin(c.angle + sideAngle) * feelDist, 0, WORLD_HEIGHT - 1);

    const wantMate = c.energy >= c.phenotype.reproThreshold * 0.85 && c.genome.sexualPreference > 0.55;
    const pheroField = wantMate ? this.terrain.pheroMate : this.terrain.pheroFood;
    const leftPhero =
      this.terrain.sampleField(pheroField, lx, ly) -
      this.terrain.sampleField(this.terrain.pheroAlarm, lx, ly);
    const rightPhero =
      this.terrain.sampleField(pheroField, rx, ry) -
      this.terrain.sampleField(this.terrain.pheroAlarm, rx, ry);
    inputs[13] = clamp((rightPhero - leftPhero) * 2.5, -1, 1);

    inputs[14] = clamp(this.terrain.sampleField(this.terrain.toxin, c.x, c.y), 0, 1);
    inputs[15] = Math.sin(c.age * 1.45 + c.id * 0.7);

    return inputs;
  }

  private handleFeeding(c: Creature, biteCtrl: number): void {
    const r = c.phenotype.radius * c.growthFactor;

    // 1. Herbivorie sur plantes
    if (c.phenotype.herbEfficiency > 0.1 && (biteCtrl > -0.35 || c.energy < c.phenotype.maxEnergy * 0.75)) {
      let bestPlant: Plant | null = null;
      let bestDist2 = Infinity;
      this.plantHash.queryRadius(c.x, c.y, r + 16, (p) => {
        if (p.energy <= 2) return;
        const reach = r + p.radius + 4;
        const d2 = (p.x - c.x) * (p.x - c.x) + (p.y - c.y) * (p.y - c.y);
        if (d2 <= reach * reach && d2 < bestDist2) {
          bestDist2 = d2;
          bestPlant = p;
        }
      });

      if (bestPlant !== null) {
        const plant = bestPlant as Plant;
        const take = Math.min(plant.energy, 18 + c.genome.size * 10);
        plant.energy -= take;
        const gain = take * (0.55 + c.phenotype.herbEfficiency * 0.85);
        c.energy = Math.min(c.phenotype.maxEnergy, c.energy + gain);
        c.foodEaten += gain;
        c.biteAnim = 0.7;

        if (plant.kind === 'cactus' && c.genome.armor < 0.3) {
          c.health -= 1.2 * (1 - c.genome.armor);
        }
        this.terrain.addField(this.terrain.pheroFood, c.x, c.y, 0.25);
      }
    }

    // 2. Charognage sur carcasses
    const scavPower = Math.max(c.phenotype.scavEfficiency, c.phenotype.carnEfficiency * 0.45);
    if (scavPower > 0.12) {
      let bestCarcass: Carcass | null = null;
      let bestDist2 = Infinity;
      this.carcassHash.queryRadius(c.x, c.y, r + 15, (carc) => {
        if (carc.energy <= 1) return;
        const reach = r + carc.radius + 5;
        const d2 = (carc.x - c.x) * (carc.x - c.x) + (carc.y - c.y) * (carc.y - c.y);
        if (d2 <= reach * reach && d2 < bestDist2) {
          bestDist2 = d2;
          bestCarcass = carc;
        }
      });

      if (bestCarcass !== null) {
        const carc = bestCarcass as Carcass;
        const take = Math.min(carc.energy, 22 + c.genome.size * 8);
        carc.energy -= take;
        const gain = take * (0.45 + scavPower * 0.9);
        c.energy = Math.min(c.phenotype.maxEnergy, c.energy + gain);
        c.foodEaten += gain;
        c.biteAnim = 0.7;
      }
    }

    // 3. Prédation
    if (c.phenotype.carnEfficiency > 0.2 && c.biteCooldown <= 0 && biteCtrl > 0.0) {
      let bestPrey: Creature | null = null;
      let bestDist2 = Infinity;
      const desperate = c.energy < c.phenotype.maxEnergy * 0.22;

      this.creatureHash.queryRadius(c.x, c.y, r + 24, (other) => {
        if (other.id === c.id || other.health <= 0) return;
        if (other.speciesId === c.speciesId && !desperate) return;
        const otherR = other.phenotype.radius * other.growthFactor;
        const reach = r + otherR + 6;
        const d2 = (other.x - c.x) * (other.x - c.x) + (other.y - c.y) * (other.y - c.y);
        if (d2 <= reach * reach && d2 < bestDist2) {
          bestDist2 = d2;
          bestPrey = other;
        }
      });

      if (bestPrey !== null) {
        const prey = bestPrey as Creature;
        const dmg = (c.phenotype.biteDamage * c.growthFactor) / prey.phenotype.defense;
        prey.health -= dmg;
        prey.hurtFlash = 1;
        c.biteCooldown = 0.55;
        c.biteAnim = 1;

        const gain = dmg * (1.1 + c.phenotype.carnEfficiency * 0.85);
        c.energy = Math.min(c.phenotype.maxEnergy, c.energy + gain);
        c.foodEaten += gain;
        if (prey.health <= 0) {
          c.kills++;
        }

        // Venin défensif de la proie
        if (prey.genome.toxinGland > 0.2) {
          c.health -= prey.genome.toxinGland * 11 * (1 - c.phenotype.toxinResistance);
        }

        this.terrain.addField(this.terrain.pheroAlarm, prey.x, prey.y, 0.55);
        this.addEffect('bite', prey.x, prey.y, 16, 0.28, '#f87171');
      }
    }
  }

  private tryReproduce(c: Creature): Creature | null {
    const wantsSexual = c.genome.sexualPreference > 0.55;
    let mate: Creature | null = null;

    if (wantsSexual) {
      const searchR = c.phenotype.radius + 78;
      let bestDist2 = Infinity;
      this.creatureHash.queryRadius(c.x, c.y, searchR, (other) => {
        if (
          other.id === c.id ||
          other.age < other.phenotype.maturityAge ||
          other.reproCooldown > 0 ||
          other.energy < other.phenotype.reproThreshold * 0.65
        ) {
          return;
        }
        const distG = geneticDistance(c.genome, other.genome);
        if (distG > this.config.speciationThreshold * 1.35) return;
        const d2 = (other.x - c.x) * (other.x - c.x) + (other.y - c.y) * (other.y - c.y);
        if (d2 < bestDist2) {
          bestDist2 = d2;
          mate = other;
        }
      });

      // Parthénogenèse de secours seulement si quasi au maximum d'énergie
      if (!mate && c.energy < c.phenotype.maxEnergy * 0.94) {
        return null;
      }
    }

    const totalMutScale = this.config.mutationScale * (1 + this.radiationBoost * 2.2);
    const baseGenome = mate ? crossoverGenome(c.genome, (mate as Creature).genome, this.rng) : c.genome;
    const baseBrain = mate ? crossoverBrain(c.brain, (mate as Creature).brain, this.rng) : c.brain;

    const childGenome = mutateGenome(baseGenome, this.rng, totalMutScale);
    const childBrain = mutateBrain(baseBrain, this.rng, childGenome.mutationRate * totalMutScale);

    const investmentEnergy = c.phenotype.reproThreshold * c.genome.offspringInvestment;
    if (mate) {
      const m = mate as Creature;
      c.energy -= investmentEnergy * 0.72;
      m.energy -= investmentEnergy * 0.28;
      m.reproCooldown = 6;
      m.childrenCount++;
    } else {
      c.energy -= investmentEnergy;
    }

    c.reproCooldown = 6.5;
    c.childrenCount++;
    this.totalBirths++;

    // Spéciation automatique
    let childSpeciesId = c.speciesId;
    const parentSpecies = this.speciesMap.get(c.speciesId);
    if (
      parentSpecies &&
      this.speciesMap.size < 180 &&
      geneticDistance(childGenome, parentSpecies.founderGenome) > this.config.speciationThreshold
    ) {
      const newSp = this.createSpecies(childGenome, parentSpecies.id, this.simTime);
      childSpeciesId = newSp.id;
      this.pushEvent(
        'speciation',
        `Spéciation : ${newSp.name}`,
        `Issue de ${parentSpecies.name} à la génération ${c.generation + 1}.`,
        newSp.id,
        `hsl(${Math.round(newSp.hue)}, 78%, 62%)`,
      );
    }

    const childGen = c.generation + 1;
    this.maxGeneration = Math.max(this.maxGeneration, childGen);

    const sp = this.speciesMap.get(childSpeciesId);
    if (sp) {
      sp.population++;
      sp.totalMembers++;
      sp.peakPopulation = Math.max(sp.peakPopulation, sp.population);
      sp.maxGeneration = Math.max(sp.maxGeneration, childGen);
      if (sp.extinctionTime !== null) sp.extinctionTime = null;
    }

    const offsetAngle = this.rng.range(0, Math.PI * 2);
    const spawnDist = c.phenotype.radius * 1.4;
    const cx = clamp(c.x + Math.cos(offsetAngle) * spawnDist, 24, WORLD_WIDTH - 24);
    const cy = clamp(c.y + Math.sin(offsetAngle) * spawnDist, 24, WORLD_HEIGHT - 24);

    const child = this.makeCreature({
      speciesId: childSpeciesId,
      parentId: c.id,
      generation: childGen,
      x: cx,
      y: cy,
      genome: childGenome,
      brain: childBrain,
      energy: investmentEnergy * 1.18,
      age: 0,
    });

    if (this.effects.length < 80) {
      this.addEffect('birth', cx, cy, 22, 0.45, `hsl(${Math.round(childGenome.hue)}, 80%, 65%)`);
    }

    return child;
  }

  private reseedLife(): void {
    const pos = this.findSpawnPoint();
    const g = createGenome(
      {
        herbivory: 0.85,
        carnivory: 0.05,
        scavenging: 0.1,
        thermalOptimum: this.terrain.sampleField(this.terrain.temp, pos.x, pos.y),
      },
      this.rng,
    );
    const sp = this.createSpecies(g, null, this.simTime);
    for (let i = 0; i < 4; i++) {
      const pheno = computePhenotype(g, 16);
      const child = this.makeCreature({
        speciesId: sp.id,
        parentId: null,
        generation: 1,
        x: clamp(pos.x + this.rng.range(-40, 40), 40, WORLD_WIDTH - 40),
        y: clamp(pos.y + this.rng.range(-40, 40), 40, WORLD_HEIGHT - 40),
        genome: mutateGenome(g, this.rng, 0.4),
        brain: createInstinctBrain(pheno.diet, this.rng),
        energy: pheno.maxEnergy * 0.78,
        age: pheno.maturityAge,
      });
      this.creatures.push(child);
      sp.population++;
      sp.totalMembers++;
    }
    sp.peakPopulation = Math.max(sp.peakPopulation, sp.population);
    this.pushEvent('abiogenesis', `Émergence : ${sp.name}`, 'Abiogenèse de secours déclenchée.', sp.id);
  }

  applyTool(tool: ToolMode, x: number, y: number, radius = 90): void {
    if (tool === 'inspect') return;

    if (tool === 'feed') {
      this.terrain.paintCircle(x, y, radius, (idx, falloff) => {
        this.terrain.fertility[idx] = clamp(this.terrain.fertility[idx] + falloff * 0.25, 0, 1.3);
      });
      for (let i = 0; i < 3; i++) {
        if (this.plants.length >= MAX_PLANTS) break;
        const a = this.rng.range(0, Math.PI * 2);
        const d = this.rng.range(0, radius * 0.85);
        const px = clamp(x + Math.cos(a) * d, 30, WORLD_WIDTH - 30);
        const py = clamp(y + Math.sin(a) * d, 30, WORLD_HEIGHT - 30);
        const b = this.terrain.getBiomeAt(px, py);
        if (b !== 'water' && b !== 'mountain') {
          this.plants.push(this.makePlant(px, py, b));
        }
      }
    } else if (tool === 'mutagen') {
      this.addEffect('mutagen', x, y, radius, 0.55, '#c084fc');
      const r2 = radius * radius;
      for (const c of this.creatures) {
        const d2 = (c.x - x) * (c.x - x) + (c.y - y) * (c.y - y);
        if (d2 <= r2 && this.rng.chance(0.5)) {
          c.genome = mutateGenome(c.genome, this.rng, 2.0);
          c.brain = mutateBrain(c.brain, this.rng, 0.32);
          c.phenotype = computePhenotype(c.genome, c.brain.connections.length);
        }
      }
    } else if (tool === 'toxin') {
      this.addEffect('toxin', x, y, radius, 0.45, '#a855f7');
      this.terrain.paintCircle(x, y, radius, (idx, falloff) => {
        this.terrain.toxin[idx] = clamp(this.terrain.toxin[idx] + falloff * 0.75, 0, 2.5);
      });
    } else if (tool === 'mountain') {
      this.terrain.paintCircle(x, y, radius, (idx, falloff) => {
        if (falloff > 0.2) {
          this.terrain.elevation[idx] = clamp(
            Math.max(this.terrain.elevation[idx], 0.85 + falloff * 0.12),
            0,
            0.98,
          );
          this.terrain.biome[idx] = BIOME_INDEX.mountain;
        }
      });
      this.terrain.terrainDirty = true;
      this.clearEntitiesInWaterOrMountain(true);
    } else if (tool === 'water') {
      this.terrain.paintCircle(x, y, radius, (idx, falloff) => {
        if (falloff > 0.15) {
          this.terrain.elevation[idx] = clamp(
            Math.min(this.terrain.elevation[idx], 0.24),
            0.04,
            0.98,
          );
          this.terrain.moisture[idx] = 0.92;
          this.terrain.biome[idx] = BIOME_INDEX.water;
        }
      });
      this.terrain.terrainDirty = true;
      this.clearEntitiesInWaterOrMountain(false);
    } else if (tool === 'clear') {
      this.terrain.paintCircle(x, y, radius, (idx) => {
        this.terrain.toxin[idx] = 0;
        const b = this.terrain.biome[idx];
        if (b === BIOME_INDEX.mountain || b === BIOME_INDEX.water) {
          this.terrain.elevation[idx] = 0.52;
          this.terrain.moisture[idx] = 0.48;
          this.terrain.baseTemp[idx] = clamp(this.terrain.baseTemp[idx], 0.35, 0.62);
          this.terrain.fertility[idx] = 0.72;
          this.terrain.biome[idx] = BIOME_INDEX.meadow;
          this.terrain.terrainDirty = true;
        }
      });
    }
  }

  private clearEntitiesInWaterOrMountain(onlyMountain: boolean): void {
    for (let i = this.plants.length - 1; i >= 0; i--) {
      const p = this.plants[i];
      const b = this.terrain.biome[this.terrain.getCellIndex(p.x, p.y)];
      if (b === BIOME_INDEX.mountain || b === BIOME_INDEX.water) {
        this.plants.splice(i, 1);
      }
    }
    if (!onlyMountain) return;
    for (const c of this.creatures) {
      const b = this.terrain.biome[this.terrain.getCellIndex(c.x, c.y)];
      if (b === BIOME_INDEX.mountain) {
        const angle = this.rng.range(0, Math.PI * 2);
        c.x = clamp(c.x + Math.cos(angle) * 70, 30, WORLD_WIDTH - 30);
        c.y = clamp(c.y + Math.sin(angle) * 70, 30, WORLD_HEIGHT - 30);
      }
    }
  }

  triggerCatastrophe(type: CatastropheType, x?: number, y?: number): void {
    if (type === 'asteroid') {
      const ix = x ?? this.rng.range(WORLD_WIDTH * 0.25, WORLD_WIDTH * 0.75);
      const iy = y ?? this.rng.range(WORLD_HEIGHT * 0.25, WORLD_HEIGHT * 0.75);
      const blastR = 340;
      const r2 = blastR * blastR;

      this.addEffect('shockwave', ix, iy, 540, 1.4, '#fb923c');
      this.addEffect('crater', ix, iy, 125, 16, '#451a03');
      this.ashCloud = 0.85;

      // Détruire les plantes proches & ajouter cratère/toxine légère
      this.terrain.paintCircle(ix, iy, 150, (idx, falloff) => {
        this.terrain.fertility[idx] = clamp(this.terrain.fertility[idx] * (1 - falloff * 0.6), 0.05, 1);
        this.terrain.toxin[idx] = clamp(this.terrain.toxin[idx] + falloff * 0.45, 0, 2);
      });
      for (let i = this.plants.length - 1; i >= 0; i--) {
        const p = this.plants[i];
        if ((p.x - ix) ** 2 + (p.y - iy) ** 2 < r2 * 0.65) {
          this.plants.splice(i, 1);
        }
      }
      for (const c of this.creatures) {
        const d = Math.hypot(c.x - ix, c.y - iy);
        if (d < blastR) {
          const factor = 1 - d / blastR;
          const dmg = (140 * factor) / (1 + c.genome.armor * 1.4);
          c.health -= dmg;
          c.hurtFlash = 1;
        }
      }

      this.pushEvent(
        'catastrophe',
        "Impact d'astéroïde",
        'Onde de choc dévastatrice et hiver d’impact temporaire.',
        undefined,
        '#fb923c',
      );
    } else if (type === 'ice-age') {
      this.iceAgeShift = -0.35;
      this.pushEvent(
        'catastrophe',
        'Ère glaciaire',
        'Chute brutale des températures : avantage aux espèces à fourrure.',
        undefined,
        '#38bdf8',
      );
    } else if (type === 'radiation') {
      this.radiationBoost = 1.0;
      this.addEffect('mutagen', WORLD_WIDTH * 0.5, WORLD_HEIGHT * 0.5, 950, 1.1, '#c084fc');
      for (const c of this.creatures) {
        if (this.rng.chance(0.4)) {
          c.genome = mutateGenome(c.genome, this.rng, 1.9);
          c.brain = mutateBrain(c.brain, this.rng, 0.25);
          c.phenotype = computePhenotype(c.genome, c.brain.connections.length);
        }
      }
      this.pushEvent(
        'catastrophe',
        'Impulsion radioactive',
        'Taux de mutation triplé temporairement à travers le terrarium.',
        undefined,
        '#c084fc',
      );
    } else if (type === 'bloom') {
      for (let i = 0; i < GRID_COUNT; i++) {
        const b = this.terrain.biome[i];
        if (b !== BIOME_INDEX.water && b !== BIOME_INDEX.mountain) {
          this.terrain.fertility[i] = clamp(this.terrain.fertility[i] + 0.35, 0, 1.3);
        }
      }
      this.spawnInitialPlants(Math.min(MAX_PLANTS, this.plants.length + 75));
      this.pushEvent(
        'catastrophe',
        'Printemps luxuriant',
        'Explosion végétale et enrichissement global des sols.',
        undefined,
        '#4ade80',
      );
    }
  }

  cloneCreature(id: number): Creature | null {
    const src = this.creatures.find((c) => c.id === id);
    if (!src || this.creatures.length >= MAX_CREATURES) return null;

    const a = this.rng.range(0, Math.PI * 2);
    const nx = clamp(src.x + Math.cos(a) * (src.phenotype.radius * 2 + 8), 25, WORLD_WIDTH - 25);
    const ny = clamp(src.y + Math.sin(a) * (src.phenotype.radius * 2 + 8), 25, WORLD_HEIGHT - 25);
    const cloned = this.makeCreature({
      speciesId: src.speciesId,
      parentId: src.id,
      generation: src.generation + 1,
      x: nx,
      y: ny,
      genome: { ...src.genome },
      brain: {
        hiddenCount: src.brain.hiddenCount,
        connections: src.brain.connections.map((conn) => ({ ...conn })),
      },
      energy: src.phenotype.maxEnergy * 0.78,
      age: src.phenotype.maturityAge,
    });
    this.creatures.push(cloned);
    this.totalBirths++;

    const sp = this.speciesMap.get(src.speciesId);
    if (sp) {
      sp.population++;
      sp.totalMembers++;
      sp.peakPopulation = Math.max(sp.peakPopulation, sp.population);
    }
    this.addEffect('birth', nx, ny, 24, 0.5, '#34d399');
    return cloned;
  }

  private addEffect(
    kind: VisualEffect['kind'],
    x: number,
    y: number,
    maxRadius: number,
    duration: number,
    color: string,
  ): void {
    this.effects.push({
      id: this.nextEffectId++,
      kind,
      x,
      y,
      radius: 2,
      maxRadius,
      age: 0,
      duration,
      color,
    });
  }

  private pushEvent(
    kind: EcoEvent['kind'],
    title: string,
    detail: string,
    speciesId?: number,
    color?: string,
  ): void {
    this.events.unshift({
      id: this.nextEventId++,
      time: this.simTime,
      kind,
      title,
      detail,
      speciesId,
      color,
    });
    if (this.events.length > 80) {
      this.events.length = 80;
    }
  }

  private recordHistory(): void {
    this.lastHistoryTime = this.simTime;
    const counts = this.getDietCounts();
    let sumSize = 0;
    let sumSpeed = 0;
    let sumArmor = 0;
    let sumAquatic = 0;
    let sumThermal = 0;
    let sumCarn = 0;
    let sumEdges = 0;

    const n = this.creatures.length;
    for (let i = 0; i < n; i++) {
      const c = this.creatures[i];
      sumSize += c.genome.size;
      sumSpeed += c.genome.speedMuscle;
      sumArmor += c.genome.armor;
      sumAquatic += c.genome.aquatic;
      sumThermal += c.genome.thermalOptimum;
      sumCarn += c.genome.carnivory;
      sumEdges += c.brain.connections.length;
    }

    let speciesAlive = 0;
    for (const sp of this.speciesMap.values()) {
      if (sp.population > 0) speciesAlive++;
    }

    const inv = n > 0 ? 1 / n : 0;
    this.history.push({
      time: this.simTime,
      total: n,
      herbivore: counts.herbivore,
      carnivore: counts.carnivore,
      omnivore: counts.omnivore,
      scavenger: counts.scavenger,
      plants: this.plants.length,
      speciesAlive,
      avgSize: sumSize * inv,
      avgSpeed: sumSpeed * inv,
      avgArmor: sumArmor * inv,
      avgAquatic: sumAquatic * inv,
      avgThermal: sumThermal * inv,
      avgCarnivory: sumCarn * inv,
      avgBrainEdges: sumEdges * inv,
    });

    if (this.history.length > 260) {
      this.history.shift();
    }
  }

  getDietCounts(): DietCounts {
    const counts: DietCounts = {
      herbivore: 0,
      carnivore: 0,
      omnivore: 0,
      scavenger: 0,
    };
    for (let i = 0; i < this.creatures.length; i++) {
      counts[this.creatures[i].phenotype.diet]++;
    }
    return counts;
  }

  getSnapshot(selectedCreatureId: number | null): WorldSnapshot {
    const dietCounts = this.getDietCounts();
    let speciesAlive = 0;
    const speciesList: SpeciesSummary[] = [];

    for (const sp of this.speciesMap.values()) {
      if (sp.population > 0) speciesAlive++;
      speciesList.push({
        id: sp.id,
        parentId: sp.parentId,
        name: sp.name,
        diet: sp.diet,
        hue: sp.hue,
        birthTime: sp.birthTime,
        extinctionTime: sp.extinctionTime,
        population: sp.population,
        peakPopulation: sp.peakPopulation,
        totalMembers: sp.totalMembers,
        maxGeneration: sp.maxGeneration,
      });
    }
    speciesList.sort((a, b) => b.population - a.population || b.totalMembers - a.totalMembers);

    let selectedCreature: CreatureSnapshot | null = null;
    if (selectedCreatureId !== null) {
      const found = this.creatures.find((c) => c.id === selectedCreatureId);
      if (found) {
        const sp = this.speciesMap.get(found.speciesId);
        selectedCreature = {
          id: found.id,
          speciesId: found.speciesId,
          speciesName: sp?.name ?? 'Inconnue',
          generation: found.generation,
          x: found.x,
          y: found.y,
          energy: found.energy,
          health: found.health,
          age: found.age,
          growthFactor: found.growthFactor,
          childrenCount: found.childrenCount,
          foodEaten: found.foodEaten,
          kills: found.kills,
          biome: this.terrain.getBiomeAt(found.x, found.y),
          localTemp: this.terrain.sampleField(this.terrain.temp, found.x, found.y),
          genome: { ...found.genome },
          phenotype: { ...found.phenotype },
          brain: {
            hiddenCount: found.brain.hiddenCount,
            connections: found.brain.connections.map((conn) => ({ ...conn })),
          },
          hiddenState: [...found.hiddenState],
          lastInputs: [...found.lastInputs],
          lastOutputs: [...found.lastOutputs],
        };
      }
    }

    return {
      presetId: this.presetId,
      simTime: this.simTime,
      tick: this.tick,
      population: this.creatures.length,
      plantCount: this.plants.length,
      carcassCount: this.carcasses.length,
      speciesAlive,
      totalSpecies: this.speciesMap.size,
      maxGeneration: this.maxGeneration,
      totalBirths: this.totalBirths,
      totalDeaths: this.totalDeaths,
      season: this.getSeason(),
      seasonProgress: this.seasonPhase,
      dayPhase: this.dayPhase,
      dayLight: this.getDayLight(),
      ashCloud: this.ashCloud,
      radiationBoost: this.radiationBoost,
      iceAgeShift: this.iceAgeShift,
      dietCounts,
      selectedCreature,
      speciesList,
      events: this.events.slice(0, 40),
      history: [...this.history],
      config: { ...this.config },
    };
  }

  exportWorldJson(): string {
    return JSON.stringify({
      version: 1,
      presetId: this.presetId,
      rngState: this.rng.getState(),
      simTime: this.simTime,
      tick: this.tick,
      dayPhase: this.dayPhase,
      seasonPhase: this.seasonPhase,
      ashCloud: this.ashCloud,
      radiationBoost: this.radiationBoost,
      iceAgeShift: this.iceAgeShift,
      totalBirths: this.totalBirths,
      totalDeaths: this.totalDeaths,
      maxGeneration: this.maxGeneration,
      counters: {
        c: this.nextCreatureId,
        p: this.nextPlantId,
        k: this.nextCarcassId,
        s: this.nextSpeciesId,
        e: this.nextEventId,
      },
      config: this.config,
      terrain: {
        elevation: Array.from(this.terrain.elevation, (v) => Math.round(v * 1000) / 1000),
        moisture: Array.from(this.terrain.moisture, (v) => Math.round(v * 1000) / 1000),
        baseTemp: Array.from(this.terrain.baseTemp, (v) => Math.round(v * 1000) / 1000),
        fertility: Array.from(this.terrain.fertility, (v) => Math.round(v * 1000) / 1000),
        toxin: Array.from(this.terrain.toxin, (v) => Math.round(v * 1000) / 1000),
        biome: Array.from(this.terrain.biome),
      },
      creatures: this.creatures,
      plants: this.plants,
      carcasses: this.carcasses,
      species: Array.from(this.speciesMap.values()),
      events: this.events,
      history: this.history,
    });
  }

  importWorldJson(rawJson: string): void {
    const data = JSON.parse(rawJson);
    if (!data || data.version !== 1 || !data.terrain || !Array.isArray(data.creatures)) {
      throw new Error('Format de sauvegarde Pangæa invalide.');
    }

    this.presetId = data.presetId ?? 'pangaea';
    this.rng.setState(data.rngState ?? 4242);
    this.simTime = Number(data.simTime) || 0;
    this.tick = Number(data.tick) || 0;
    this.dayPhase = Number(data.dayPhase) || 0.4;
    this.seasonPhase = Number(data.seasonPhase) || 0.1;
    this.ashCloud = Number(data.ashCloud) || 0;
    this.radiationBoost = Number(data.radiationBoost) || 0;
    this.iceAgeShift = Number(data.iceAgeShift) || 0;
    this.totalBirths = Number(data.totalBirths) || 0;
    this.totalDeaths = Number(data.totalDeaths) || 0;
    this.maxGeneration = Number(data.maxGeneration) || 1;
    this.config = { ...createDefaultConfig(), ...(data.config ?? {}) };

    this.nextCreatureId = data.counters?.c ?? 1;
    this.nextPlantId = data.counters?.p ?? 1;
    this.nextCarcassId = data.counters?.k ?? 1;
    this.nextSpeciesId = data.counters?.s ?? 1;
    this.nextEventId = data.counters?.e ?? 1;

    this.terrain.elevation.set(data.terrain.elevation);
    this.terrain.moisture.set(data.terrain.moisture);
    this.terrain.baseTemp.set(data.terrain.baseTemp);
    this.terrain.fertility.set(data.terrain.fertility);
    this.terrain.toxin.set(data.terrain.toxin);
    this.terrain.biome.set(data.terrain.biome);
    this.terrain.terrainDirty = true;
    this.terrain.updateFields(
      0.05,
      this.seasonPhase,
      this.getDayLight(),
      this.config,
      this.ashCloud,
      this.iceAgeShift,
    );

    this.creatures = data.creatures;
    this.plants = data.plants ?? [];
    this.carcasses = data.carcasses ?? [];
    this.speciesMap.clear();
    this.usedSpeciesNames.clear();
    for (const sp of data.species ?? []) {
      this.speciesMap.set(sp.id, sp);
      this.usedSpeciesNames.add(sp.name);
    }
    this.events = data.events ?? [];
    this.history = data.history ?? [];
    this.effects = [];
    this.lastHistoryTime = this.simTime;
  }
}

export { WORLD_HEIGHT, WORLD_WIDTH, CELL_SIZE, GRID_COLS, GRID_ROWS };
