import { describe, expect, it } from 'vitest';
import {
  createInstinctBrain,
  crossoverBrain,
  INPUT_COUNT,
  MAX_CONNECTIONS,
  MAX_HIDDEN,
  MIN_HIDDEN,
  mutateBrain,
  OUTPUT_COUNT,
  stepBrain,
} from '../brain';
import { SeededRng } from '../rng';

describe('Cerveau neuronal évolutif', () => {
  it('produit des sorties bornées et résiste aux entrées non finies', () => {
    const rng = new SeededRng(404);
    const brain = createInstinctBrain('carnivore', rng);
    const hidden = new Array<number>(brain.hiddenCount).fill(0);

    const out = stepBrain(
      brain,
      [0, 0, 0, 0.2, 0.9, 0, 0, 0, 0, 0, 0.4, 0.8, 0, 0, 0, 0.5],
      hidden,
    );

    expect(out).toHaveLength(OUTPUT_COUNT);
    for (const v of out) {
      expect(Number.isFinite(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(-1);
      expect(v).toBeLessThanOrEqual(1);
    }
    expect(out[2]).toBeGreaterThan(0); // proie au centre -> mordre

    const badInputs = new Array<number>(INPUT_COUNT).fill(Number.NaN);
    badInputs[0] = Number.POSITIVE_INFINITY;
    const safeOut = stepBrain(brain, badInputs, hidden);
    for (const v of safeOut) {
      expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('conserve une topologie valide après mutations et croisements', () => {
    const rng = new SeededRng(505);
    let brain = createInstinctBrain('omnivore', rng);

    for (let i = 0; i < 30; i++) {
      brain = mutateBrain(brain, rng, 0.5);
      expect(brain.hiddenCount).toBeGreaterThanOrEqual(MIN_HIDDEN);
      expect(brain.hiddenCount).toBeLessThanOrEqual(MAX_HIDDEN);
      expect(brain.connections.length).toBeLessThanOrEqual(MAX_CONNECTIONS);

      const maxFrom = INPUT_COUNT + brain.hiddenCount - 1;
      const maxTo = INPUT_COUNT + brain.hiddenCount + OUTPUT_COUNT - 1;
      for (const c of brain.connections) {
        expect(c.from).toBeGreaterThanOrEqual(0);
        expect(c.from).toBeLessThanOrEqual(maxFrom);
        expect(c.to).toBeGreaterThanOrEqual(INPUT_COUNT);
        expect(c.to).toBeLessThanOrEqual(maxTo);
        expect(Number.isFinite(c.weight)).toBe(true);
      }
    }

    const other = createInstinctBrain('herbivore', rng);
    const child = crossoverBrain(brain, other, rng);
    const hidden = new Array<number>(child.hiddenCount).fill(0);
    const out = stepBrain(child, new Array(INPUT_COUNT).fill(0.1), hidden);
    expect(out).toHaveLength(OUTPUT_COUNT);
  });
});
