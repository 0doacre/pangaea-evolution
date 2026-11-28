import { clamp, SeededRng } from './rng';
import type { Brain, BrainConnection, DietType } from './types';

export const INPUT_LABELS = [
  'Vue G (Plante)',
  'Vue C (Plante)',
  'Vue D (Plante)',
  'Vue G (Proie)',
  'Vue C (Proie)',
  'Vue D (Proie)',
  'Vue G (Prédateur)',
  'Vue C (Prédateur)',
  'Vue D (Prédateur)',
  'Obstacle / Eau',
  'Énergie',
  'Santé',
  'Écart Thermique',
  'Phéromone Δ',
  'Toxicité',
  'Rythme interne',
] as const;

export const OUTPUT_LABELS = [
  'Avancer',
  'Tourner',
  'Mordre',
  'Signal',
  'Reproduire',
  'Sprint',
] as const;

export const INPUT_COUNT = INPUT_LABELS.length; // 16
export const OUTPUT_COUNT = OUTPUT_LABELS.length; // 6
export const MIN_HIDDEN = 2;
export const MAX_HIDDEN = 8;
export const MAX_CONNECTIONS = 48;

export function createInstinctBrain(diet: DietType, rng: SeededRng): Brain {
  const hiddenCount = 4;
  const h0 = INPUT_COUNT; // Avance / Exploration
  const h1 = INPUT_COUNT + 1; // Attraction nourriture
  const h2 = INPUT_COUNT + 2; // Évitement danger / obstacle
  const h3 = INPUT_COUNT + 3; // État reproduction / morsure

  const outForward = INPUT_COUNT + hiddenCount;
  const outTurn = outForward + 1;
  const outBite = outForward + 2;
  const outSignal = outForward + 3;
  const outRepro = outForward + 4;
  const outSprint = outForward + 5;

  const connections: BrainConnection[] = [];
  const pushConn = (from: number, to: number, weight: number, recurrent = false) => {
    connections.push({
      from,
      to,
      weight: clamp(weight + rng.gaussian() * 0.14, -2.5, 2.5),
      recurrent,
    });
  };

  // Rythme et énergie pilotent la marche exploratoire
  pushConn(15, h0, 0.75);
  pushConn(10, h0, 0.65);
  pushConn(h0, outForward, 1.35);

  // Évitement d'obstacles et d'eau profonde
  pushConn(9, h2, 1.7);
  pushConn(9, outTurn, 1.5);
  pushConn(h2, outForward, -0.75);

  // Attraction alimentaire selon régime
  if (diet === 'herbivore' || diet === 'omnivore') {
    pushConn(0, h1, -1.35); // plante à gauche -> tourner à gauche
    pushConn(2, h1, 1.35); // plante à droite -> tourner à droite
    pushConn(1, h0, 0.9); // plante devant -> avancer
    pushConn(1, outBite, 1.5); // plante devant -> brouter
  }
  if (diet === 'carnivore' || diet === 'omnivore' || diet === 'scavenger') {
    const gain = diet === 'omnivore' ? 0.95 : 1.5;
    pushConn(3, h1, -gain); // proie/carcasse à gauche
    pushConn(5, h1, gain); // proie/carcasse à droite
    pushConn(4, outForward, 0.85);
    pushConn(4, outBite, 1.75); // mordre devant
    if (diet === 'carnivore') {
      pushConn(4, outSprint, 1.0); // poursuite
    }
  }

  // Fuite face aux prédateurs
  pushConn(6, outTurn, 1.4); // prédateur gauche -> tourner droite
  pushConn(8, outTurn, -1.4); // prédateur droite -> tourner gauche
  pushConn(7, outSprint, 1.25); // prédateur devant -> sprint

  // Liaison couche cachée -> virage et phéromones
  pushConn(h1, outTurn, 1.45);
  pushConn(13, outTurn, 0.8);
  pushConn(11, outSignal, 0.7);

  // Reproduction quand énergie haute
  pushConn(10, h3, 1.5);
  pushConn(h3, outRepro, 1.4);

  // Boucle récurrente de mémoire directionnelle
  pushConn(h1, h1, 0.35, true);
  pushConn(h0, h0, 0.25, true);

  return { hiddenCount, connections };
}

