import type { HistoryPoint, WorldSnapshot } from '../sim/types';

interface SeriesDef {
  label: string;
  color: string;
  dashed?: boolean;
  decimals?: number;
  accessor: (pt: HistoryPoint) => number;
}

function MultiLineChart({
  title,
  history,
  series,
  unit = '',
  fixedMax,
  integerAxis = true,
}: {
  title: string;
  history: HistoryPoint[];
  series: SeriesDef[];
  unit?: string;
  fixedMax?: number;
  integerAxis?: boolean;
}) {
  const w = 330;
  const h = 132;
  const padL = 32;
  const padR = 8;
  const padT = 8;
  const padB = 18;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  let maxVal = fixedMax ?? 4;
  if (fixedMax === undefined) {
    for (const pt of history) {
      for (const s of series) {
        const v = s.accessor(pt);
        if (v > maxVal) maxVal = v;
      }
    }
    maxVal = Math.ceil(maxVal * 1.12);
    if (integerAxis && maxVal % 2 !== 0) maxVal += 1;
  }

  const minTime = history[0]?.time ?? 0;
  const maxTime = Math.max(minTime + 2, history[history.length - 1]?.time ?? 10);

  const toX = (t: number) => padL + ((t - minTime) / (maxTime - minTime)) * plotW;
  const toY = (v: number) => padT + plotH - Math.min(1, Math.max(0, v / maxVal)) * plotH;

  return (
    <div className="card">
      <div className="card-title">{title}</div>
      {history.length < 2 ? (
        <div style={{ color: '#64748b', fontSize: 12, padding: '12px 0' }}>
          Collecte des données écologiques en cours...
        </div>
      ) : (
        <>
          <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h}>
            {[0, 0.5, 1].map((frac) => {
              const y = padT + plotH * (1 - frac);
              const val = integerAxis
                ? Math.round(maxVal * frac)
                : Math.round(maxVal * frac * 10) / 10;
              return (
                <g key={frac}>
                  <line
                    x1={padL}
                    y1={y}
                    x2={w - padR}
                    y2={y}
                    stroke="rgba(148, 163, 184, 0.14)"
                    strokeDasharray="2 3"
                  />
                  <text x={padL - 5} y={y + 3} textAnchor="end" fill="#64748b" fontSize="9">
                    {val}
                    {unit}
                  </text>
                </g>
              );
            })}

            {series.map((s) => {
              const pts = history
                .map((pt) => `${toX(pt.time).toFixed(1)},${toY(s.accessor(pt)).toFixed(1)}`)
                .join(' ');
              return (
                <polyline
                  key={s.label}
                  fill="none"
                  stroke={s.color}
                  strokeWidth={s.dashed ? 1.4 : 1.9}
                  strokeDasharray={s.dashed ? '4 3' : undefined}
                  points={pts}
                />
              );
            })}

            <text x={padL} y={h - 4} fill="#64748b" fontSize="9">
              {Math.round(minTime)}s
            </text>
            <text x={w - padR} y={h - 4} textAnchor="end" fill="#64748b" fontSize="9">
              {Math.round(maxTime)}s
            </text>
          </svg>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 12px', fontSize: 11 }}>
            {series.map((s) => {
              const latest = history[history.length - 1];
              const val = latest ? s.accessor(latest) : 0;
              const dec = s.decimals ?? 0;
              const formatted =
                fixedMax === 1 ? `${Math.round(val * 100)}%` : val.toFixed(dec);
              return (
                <span
                  key={s.label}
                  className="tabular"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5, color: '#cbd5e1' }}
                >
                  <span className="color-dot" style={{ background: s.color }} />
                  {s.label} ({formatted})
                </span>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export function EcologyTab({ snapshot }: { snapshot: WorldSnapshot }) {
  return (
    <>
      <MultiLineChart
        title="Dynamique des populations"
        history={snapshot.history}
        series={[
          { label: 'Total', color: '#f8fafc', dashed: true, accessor: (p) => p.total },
          { label: 'Herbivores', color: '#34d399', accessor: (p) => p.herbivore },
          { label: 'Carnivores', color: '#fb7185', accessor: (p) => p.carnivore },
          { label: 'Omnivores', color: '#a78bfa', accessor: (p) => p.omnivore },
          { label: 'Charognards', color: '#fbbf24', accessor: (p) => p.scavenger },
        ]}
      />

      <MultiLineChart
        title="Dérive évolutive moyenne des traits"
        history={snapshot.history}
        fixedMax={1}
        integerAxis={false}
        series={[
          { label: 'Taille', color: '#38bdf8', accessor: (p) => (p.avgSize - 0.45) / 1.65 },
          { label: 'Vitesse', color: '#4ade80', accessor: (p) => (p.avgSpeed - 0.25) / 1.25 },
          { label: 'Armure', color: '#cbd5e1', accessor: (p) => p.avgArmor },
          { label: 'Amphibie', color: '#22d3ee', accessor: (p) => p.avgAquatic },
          { label: 'Temp. opt.', color: '#fb923c', accessor: (p) => p.avgThermal },
          { label: 'Carnivorie', color: '#fb7185', accessor: (p) => p.avgCarnivory },
        ]}
      />

      <MultiLineChart
        title="Espèces vivantes & complexité neuronale"
        history={snapshot.history}
        series={[
          { label: 'Espèces vivantes', color: '#fbbf24', decimals: 0, accessor: (p) => p.speciesAlive },
          { label: 'Synapses moy.', color: '#c084fc', decimals: 1, accessor: (p) => p.avgBrainEdges },
        ]}
      />
    </>
  );
}
