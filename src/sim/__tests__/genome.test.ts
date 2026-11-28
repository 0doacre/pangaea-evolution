import { describe, expect, it } from 'vitest';
import {
  classifyDiet,
  computePhenotype,
  createGenome,
  crossoverGenome,
  generateLatinName,
  geneticDistance,
  mutateGenome,
} from '../genome';
import { SeededRng } from '../rng';

describe('Génome et compromis phénotypiques', () => {
  it('borne les gènes et respecte le compromis allométrique et trophique', () => {
    const rng = new SeededRng(101);
    const small = createGenome({ size: 0.7, herbivory: 0.9, carnivory: 0.05, scavenging: 0.05 }, rng);
    const large = createGenome({ size: 1.8, herbivory: 0.9, carnivory: 0.05, scavenging: 0.05 }, rng);
    const generalist = createGenome({ size: 0.7, herbivory: 0.9, carnivory: 0.85, scavenging: 0.8 }, rng);

    const pSmall = computePhenotype(small, 16);
    const pLarge = computePhenotype(large, 16);
    const pGen = computePhenotype(generalist, 16);

    expect(pLarge.basalMetabolism).toBeGreaterThan(pSmall.basalMetabolism * 2.2);
    expect(pSmall.herbEfficiency).toBeGreaterThan(pGen.herbEfficiency * 1.8);
    expect(classifyDiet(small)).toBe('herbivore');
    expect(classifyDiet(generalist)).toBe('omnivore');
  });

  it('applique le compromis amphibie et la fourrure polaire', () => {
    const rng = new SeededRng(202);
    const landPolar = createGenome({ aquatic: 0.1, thermalOptimum: 0.12 }, rng);
    const amphibiousWarm = createGenome({ aquatic: 0.92, thermalOptimum: 0.85 }, rng);

    const pLand = computePhenotype(landPolar, 16);
    const pAqua = computePhenotype(amphibiousWarm, 16);

    expect(pAqua.swimSpeed).toBeGreaterThan(pLand.swimSpeed * 1.8);
    expect(pLand.landSpeed).toBeGreaterThan(pAqua.landSpeed);
    expect(pLand.furLevel).toBeGreaterThan(0.6);
    expect(pAqua.furLevel).toBe(0);
  });

  it('calcule des mutations, croisements, distances génétiques et noms latins uniques', () => {
    const rng = new SeededRng(303);
    const a = createGenome({ herbivory: 0.9, carnivory: 0.02 }, rng);
    const b = createGenome({ herbivory: 0.05, carnivory: 0.92, size: 1.6 }, rng);

    expect(geneticDistance(a, a)).toBe(0);
    expect(geneticDistance(a, b)).toBeGreaterThan(0.4);
    expect(geneticDistance(a, b)).toBeCloseTo(geneticDistance(b, a), 6);

    const mut = mutateGenome(a, rng, 2.0);
    expect(mut.size).toBeGreaterThanOrEqual(0.45);
    expect(mut.size).toBeLessThanOrEqual(2.1);

    const cross = crossoverGenome(a, b, rng);
    expect(cross.hue).toBeGreaterThanOrEqual(0);
    expect(cross.hue).toBeLessThan(360);

    const used = new Set<string>();
    const names = Array.from({ length: 25 }, () => generateLatinName(a, rng, used));
    expect(new Set(names).size).toBe(25);
    expect(names[0]).toMatch(/^[A-Z][a-z]+ [a-z]+/);
  });
});
