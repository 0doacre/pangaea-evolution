import type { Genome, PresetId, PresetMeta, WorldConfig } from './types';

export const PRESETS: readonly PresetMeta[] = [
  {
    id: 'pangaea',
    name: 'Pangée Originelle',
    subtitle: 'Équilibre continental',
    description:
      'Un supercontinent complet avec montagnes boréales, forêts centrales, fleuve navigable et dunes australes.',
  },
  {
    id: 'archipelago',
    name: 'Archipel de Darwin',
    subtitle: 'Spéciation insulaire',
    description:
      'Quatre îles aux climats contrastés séparées par la mer : idéal pour observer la divergence allopatrique.',
  },
  {
    id: 'arms-race',
    name: 'Course aux Armements',
    subtitle: 'Prédation & carapaces',
    description:
      'Vastes plaines fertiles favorisant une escalade rapide entre prédateurs rapides, proies blindées et glandes venimeuses.',
  },
  {
    id: 'oasis',
    name: 'Désert & Oasis',
    subtitle: 'Stress hydrique & chaleur',
    description:
      'Un désert brûlant ponctué de trois oasis luxuriantes où la concurrence et la thermorégulation dominent.',
  },
  {
    id: 'eternal-winter',
    name: 'Hiver Éternel',
    subtitle: 'Survie polaire',
    description:
      'Toundra glacée et lacs boréaux exigeant fourrure épaisse, économie métabolique et adaptation au froid.',
  },
];

export interface LineageSeed {
  count: number;
  genome: Partial<Genome>;
  preferWater?: boolean;
  preferCold?: boolean;
  preferWarm?: boolean;
}

export interface PresetSetup {
  config: Partial<WorldConfig>;
  initialPlants: number;
  lineages: LineageSeed[];
}

