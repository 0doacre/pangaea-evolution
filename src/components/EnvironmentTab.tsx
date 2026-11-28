import { Flame, Flower2, Radiation, Snowflake } from 'lucide-react';
import { PRESETS } from '../sim/presets';
import type { CatastropheType, WorldConfig, WorldSnapshot } from '../sim/types';

interface EnvironmentTabProps {
  snapshot: WorldSnapshot;
  onUpdateConfig: (patch: Partial<WorldConfig>) => void;
  onCatastrophe: (type: CatastropheType) => void;
}

export function EnvironmentTab({
  snapshot,
  onUpdateConfig,
  onCatastrophe,
}: EnvironmentTabProps) {
  const cfg = snapshot.config;
  const presetMeta = PRESETS.find((p) => p.id === snapshot.presetId);

  return (
    <>
      {presetMeta && (
        <div className="card">
          <div className="card-title">
            <span>{presetMeta.name}</span>
            <span style={{ color: '#34d399', fontSize: 11 }}>{presetMeta.subtitle}</span>
          </div>
          <p style={{ margin: 0, fontSize: 12, color: '#94a3b8', lineHeight: 1.45 }}>
            {presetMeta.description}
          </p>
        </div>
      )}

      <div className="card">
        <div className="card-title">Paramètres évolutifs en direct</div>

        <label className="slider-row">
          <div className="meter-header tabular">
            <span>Taux de mutation</span>
            <span>{cfg.mutationScale.toFixed(2)}×</span>
          </div>
          <input
            type="range"
            min={0.3}
            max={3}
            step={0.05}
            value={cfg.mutationScale}
            onChange={(e) => onUpdateConfig({ mutationScale: parseFloat(e.target.value) })}
          />
        </label>

        <label className="slider-row">
          <div className="meter-header tabular">
            <span>Fertilité & croissance végétale</span>
            <span>{Math.round(cfg.fertilityRate * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.25}
            max={2.4}
            step={0.05}
            value={cfg.fertilityRate}
            onChange={(e) => onUpdateConfig({ fertilityRate: parseFloat(e.target.value) })}
          />
        </label>

        <label className="slider-row">
          <div className="meter-header tabular">
            <span>Décalage thermique global</span>
            <span>
              {cfg.temperatureOffset >= 0 ? '+' : ''}
              {Math.round(cfg.temperatureOffset * 40)} °C
            </span>
          </div>
          <input
            type="range"
            min={-0.38}
            max={0.38}
            step={0.02}
            value={cfg.temperatureOffset}
            onChange={(e) => onUpdateConfig({ temperatureOffset: parseFloat(e.target.value) })}
          />
        </label>

        <label className="slider-row">
          <div className="meter-header tabular">
            <span>Coût métabolique</span>
            <span>{cfg.metabolismScale.toFixed(2)}×</span>
          </div>
          <input
            type="range"
            min={0.5}
            max={1.8}
            step={0.05}
            value={cfg.metabolismScale}
            onChange={(e) => onUpdateConfig({ metabolismScale: parseFloat(e.target.value) })}
          />
        </label>

        <label className="slider-row">
          <div className="meter-header tabular">
            <span>Seuil de spéciation</span>
            <span>{cfg.speciationThreshold.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min={0.14}
            max={0.55}
            step={0.01}
            value={cfg.speciationThreshold}
            onChange={(e) => onUpdateConfig({ speciationThreshold: parseFloat(e.target.value) })}
          />
        </label>
      </div>

      <div className="card">
        <div className="card-title">Cycles & dynamique</div>

        <label className="toggle-row">
          <span>Cycle jour / nuit</span>
          <input
            type="checkbox"
            checked={cfg.dayNightEnabled}
            onChange={(e) => onUpdateConfig({ dayNightEnabled: e.target.checked })}
          />
        </label>
        <label className="toggle-row">
          <span>Saisons (printemps → hiver)</span>
          <input
            type="checkbox"
            checked={cfg.seasonsEnabled}
            onChange={(e) => onUpdateConfig({ seasonsEnabled: e.target.checked })}
          />
        </label>
        <label className="toggle-row">
          <span>Abiogenèse de secours (&lt; 10 ind.)</span>
          <input
            type="checkbox"
            checked={cfg.autoReseed}
            onChange={(e) => onUpdateConfig({ autoReseed: e.target.checked })}
          />
        </label>
        <label className="toggle-row">
          <span>Traces de déplacement</span>
          <input
            type="checkbox"
            checked={cfg.showTrails}
            onChange={(e) => onUpdateConfig({ showTrails: e.target.checked })}
          />
        </label>
      </div>

      <div className="card">
        <div className="card-title">Chocs évolutifs</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          <button type="button" className="btn danger" onClick={() => onCatastrophe('asteroid')}>
            <Flame size={14} color="#fb923c" />
            <span>Astéroïde</span>
          </button>
          <button type="button" className="btn" onClick={() => onCatastrophe('ice-age')}>
            <Snowflake size={14} color="#38bdf8" />
            <span>Ère glaciaire</span>
          </button>
          <button type="button" className="btn" onClick={() => onCatastrophe('radiation')}>
            <Radiation size={14} color="#c084fc" />
            <span>Radiation</span>
          </button>
          <button type="button" className="btn" onClick={() => onCatastrophe('bloom')}>
            <Flower2 size={14} color="#4ade80" />
            <span>Printemps</span>
          </button>
        </div>
      </div>
    </>
  );
}
