import { Copy, Crosshair, Dna, Sparkles, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { renderCreaturePortrait } from '../render/creaturePortrait';
import { INPUT_COUNT, INPUT_LABELS, OUTPUT_COUNT, OUTPUT_LABELS } from '../sim/brain';
import { clamp } from '../sim/rng';
import { BIOME_LABELS } from '../sim/terrain';
import type { CreatureSnapshot, DietType, WorldSnapshot } from '../sim/types';

interface InspectorTabProps {
  snapshot: WorldSnapshot;
  following: boolean;
  onToggleFollow: () => void;
  onClone: (id: number) => void;
  onSelectRandom: () => void;
  onClearSelection: () => void;
}

const DIET_LABELS: Record<DietType, string> = {
  herbivore: 'Herbivore',
  carnivore: 'Carnivore',
  omnivore: 'Omnivore',
  scavenger: 'Charognard',
};

const SHORT_INPUTS = [
  'Plante G',
  'Plante C',
  'Plante D',
  'Proie G',
  'Proie C',
  'Proie D',
  'Préd. G',
  'Préd. C',
  'Préd. D',
  'Obstacle',
  'Énergie',
  'Santé',
  'Écart °C',
  'Phérom.',
  'Toxine',
  'Rythme',
];

function BrainVisualizer({ creature }: { creature: CreatureSnapshot }) {
  const { brain, lastInputs, hiddenState, lastOutputs } = creature;
  const w = 330;
  const h = 236;
  const padY = 12;

  const inputX = 60;
  const hiddenX = 166;
  const outputX = 258;

  const inputPos = Array.from({ length: INPUT_COUNT }, (_, i) => ({
    x: inputX,
    y: padY + (i / (INPUT_COUNT - 1)) * (h - padY * 2),
  }));

  const hiddenCount = Math.max(1, brain.hiddenCount);
  const hiddenPos = Array.from({ length: hiddenCount }, (_, i) => ({
    x: hiddenX,
    y:
      hiddenCount === 1
        ? h * 0.5
        : padY + 20 + (i / (hiddenCount - 1)) * (h - padY * 2 - 40),
  }));

  const outputPos = Array.from({ length: OUTPUT_COUNT }, (_, i) => ({
    x: outputX,
    y: padY + 18 + (i / (OUTPUT_COUNT - 1)) * (h - padY * 2 - 36),
  }));

  const nodePos = (idx: number): { x: number; y: number } => {
    if (idx < INPUT_COUNT) return inputPos[idx];
    if (idx < INPUT_COUNT + brain.hiddenCount) return hiddenPos[idx - INPUT_COUNT];
    const oIdx = idx - INPUT_COUNT - brain.hiddenCount;
    return outputPos[clamp(oIdx, 0, OUTPUT_COUNT - 1)];
  };

  const actColor = (val: number): string => {
    const v = clamp(val, -1, 1);
    if (v >= 0.05) return `rgba(52, 211, 153, ${0.3 + v * 0.7})`;
    if (v <= -0.05) return `rgba(251, 113, 133, ${0.3 + Math.abs(v) * 0.7})`;
    return 'rgba(148, 163, 184, 0.32)';
  };

  return (
    <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} aria-label="Réseau neuronal">
      {/* Synapses */}
      {brain.connections.map((c, idx) => {
        const p1 = nodePos(c.from);
        const p2 = nodePos(c.to);
        const strength = clamp(Math.abs(c.weight) / 2.2, 0.15, 1);
        const color =
          c.weight >= 0
            ? `rgba(52, 211, 153, ${0.22 + strength * 0.55})`
            : `rgba(251, 113, 133, ${0.22 + strength * 0.55})`;
        const strokeW = 0.7 + strength * 1.6;

        if (c.from === c.to) {
          return (
            <path
              key={idx}
              d={`M ${p1.x} ${p1.y - 5} C ${p1.x - 16} ${p1.y - 22}, ${p1.x + 16} ${p1.y - 22}, ${p1.x + 5} ${p1.y - 4}`}
              fill="none"
              stroke={color}
              strokeWidth={strokeW}
              strokeDasharray="3 2"
            />
          );
        }

        const midX = (p1.x + p2.x) * 0.5;
        const curveY = c.recurrent ? -18 : 0;
        return (
          <path
            key={idx}
            d={`M ${p1.x} ${p1.y} Q ${midX} ${(p1.y + p2.y) * 0.5 + curveY} ${p2.x} ${p2.y}`}
            fill="none"
            stroke={color}
            strokeWidth={strokeW}
            strokeDasharray={c.recurrent ? '3 2' : undefined}
          />
        );
      })}

      {/* Entrées */}
      {inputPos.map((p, i) => {
        const val = lastInputs[i] ?? 0;
        return (
          <g key={`in-${i}`}>
            <title>{`${INPUT_LABELS[i]} : ${val.toFixed(2)}`}</title>
            <text
              x={p.x - 7}
              y={p.y + 3}
              textAnchor="end"
              fill="#94a3b8"
              fontSize="8.5"
            >
              {SHORT_INPUTS[i]}
            </text>
            <circle
              cx={p.x}
              cy={p.y}
              r={4}
              fill={actColor(val)}
              stroke="rgba(226, 232, 240, 0.4)"
              strokeWidth={0.8}
            />
          </g>
        );
      })}

      {/* Couche cachée */}
      {hiddenPos.map((p, i) => {
        const val = hiddenState[i] ?? 0;
        return (
          <g key={`hid-${i}`}>
            <title>{`Interneurone ${i + 1} : ${val.toFixed(2)}`}</title>
            <circle
              cx={p.x}
              cy={p.y}
              r={6}
              fill={actColor(val)}
              stroke="#e2e8f0"
              strokeWidth={1}
            />
          </g>
        );
      })}

      {/* Sorties */}
      {outputPos.map((p, i) => {
        const val = lastOutputs[i] ?? 0;
        return (
          <g key={`out-${i}`}>
            <title>{`${OUTPUT_LABELS[i]} : ${val.toFixed(2)}`}</title>
            <circle
              cx={p.x}
              cy={p.y}
              r={5.2}
              fill={actColor(val)}
              stroke="#f8fafc"
              strokeWidth={1}
            />
            <text
              x={p.x + 8}
              y={p.y + 3}
              textAnchor="start"
              fill="#e2e8f0"
              fontSize="9.5"
              fontWeight="500"
            >
              {OUTPUT_LABELS[i]}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function InspectorTab({
  snapshot,
  following,
  onToggleFollow,
  onClone,
  onSelectRandom,
  onClearSelection,
}: InspectorTabProps) {
  const portraitRef = useRef<HTMLCanvasElement | null>(null);
  const creature = snapshot.selectedCreature;

  useEffect(() => {
    if (!creature || !portraitRef.current) return;
    let frameId = 0;
    const canvas = portraitRef.current;

    const loop = (now: number) => {
      renderCreaturePortrait(canvas, creature, now * 0.001);
      frameId = requestAnimationFrame(loop);
    };
    frameId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frameId);
  }, [creature]);

  if (!creature) {
    const total = Math.max(1, snapshot.population);
    const diets: { key: DietType; label: string; color: string }[] = [
      { key: 'herbivore', label: 'Herbivores', color: '#34d399' },
      { key: 'carnivore', label: 'Carnivores', color: '#fb7185' },
      { key: 'omnivore', label: 'Omnivores', color: '#a78bfa' },
      { key: 'scavenger', label: 'Charognards', color: '#fbbf24' },
    ];

    return (
      <>
        <div className="card">
          <div className="card-title">
            <span>Observation microscopique</span>
            <Dna size={14} color="#34d399" />
          </div>
          <p style={{ margin: 0, color: '#94a3b8', lineHeight: 1.45 }}>
            Clique sur un organisme dans le terrarium pour inspecter sa morphologie, ses gènes et
            son cerveau neuronal en temps réel.
          </p>
          <button type="button" className="btn active" onClick={onSelectRandom}>
            <Sparkles size={14} />
            <span>Sélectionner un spécimen aléatoire</span>
          </button>
        </div>

        <div className="card">
          <div className="card-title">Répartition trophique</div>
          {diets.map((d) => {
            const count = snapshot.dietCounts[d.key];
            const pct = (count / total) * 100;
            return (
              <div className="meter-row" key={d.key}>
                <div className="meter-header tabular">
                  <span>{d.label}</span>
                  <span>
                    {count} ({Math.round(pct)}%)
                  </span>
                </div>
                <div className="meter-track">
                  <div
                    className="meter-fill"
                    style={{ width: `${pct}%`, background: d.color }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </>
    );
  }

  const g = creature.genome;
  const p = creature.phenotype;
  const energyPct = clamp((creature.energy / p.maxEnergy) * 100, 0, 100);
  const healthPct = clamp((creature.health / p.maxHealth) * 100, 0, 100);
  const agePct = clamp((creature.age / p.maxAge) * 100, 0, 100);

  const traits: { label: string; value: number; display: string; color: string }[] = [
    { label: 'Taille', value: (g.size - 0.45) / 1.65, display: `${g.size.toFixed(2)}×`, color: '#38bdf8' },
    { label: 'Musculature', value: (g.speedMuscle - 0.25) / 1.25, display: `${Math.round(p.landSpeed)} px/s`, color: '#34d399' },
    { label: 'Carapace', value: g.armor, display: `${Math.round(g.armor * 100)}%`, color: '#94a3b8' },
    { label: 'Herbivorie', value: g.herbivory, display: `${Math.round(p.herbEfficiency * 100)}% eff.`, color: '#4ade80' },
    { label: 'Carnivorie', value: g.carnivory, display: `${Math.round(p.carnEfficiency * 100)}% eff.`, color: '#fb7185' },
    { label: 'Charognage', value: g.scavenging, display: `${Math.round(p.scavEfficiency * 100)}% eff.`, color: '#fbbf24' },
    { label: 'Amphibie', value: g.aquatic, display: `${Math.round(g.aquatic * 100)}%`, color: '#22d3ee' },
    { label: 'Optimum therm.', value: g.thermalOptimum, display: `${Math.round(g.thermalOptimum * 40 - 5)} °C`, color: '#fb923c' },
    { label: 'Vision', value: (g.visionRange - 65) / 215, display: `${Math.round(g.visionRange)} px`, color: '#818cf8' },
    { label: 'Glandes venin', value: g.toxinGland, display: `${Math.round(g.toxinGland * 100)}%`, color: '#c084fc' },
    { label: 'Taux mutation', value: g.mutationRate / 0.28, display: `${Math.round(g.mutationRate * 100)}%`, color: '#f472b6' },
  ];

  return (
    <>
      <div className="card">
        <div className="inspector-head">
          <canvas ref={portraitRef} width={164} height={164} className="portrait-canvas" />
          <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', gap: 6 }}>
              <span className="species-italic" title={creature.speciesName}>
                {creature.speciesName}
              </span>
              <button
                type="button"
                className="btn btn-icon"
                style={{ width: 24, height: 24, padding: 3 }}
                title="Fermer la sélection"
                onClick={onClearSelection}
              >
                <X size={13} />
              </button>
            </div>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              <span className={`badge ${p.diet}`}>{DIET_LABELS[p.diet]}</span>
              <span className="badge">
                {creature.age < p.maturityAge ? 'Juvénile' : 'Adulte'} •{' '}
                {g.sexualPreference > 0.55 ? 'Sexué' : 'Asexué'}
              </span>
            </div>
            <div style={{ fontSize: 11.5, color: '#94a3b8' }}>
              Biome : {BIOME_LABELS[creature.biome]} ({Math.round(creature.localTemp * 40 - 5)} °C)
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 2 }}>
              <button
                type="button"
                className={`btn ${following ? 'active-sky' : ''}`}
                onClick={onToggleFollow}
              >
                <Crosshair size={13} />
                <span>{following ? 'Suivi actif' : 'Suivre'}</span>
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => onClone(creature.id)}
              >
                <Copy size={13} />
                <span>Cloner</span>
              </button>
            </div>
          </div>
        </div>

        <div className="meter-row">
          <div className="meter-header tabular">
            <span>Énergie</span>
            <span>
              {Math.round(creature.energy)} / {Math.round(p.maxEnergy)}
            </span>
          </div>
          <div className="meter-track">
            <div className="meter-fill" style={{ width: `${energyPct}%`, background: '#34d399' }} />
          </div>
        </div>

        <div className="meter-row">
          <div className="meter-header tabular">
            <span>Santé</span>
            <span>
              {Math.round(creature.health)} / {Math.round(p.maxHealth)}
            </span>
          </div>
          <div className="meter-track">
            <div className="meter-fill" style={{ width: `${healthPct}%`, background: '#fb7185' }} />
          </div>
        </div>

        <div className="meter-row">
          <div className="meter-header tabular">
            <span>Âge</span>
            <span>
              {Math.round(creature.age)} / {Math.round(p.maxAge)} s
            </span>
          </div>
          <div className="meter-track">
            <div className="meter-fill" style={{ width: `${agePct}%`, background: '#38bdf8' }} />
          </div>
        </div>

        <div className="stat-grid tabular">
          <div className="stat-box">
            <div className="stat-box-label">Génération</div>
            <div className="stat-box-val">{creature.generation}</div>
          </div>
          <div className="stat-box">
            <div className="stat-box-label">Descendance</div>
            <div className="stat-box-val">{creature.childrenCount}</div>
          </div>
          <div className="stat-box">
            <div className="stat-box-label">Proies / Repas</div>
            <div className="stat-box-val">
              {creature.kills} / {Math.round(creature.foodEaten)}
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-title">
          <span style={{ whiteSpace: 'nowrap' }}>Cerveau neuronal</span>
          <span
            className="tabular"
            style={{ color: '#cbd5e1', fontWeight: 500, fontSize: 11, whiteSpace: 'nowrap' }}
          >
            {creature.brain.hiddenCount} cachés • {creature.brain.connections.length} syn.
          </span>
        </div>
        <BrainVisualizer creature={creature} />
      </div>

      <div className="card">
        <div className="card-title">Génome & traits morphologiques</div>
        {traits.map((t) => (
          <div className="meter-row" key={t.label}>
            <div className="meter-header tabular">
              <span>{t.label}</span>
              <span style={{ color: '#e2e8f0' }}>{t.display}</span>
            </div>
            <div className="meter-track">
              <div
                className="meter-fill"
                style={{ width: `${clamp(t.value * 100, 0, 100)}%`, background: t.color }}
              />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
