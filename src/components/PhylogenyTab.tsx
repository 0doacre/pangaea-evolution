import { Crosshair, GitBranch } from 'lucide-react';
import { useMemo } from 'react';
import type { SpeciesSummary, WorldSnapshot } from '../sim/types';

interface PhylogenyTabProps {
  snapshot: WorldSnapshot;
  highlightedSpeciesId: number | null;
  onSelectSpecies: (speciesId: number | null) => void;
  onFocusSpecies: (speciesId: number) => void;
}

interface TreeNode {
  species: SpeciesSummary;
  children: TreeNode[];
  depth: number;
  y: number;
}

function Cladogram({
  speciesList,
  highlightedSpeciesId,
  onSelectSpecies,
}: {
  speciesList: SpeciesSummary[];
  highlightedSpeciesId: number | null;
  onSelectSpecies: (id: number | null) => void;
}) {
  const layout = useMemo(() => {
    const byId = new Map<number, SpeciesSummary>();
    for (const sp of speciesList) byId.set(sp.id, sp);

    // Garder toutes les espèces vivantes + leurs ancêtres + espèces majeures (max 42)
    const keepIds = new Set<number>();
    const sorted = [...speciesList].sort((a, b) => {
      if ((a.population > 0) !== (b.population > 0)) return a.population > 0 ? -1 : 1;
      return b.totalMembers - a.totalMembers;
    });

    for (const sp of sorted) {
      if (keepIds.size >= 40 && sp.population === 0) continue;
      let cur: SpeciesSummary | undefined = sp;
      while (cur && !keepIds.has(cur.id)) {
        keepIds.add(cur.id);
        cur = cur.parentId ? byId.get(cur.parentId) : undefined;
      }
    }

    const nodeMap = new Map<number, TreeNode>();
    for (const id of keepIds) {
      const sp = byId.get(id);
      if (sp) nodeMap.set(id, { species: sp, children: [], depth: 0, y: 0 });
    }

    const roots: TreeNode[] = [];
    for (const node of nodeMap.values()) {
      const parent = node.species.parentId ? nodeMap.get(node.species.parentId) : undefined;
      if (parent) parent.children.push(node);
      else roots.push(node);
    }

    const sortChildren = (n: TreeNode) => {
      n.children.sort((a, b) => a.species.birthTime - b.species.birthTime);
      for (const ch of n.children) sortChildren(ch);
    };
    roots.sort((a, b) => a.species.id - b.species.id);
    for (const r of roots) sortChildren(r);

    let leafCounter = 0;
    let maxDepth = 0;

    const assignCoords = (node: TreeNode, depth: number): number => {
      node.depth = depth;
      maxDepth = Math.max(maxDepth, depth);
      if (node.children.length === 0) {
        node.y = leafCounter++;
        return node.y;
      }
      let sumY = 0;
      for (const ch of node.children) {
        sumY += assignCoords(ch, depth + 1);
      }
      node.y = sumY / node.children.length;
      return node.y;
    };

    for (const r of roots) assignCoords(r, 0);

    const nodes = Array.from(nodeMap.values());
    const rowStep = 18;
    const height = Math.max(130, leafCounter * rowStep + 24);
    const width = 330;
    const leftPad = 14;
    const rightPad = 128;
    const colStep = maxDepth > 0 ? (width - leftPad - rightPad) / maxDepth : 40;

    const getX = (depth: number) => leftPad + depth * colStep;
    const getY = (yIdx: number) => 14 + yIdx * rowStep;

    const edges: { x1: number; y1: number; x2: number; y2: number; color: string; alive: boolean }[] =
      [];
    for (const node of nodes) {
      for (const ch of node.children) {
        const alive = ch.species.population > 0;
        edges.push({
          x1: getX(node.depth),
          y1: getY(node.y),
          x2: getX(ch.depth),
          y2: getY(ch.y),
          color: alive ? `hsl(${Math.round(ch.species.hue)}, 78%, 58%)` : 'rgba(100,116,139,0.45)',
          alive,
        });
      }
    }

    return { nodes, edges, width, height, getX, getY };
  }, [speciesList]);

  return (
    <div style={{ maxHeight: 230, overflowY: 'auto' }}>
      <svg viewBox={`0 0 ${layout.width} ${layout.height}`} width="100%" height={layout.height}>
        {layout.edges.map((e, i) => (
          <path
            key={i}
            d={`M ${e.x1} ${e.y1} L ${e.x1} ${e.y2} L ${e.x2} ${e.y2}`}
            fill="none"
            stroke={e.color}
            strokeWidth={e.alive ? 1.8 : 1.1}
          />
        ))}

        {layout.nodes.map((node) => {
          const x = layout.getX(node.depth);
          const y = layout.getY(node.y);
          const sp = node.species;
          const alive = sp.population > 0;
          const selected = sp.id === highlightedSpeciesId;
          const color = alive ? `hsl(${Math.round(sp.hue)}, 82%, 60%)` : '#64748b';

          return (
            <g
              key={sp.id}
              style={{ cursor: 'pointer' }}
              onClick={() => onSelectSpecies(selected ? null : sp.id)}
            >
              <title>
                {sp.name} — {alive ? `${sp.population} vivants` : 'éteinte'}
              </title>
              <circle
                cx={x}
                cy={y}
                r={selected ? 5.2 : alive ? 3.8 : 2.8}
                fill={color}
                stroke={selected ? '#facc15' : '#0b1216'}
                strokeWidth={selected ? 2 : 1}
              />
              {node.children.length === 0 ? (
                <text
                  x={x + 7}
                  y={y + 3}
                  fontSize="9.2"
                  fontStyle="italic"
                  fill={selected ? '#fef08a' : alive ? '#e2e8f0' : '#64748b'}
                >
                  {sp.name} {alive ? `(${sp.population})` : '†'}
                </text>
              ) : (
                <text
                  x={x + 6}
                  y={y - 5}
                  fontSize="8.2"
                  fontStyle="italic"
                  fill={selected ? '#fef08a' : alive ? '#94a3b8' : '#64748b'}
                >
                  {sp.name.split(' ')[0]} {alive ? `(${sp.population})` : ''}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function PhylogenyTab({
  snapshot,
  highlightedSpeciesId,
  onSelectSpecies,
  onFocusSpecies,
}: PhylogenyTabProps) {
  const living = snapshot.speciesList.filter((s) => s.population > 0);

  return (
    <>
      <div className="card">
        <div className="card-title">
          <span>Cladogramme évolutif</span>
          <GitBranch size={13} color="#34d399" />
        </div>
        <div style={{ fontSize: 11, color: '#94a3b8' }}>
          Clique sur une lignée pour la surligner dans le terrarium ({snapshot.totalSpecies}{' '}
          espèces historiques).
        </div>
        <Cladogram
          speciesList={snapshot.speciesList}
          highlightedSpeciesId={highlightedSpeciesId}
          onSelectSpecies={onSelectSpecies}
        />
      </div>

      <div className="card">
        <div className="card-title">
          <span>Espèces vivantes ({living.length})</span>
          {highlightedSpeciesId !== null && (
            <button
              type="button"
              className="btn"
              style={{ padding: '2px 7px', fontSize: 11 }}
              onClick={() => onFocusSpecies(highlightedSpeciesId)}
            >
              <Crosshair size={11} />
              <span>Localiser</span>
            </button>
          )}
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            maxHeight: 180,
            overflowY: 'auto',
            paddingRight: 6,
          }}
        >
          {living.map((sp) => {
            const selected = sp.id === highlightedSpeciesId;
            return (
              <button
                key={sp.id}
                type="button"
                className={`species-row ${selected ? 'selected' : ''}`}
                onClick={() => onSelectSpecies(selected ? null : sp.id)}
              >
                <span style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                  <span
                    className="color-dot"
                    style={{ background: `hsl(${Math.round(sp.hue)}, 82%, 58%)` }}
                  />
                  <span
                    style={{
                      fontStyle: 'italic',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {sp.name}
                  </span>
                </span>
                <span className="tabular" style={{ fontSize: 11.5, color: '#94a3b8', flexShrink: 0 }}>
                  {sp.population} ind. • G{sp.maxGeneration}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="card">
        <div className="card-title">Journal écologique</div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 7,
            maxHeight: 175,
            overflowY: 'auto',
            paddingRight: 6,
          }}
        >
          {snapshot.events.slice(0, 20).map((ev) => (
            <div
              key={ev.id}
              className="event-item"
              style={{ borderLeftColor: ev.color ?? 'rgba(148, 163, 184, 0.35)' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, fontSize: 11.5 }}>
                <strong style={{ color: '#f1f5f9', fontWeight: 600 }}>{ev.title}</strong>
                <span className="tabular" style={{ color: '#64748b' }}>
                  {Math.round(ev.time)}s
                </span>
              </div>
              <span style={{ fontSize: 11, color: '#94a3b8' }}>{ev.detail}</span>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
