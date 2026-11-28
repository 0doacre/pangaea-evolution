import {
  Dna,
  Droplets,
  Eraser,
  Eye,
  Flame,
  Flower2,
  MousePointer2,
  Mountain,
  Radiation,
  Skull,
  Snowflake,
  Sprout,
} from 'lucide-react';
import type { CatastropheType, OverlayMode, ToolMode } from '../sim/types';

interface ToolDockProps {
  activeTool: ToolMode;
  overlayMode: OverlayMode;
  showVision: boolean;
  onSelectTool: (tool: ToolMode) => void;
  onSelectOverlay: (mode: OverlayMode) => void;
  onToggleVision: () => void;
  onCatastrophe: (type: CatastropheType) => void;
}

const TOOLS: { id: ToolMode; label: string; icon: typeof MousePointer2; title: string }[] = [
  { id: 'inspect', label: 'Inspecter', icon: MousePointer2, title: 'Sélectionner / déplacer (Échap)' },
  { id: 'feed', label: 'Semer', icon: Sprout, title: 'Faire pousser la flore et fertiliser' },
  { id: 'mutagen', label: 'Mutagène', icon: Dna, title: 'Induire des mutations dans la zone' },
  { id: 'toxin', label: 'Toxine', icon: Skull, title: 'Répandre une nappe toxique' },
  { id: 'mountain', label: 'Montagne', icon: Mountain, title: 'Ériger des reliefs infranchissables' },
  { id: 'water', label: 'Eau', icon: Droplets, title: 'Creuser des lacs et rivières' },
  { id: 'clear', label: 'Prairie', icon: Eraser, title: 'Aplanir et nettoyer en prairie' },
];

const OVERLAYS: { id: OverlayMode; label: string }[] = [
  { id: 'natural', label: 'Naturel' },
  { id: 'thermal', label: 'Thermique' },
  { id: 'fertility', label: 'Fertilité' },
  { id: 'pheromones', label: 'Phéromones' },
  { id: 'diet', label: 'Régimes' },
  { id: 'species', label: 'Espèces' },
];

export function ToolDock({
  activeTool,
  overlayMode,
  showVision,
  onSelectTool,
  onSelectOverlay,
  onToggleVision,
  onCatastrophe,
}: ToolDockProps) {
  return (
    <div className="glass-panel tooldock">
      <div className="dock-section" role="group" aria-label="Pinceaux">
        {TOOLS.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              className={`btn ${activeTool === t.id ? 'active' : ''}`}
              title={t.title}
              onClick={() => onSelectTool(t.id)}
            >
              <Icon size={13} />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      <div className="dock-divider" />

      <div className="dock-section" role="group" aria-label="Calques d'observation">
        <select
          className="select-input"
          aria-label="Calque visuel"
          value={overlayMode}
          onChange={(e) => onSelectOverlay(e.target.value as OverlayMode)}
        >
          {OVERLAYS.map((o) => (
            <option key={o.id} value={o.id}>
              Calque : {o.label}
            </option>
          ))}
        </select>

        <button
          type="button"
          className={`btn ${showVision ? 'active-sky' : ''}`}
          title="Afficher les cônes de vision (V)"
          onClick={onToggleVision}
        >
          <Eye size={13} />
          <span>Vision</span>
        </button>
      </div>

      <div className="dock-divider" />

      <div className="dock-section" role="group" aria-label="Catastrophes">
        <button
          type="button"
          className="btn danger"
          title="Impact d'astéroïde et hiver d'impact"
          onClick={() => onCatastrophe('asteroid')}
        >
          <Flame size={13} color="#fb923c" />
          <span>Astéroïde</span>
        </button>
        <button
          type="button"
          className="btn"
          title="Refroidissement glaciaire global"
          onClick={() => onCatastrophe('ice-age')}
        >
          <Snowflake size={13} color="#38bdf8" />
          <span>Glaciation</span>
        </button>
        <button
          type="button"
          className="btn"
          title="Impulsion radioactive mutagène"
          onClick={() => onCatastrophe('radiation')}
        >
          <Radiation size={13} color="#c084fc" />
          <span>Radiation</span>
        </button>
        <button
          type="button"
          className="btn"
          title="Explosion végétale printanière"
          onClick={() => onCatastrophe('bloom')}
        >
          <Flower2 size={13} color="#4ade80" />
          <span>Floraison</span>
        </button>
      </div>
    </div>
  );
}
