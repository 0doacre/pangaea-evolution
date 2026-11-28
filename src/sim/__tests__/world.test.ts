import { describe, expect, it } from 'vitest';
import type { PresetId } from '../types';
import { EvolutionWorld, WORLD_HEIGHT, WORLD_WIDTH } from '../world';

const PRESET_IDS: PresetId[] = ['pangaea', 'archipelago', 'arms-race', 'oasis', 'eternal-winter'];

describe('Moteur de simulation terrestre EvolutionWorld', () => {
  it.each(PRESET_IDS)(
    'fait vivre le scénario %s pendant 360 ticks sans NaN ni extinction',
    (preset) => {
      const world = new EvolutionWorld(preset, 1234);
      for (let i = 0; i < 360; i++) {
        world.step();
      }

      expect(world.creatures.length).toBeGreaterThanOrEqual(10);
      expect(world.plants.length).toBeGreaterThan(20);
      for (const c of world.creatures) {
        expect(Number.isFinite(c.x)).toBe(true);
        expect(Number.isFinite(c.y)).toBe(true);
        expect(Number.isFinite(c.energy)).toBe(true);
        expect(c.x).toBeGreaterThanOrEqual(0);
        expect(c.x).toBeLessThanOrEqual(WORLD_WIDTH);
        expect(c.y).toBeGreaterThanOrEqual(0);
        expect(c.y).toBeLessThanOrEqual(WORLD_HEIGHT);
      }
    },
  );

  it('soutient la reproduction, la spéciation et les graphiques historiques sur la durée', () => {
    const world = new EvolutionWorld('pangaea', 777);
    world.config.speciationThreshold = 0.16;
    world.config.mutationScale = 1.6;

    for (let i = 0; i < 1200; i++) {
      world.step();
    }

    expect(world.creatures.length).toBeGreaterThanOrEqual(12);
    expect(world.totalBirths).toBeGreaterThan(0);
    expect(world.speciesMap.size).toBeGreaterThan(4);
    expect(world.history.length).toBeGreaterThan(15);
  });

  it('gère les outils pinceau, les catastrophes et la sérialisation JSON', () => {
    const world = new EvolutionWorld('pangaea', 999);
    world.terrain.terrainDirty = false;

    world.applyTool('mountain', 1200, 750, 80);
    expect(world.terrain.getBiomeAt(1200, 750)).toBe('mountain');
    expect(world.terrain.terrainDirty).toBe(true);

    world.applyTool('water', 1200, 750, 80);
    expect(world.terrain.getBiomeAt(1200, 750)).toBe('water');

    world.applyTool('clear', 1200, 750, 80);
    expect(world.terrain.getBiomeAt(1200, 750)).toBe('meadow');

    const popBefore = world.creatures.length;
    world.triggerCatastrophe('asteroid', 1200, 750);
    expect(world.ashCloud).toBeGreaterThan(0.5);
    expect(world.effects.some((fx) => fx.kind === 'shockwave')).toBe(true);
    expect(world.events[0]?.kind).toBe('catastrophe');

    for (let i = 0; i < 10; i++) world.step();

    const json = world.exportWorldJson();
    const restored = new EvolutionWorld('oasis', 1);
    restored.importWorldJson(json);

    expect(restored.presetId).toBe('pangaea');
    expect(restored.tick).toBe(world.tick);
    expect(restored.creatures.length).toBe(world.creatures.length);
    expect(restored.creatures.length).toBeLessThanOrEqual(popBefore + 20);
    expect(restored.terrain.getBiomeAt(1200, 750)).toBe('meadow');
  });
});
