import {
  CloudSun,
  Download,
  Eye,
  EyeOff,
  Flower2,
  Leaf,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  RotateCcw,
  Snowflake,
  Sun,
  Upload,
} from 'lucide-react';
import { PRESETS } from '../sim/presets';
import type { PresetId, SeasonType, WorldSnapshot } from '../sim/types';

interface TopBarProps {
  snapshot: WorldSnapshot;
  speed: number;
  paused: boolean;
  panelOpen: boolean;
  onChangePreset: (preset: PresetId) => void;
  onReset: () => void;
  onTogglePause: () => void;
  onSetSpeed: (speed: number) => void;
  onExportJson: () => void;
  onImportJson: () => void;
  onToggleZen: () => void;
  onTogglePanel: () => void;
}

const SEASON_LABELS: Record<SeasonType, string> = {
  spring: 'Printemps',
  summer: 'Été',
  autumn: 'Automne',
  winter: 'Hiver',
};

function SeasonIcon({ season }: { season: SeasonType }) {
  if (season === 'spring') return <Flower2 size={14} color="#4ade80" />;
  if (season === 'summer') return <Sun size={14} color="#fbbf24" />;
  if (season === 'autumn') return <Leaf size={14} color="#fb923c" />;
  return <Snowflake size={14} color="#7dd3fc" />;
}

export function TopBar({
  snapshot,
  speed,
  paused,
  panelOpen,
  onChangePreset,
  onReset,
  onTogglePause,
  onSetSpeed,
  onExportJson,
  onImportJson,
  onToggleZen,
  onTogglePanel,
}: TopBarProps) {
  const isNight = snapshot.dayLight < 0.56;

  return (
    <header className="glass-panel topbar">
      <div className="topbar-group">
        <div className="brand">
          <div className="brand-mark">P</div>
          <span className="brand-title">PANGÆA</span>
        </div>

        <select
          className="select-input"
          aria-label="Scénario du monde"
          value={snapshot.presetId}
          onChange={(e) => onChangePreset(e.target.value as PresetId)}
        >
          {PRESETS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <button
          type="button"
          className="btn btn-icon"
          title="Réinitialiser le scénario"
          onClick={onReset}
        >
          <RotateCcw size={14} />
        </button>

        <div className="segmented" role="group" aria-label="Vitesse de simulation">
          <button
            type="button"
            className={`btn ${paused ? 'active-sky' : ''}`}
            title="Lecture / Pause (Espace)"
            onClick={onTogglePause}
          >
            {paused ? <Play size={14} /> : <Pause size={14} />}
          </button>
          {[1, 2, 5, 10].map((s) => (
            <button
              key={s}
              type="button"
              className={`btn tabular ${!paused && speed === s ? 'active' : ''}`}
              onClick={() => onSetSpeed(s)}
            >
              {s}×
            </button>
          ))}
        </div>
      </div>

      <div className="kpi-strip tabular">
        <div className="kpi-item">
          <span className="kpi-label">Faune</span>
          <span className="kpi-value">{snapshot.population}</span>
        </div>
        <div className="kpi-item">
          <span className="kpi-label">Flore</span>
          <span className="kpi-value">{snapshot.plantCount}</span>
        </div>
        <div className="kpi-item">
          <span className="kpi-label">Espèces</span>
          <span className="kpi-value">{snapshot.speciesAlive}</span>
        </div>
        <div className="kpi-item">
          <span className="kpi-label">Gén. max</span>
          <span className="kpi-value">{snapshot.maxGeneration}</span>
        </div>
        <div className="kpi-item">
          <span className="kpi-label">Temps</span>
          <span className="kpi-value">{Math.floor(snapshot.simTime)} s</span>
        </div>
        <div
          className="badge"
          title={`Saison : ${SEASON_LABELS[snapshot.season]} • Luminosité ${Math.round(snapshot.dayLight * 100)}%`}
        >
          <SeasonIcon season={snapshot.season} />
          <span>{SEASON_LABELS[snapshot.season]}</span>
          {isNight ? <Moon size={12} color="#93c5fd" /> : <CloudSun size={12} color="#fde047" />}
        </div>
      </div>

      <div className="topbar-group">
        <button
          type="button"
          className="btn btn-icon"
          title="Exporter le monde (JSON)"
          onClick={onExportJson}
        >
          <Download size={14} />
        </button>
        <button
          type="button"
          className="btn btn-icon"
          title="Importer une sauvegarde (JSON)"
          onClick={onImportJson}
        >
          <Upload size={14} />
        </button>
        <button
          type="button"
          className="btn btn-icon"
          title="Mode Zen (H)"
          onClick={onToggleZen}
        >
          {panelOpen ? <Eye size={14} /> : <EyeOff size={14} />}
        </button>
        <button
          type="button"
          className="btn btn-icon"
          title={panelOpen ? 'Masquer le laboratoire' : 'Afficher le laboratoire'}
          onClick={onTogglePanel}
        >
          {panelOpen ? <PanelRightClose size={14} /> : <PanelRightOpen size={14} />}
        </button>
      </div>
    </header>
  );
}