export function stepBrain(
  brain: Brain,
  inputs: readonly number[],
  hiddenState: number[],
): number[] {
  const hiddenCount = brain.hiddenCount;
  if (hiddenState.length !== hiddenCount) {
    hiddenState.length = hiddenCount;
    for (let i = 0; i < hiddenCount; i++) {
      if (!Number.isFinite(hiddenState[i])) hiddenState[i] = 0;
    }
  }

  const hiddenAccum = new Array<number>(hiddenCount).fill(0);
  const outputAccum = new Array<number>(OUTPUT_COUNT).fill(0);
  const outputStart = INPUT_COUNT + hiddenCount;

  // Passe 1 : contributions non récurrentes vers cachés + contributions récurrentes depuis t-1
  for (let i = 0; i < brain.connections.length; i++) {
    const c = brain.connections[i];
    if (c.to < INPUT_COUNT || c.to >= outputStart) continue;
    const hIdx = c.to - INPUT_COUNT;
    let src = 0;
    if (c.from < INPUT_COUNT) {
      src = inputs[c.from] ?? 0;
    } else if (c.from < outputStart) {
      src = hiddenState[c.from - INPUT_COUNT] ?? 0;
    }
    if (!Number.isFinite(src)) src = 0;
    hiddenAccum[hIdx] += src * c.weight;
  }

  const nextHidden = new Array<number>(hiddenCount);
  for (let i = 0; i < hiddenCount; i++) {
    const v = Math.tanh(hiddenAccum[i]);
    nextHidden[i] = Number.isFinite(v) ? v : 0;
  }

  // Passe 2 : sorties depuis entrées et nouvelle couche cachée (ou précédente si récurrent)
  for (let i = 0; i < brain.connections.length; i++) {
    const c = brain.connections[i];
    if (c.to < outputStart || c.to >= outputStart + OUTPUT_COUNT) continue;
    const oIdx = c.to - outputStart;
    let src = 0;
    if (c.from < INPUT_COUNT) {
      src = inputs[c.from] ?? 0;
    } else if (c.from < outputStart) {
      const hFrom = c.from - INPUT_COUNT;
      src = c.recurrent ? (hiddenState[hFrom] ?? 0) : (nextHidden[hFrom] ?? 0);
    }
    if (!Number.isFinite(src)) src = 0;
    outputAccum[oIdx] += src * c.weight;
  }

  for (let i = 0; i < hiddenCount; i++) {
    hiddenState[i] = nextHidden[i];
  }

  const outputs = new Array<number>(OUTPUT_COUNT);
  for (let i = 0; i < OUTPUT_COUNT; i++) {
    const v = Math.tanh(outputAccum[i]);
    outputs[i] = Number.isFinite(v) ? v : 0;
  }
  return outputs;
}

export function cloneBrain(brain: Brain): Brain {
  return {
    hiddenCount: brain.hiddenCount,
    connections: brain.connections.map((c) => ({ ...c })),
  };
}

export function mutateBrain(brain: Brain, rng: SeededRng, rate: number): Brain {
  const next = cloneBrain(brain);
  const effectiveRate = clamp(rate, 0.02, 0.75);

  // Perturbation des poids
  for (let i = 0; i < next.connections.length; i++) {
    if (rng.chance(effectiveRate * 1.15)) {
      if (rng.chance(0.08)) {
        next.connections[i].weight = rng.range(-2.2, 2.2);
      } else {
        next.connections[i].weight = clamp(
          next.connections[i].weight + rng.gaussian() * 0.35,
          -2.8,
          2.8,
        );
      }
    }
  }

  // Ajout ou retrait rare de neurone caché
  if (rng.chance(effectiveRate * 0.14) && next.hiddenCount < MAX_HIDDEN) {
    const oldOutStart = INPUT_COUNT + next.hiddenCount;
    next.hiddenCount += 1;
    const newHiddenIdx = INPUT_COUNT + next.hiddenCount - 1;
    // Décaler les indices de sortie
    for (const c of next.connections) {
      if (c.to >= oldOutStart) c.to += 1;
    }
    // Relier le nouveau neurone
    next.connections.push({
      from: rng.int(0, INPUT_COUNT - 1),
      to: newHiddenIdx,
      weight: rng.range(-1.4, 1.4),
      recurrent: false,
    });
    next.connections.push({
      from: newHiddenIdx,
      to: oldOutStart + 1 + rng.int(0, OUTPUT_COUNT - 1),
      weight: rng.range(-1.4, 1.4),
      recurrent: false,
    });
  } else if (rng.chance(effectiveRate * 0.08) && next.hiddenCount > MIN_HIDDEN) {
    const removedIdx = INPUT_COUNT + next.hiddenCount - 1;
    const oldOutStart = INPUT_COUNT + next.hiddenCount;
    next.connections = next.connections.filter(
      (c) => c.from !== removedIdx && c.to !== removedIdx,
    );
    for (const c of next.connections) {
      if (c.to >= oldOutStart) c.to -= 1;
    }
    next.hiddenCount -= 1;
  }

  // Ajout d'une synapse
  const outStart = INPUT_COUNT + next.hiddenCount;
  if (rng.chance(effectiveRate * 0.45) && next.connections.length < MAX_CONNECTIONS) {
    const from = rng.int(0, outStart - 1);
    const to = rng.int(INPUT_COUNT, outStart + OUTPUT_COUNT - 1);
    const recurrent = from >= INPUT_COUNT && (to < outStart || rng.chance(0.25));
    const exists = next.connections.some(
      (c) => c.from === from && c.to === to && c.recurrent === recurrent,
    );
    if (!exists) {
      next.connections.push({
        from,
        to,
        weight: rng.range(-1.5, 1.5),
        recurrent,
      });
    }
  }

  // Suppression d'une synapse redondante
  if (rng.chance(effectiveRate * 0.25) && next.connections.length > 8) {
    const dropIdx = rng.int(0, next.connections.length - 1);
    next.connections.splice(dropIdx, 1);
  }

  return next;
}

export function crossoverBrain(a: Brain, b: Brain, rng: SeededRng): Brain {
  const base = rng.chance(0.5) ? cloneBrain(a) : cloneBrain(b);
  const other = base.hiddenCount === a.hiddenCount && base.connections.length === a.connections.length ? b : a;

  const otherMap = new Map<string, number>();
  for (const c of other.connections) {
    otherMap.set(`${c.from}:${c.to}:${c.recurrent ? 1 : 0}`, c.weight);
  }

  for (const c of base.connections) {
    const key = `${c.from}:${c.to}:${c.recurrent ? 1 : 0}`;
    const otherW = otherMap.get(key);
    if (otherW !== undefined && rng.chance(0.5)) {
      c.weight = rng.chance(0.5) ? otherW : (c.weight + otherW) * 0.5;
    }
  }

  return base;
}