export function getPresetSetup(preset: PresetId): PresetSetup {
  switch (preset) {
    case 'archipelago':
      return {
        config: {
          speciationThreshold: 0.24,
          mutationScale: 1.15,
          fertilityRate: 1.1,
        },
        initialPlants: 320,
        lineages: [
          {
            count: 20,
            genome: {
              size: 0.85,
              speedMuscle: 0.78,
              herbivory: 0.88,
              carnivory: 0.04,
              scavenging: 0.08,
              aquatic: 0.35,
              thermalOptimum: 0.5,
              hue: 135,
              pattern: 2,
              legPairs: 2,
            },
          },
          {
            count: 14,
            genome: {
              size: 0.92,
              speedMuscle: 0.88,
              herbivory: 0.55,
              carnivory: 0.15,
              scavenging: 0.1,
              aquatic: 0.75,
              thermalOptimum: 0.52,
              hue: 192,
              pattern: 1,
              legPairs: 2,
            },
            preferWater: true,
          },
          {
            count: 10,
            genome: {
              size: 1.12,
              speedMuscle: 1.02,
              herbivory: 0.05,
              carnivory: 0.88,
              scavenging: 0.12,
              aquatic: 0.4,
              thermalOptimum: 0.52,
              hue: 14,
              pattern: 1,
              legPairs: 2,
            },
          },
          {
            count: 8,
            genome: {
              size: 0.78,
              speedMuscle: 0.75,
              herbivory: 0.18,
              carnivory: 0.1,
              scavenging: 0.85,
              aquatic: 0.32,
              thermalOptimum: 0.45,
              hue: 40,
              pattern: 0,
              legPairs: 3,
            },
          },
        ],
      };

    case 'arms-race':
      return {
        config: {
          mutationScale: 1.3,
          fertilityRate: 1.25,
          speciationThreshold: 0.25,
        },
        initialPlants: 380,
        lineages: [
          {
            count: 24,
            genome: {
              size: 0.95,
              speedMuscle: 0.92,
              armor: 0.35,
              herbivory: 0.9,
              carnivory: 0.03,
              scavenging: 0.06,
              aquatic: 0.2,
              thermalOptimum: 0.54,
              toxinGland: 0.22,
              hue: 148,
              pattern: 2,
              legPairs: 2,
            },
          },
          {
            count: 16,
            genome: {
              size: 1.22,
              speedMuscle: 1.12,
              armor: 0.2,
              herbivory: 0.04,
              carnivory: 0.92,
              scavenging: 0.1,
              aquatic: 0.18,
              thermalOptimum: 0.54,
              visionRange: 215,
              hue: 6,
              pattern: 1,
              legPairs: 2,
            },
          },
          {
            count: 10,
            genome: {
              size: 1.02,
              speedMuscle: 0.84,
              armor: 0.45,
              herbivory: 0.48,
              carnivory: 0.46,
              scavenging: 0.12,
              aquatic: 0.25,
              thermalOptimum: 0.54,
              hue: 280,
              pattern: 2,
              legPairs: 3,
            },
          },
          {
            count: 10,
            genome: {
              size: 0.78,
              speedMuscle: 0.82,
              herbivory: 0.12,
              carnivory: 0.1,
              scavenging: 0.88,
              aquatic: 0.22,
              thermalOptimum: 0.54,
              hue: 38,
              pattern: 0,
              legPairs: 3,
            },
          },
        ],
      };

    case 'oasis':
      return {
        config: {
          fertilityRate: 0.95,
          temperatureOffset: 0.08,
          speciationThreshold: 0.26,
        },
        initialPlants: 260,
        lineages: [
          {
            count: 22,
            genome: {
              size: 0.84,
              speedMuscle: 0.88,
              armor: 0.24,
              herbivory: 0.88,
              carnivory: 0.04,
              scavenging: 0.08,
              aquatic: 0.25,
              thermalOptimum: 0.72,
              hue: 46,
              pattern: 2,
              legPairs: 3,
            },
            preferWarm: true,
          },
          {
            count: 10,
            genome: {
              size: 1.08,
              speedMuscle: 1.04,
              herbivory: 0.06,
              carnivory: 0.86,
              scavenging: 0.14,
              aquatic: 0.2,
              thermalOptimum: 0.74,
              hue: 18,
              pattern: 1,
              legPairs: 2,
            },
            preferWarm: true,
          },
          {
            count: 12,
            genome: {
              size: 0.76,
              speedMuscle: 0.8,
              herbivory: 0.22,
              carnivory: 0.12,
              scavenging: 0.82,
              aquatic: 0.18,
              thermalOptimum: 0.76,
              hue: 28,
              pattern: 0,
              legPairs: 3,
            },
            preferWarm: true,
          },
        ],
      };

    case 'eternal-winter':
      return {
        config: {
          temperatureOffset: -0.05,
          fertilityRate: 0.92,
          speciationThreshold: 0.26,
        },
        initialPlants: 280,
        lineages: [
          {
            count: 22,
            genome: {
              size: 1.1,
              speedMuscle: 0.76,
              armor: 0.2,
              herbivory: 0.88,
              carnivory: 0.04,
              scavenging: 0.1,
              aquatic: 0.3,
              thermalOptimum: 0.2,
              hue: 195,
              saturation: 0.42,
              lightness: 0.72,
              pattern: 0,
              legPairs: 2,
            },
            preferCold: true,
          },
          {
            count: 10,
            genome: {
              size: 1.24,
              speedMuscle: 0.96,
              herbivory: 0.06,
              carnivory: 0.86,
              scavenging: 0.12,
              aquatic: 0.28,
              thermalOptimum: 0.22,
              hue: 220,
              saturation: 0.45,
              lightness: 0.65,
              pattern: 1,
              legPairs: 2,
            },
            preferCold: true,
          },
          {
            count: 10,
            genome: {
              size: 0.86,
              speedMuscle: 0.74,
              herbivory: 0.25,
              carnivory: 0.12,
              scavenging: 0.78,
              aquatic: 0.35,
              thermalOptimum: 0.2,
              hue: 170,
              saturation: 0.4,
              lightness: 0.62,
              pattern: 2,
              legPairs: 3,
            },
            preferCold: true,
          },
        ],
      };

    case 'pangaea':
    default:
      return {
        config: {
          speciationThreshold: 0.27,
          mutationScale: 1.0,
          fertilityRate: 1.08,
        },
        initialPlants: 360,
        lineages: [
          {
            count: 24,
            genome: {
              size: 0.9,
              speedMuscle: 0.8,
              armor: 0.16,
              herbivory: 0.9,
              carnivory: 0.04,
              scavenging: 0.06,
              aquatic: 0.26,
              thermalOptimum: 0.5,
              hue: 142,
              pattern: 2,
              legPairs: 2,
            },
          },
          {
            count: 11,
            genome: {
              size: 1.15,
              speedMuscle: 1.02,
              armor: 0.18,
              herbivory: 0.04,
              carnivory: 0.88,
              scavenging: 0.12,
              aquatic: 0.24,
              thermalOptimum: 0.52,
              visionRange: 205,
              hue: 10,
              pattern: 1,
              legPairs: 2,
            },
          },
          {
            count: 10,
            genome: {
              size: 0.96,
              speedMuscle: 0.84,
              armor: 0.22,
              herbivory: 0.52,
              carnivory: 0.44,
              scavenging: 0.1,
              aquatic: 0.58,
              thermalOptimum: 0.48,
              hue: 185,
              pattern: 1,
              legPairs: 2,
            },
          },
          {
            count: 9,
            genome: {
              size: 0.78,
              speedMuscle: 0.78,
              armor: 0.25,
              herbivory: 0.12,
              carnivory: 0.12,
              scavenging: 0.86,
              aquatic: 0.25,
              thermalOptimum: 0.52,
              hue: 36,
              pattern: 0,
              legPairs: 3,
            },
          },
        ],
      };
  }
}
