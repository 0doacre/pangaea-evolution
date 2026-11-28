import { Activity, GitBranch, Microscope, Sliders } from 'lucide-react';
import type { CatastropheType, WorldConfig, WorldSnapshot } from '../sim/types';
import { EcologyTab } from './EcologyTab';
import { EnvironmentTab } from './EnvironmentTab';
import { InspectorTab } from './InspectorTab';
import { PhylogenyTab } from './PhylogenyTab';

export type LabTabId = 'inspector' | 'ecology' | 'phylogeny' | 'environment';

interface SidePanelProps {
  activeTab: LabTabId;
  snapshot: WorldSnapshot;
  following: boolean;
  highlightedSpeciesId: number | null;
  onSelectTab: (tab: LabTabId) => void;
  onToggleFollow: () => void;
  onClone: (id: number) => void;
  onSelectRandom: () => void;
  onClearSelection: () => void;
  onSelectSpecies: (id: number | null) => void;
  onFocusSpecies: (id: number) => void;
  onUpdateConfig: (patch: Partial<WorldConfig>) => void;
  onCatastrophe: (type: CatastropheType) => void;
}

const TABS: { id: LabTabId; label: string; icon: typeof Microscope }[] = [
  { id: 'inspector', label: 'Inspecteur', icon: Microscope },
  { id: 'ecology', label: 'Écologie', icon: Activity },
  { id: 'phylogeny', label: 'Phylogénie', icon: GitBranch },
  { id: 'environment', label: 'Milieu', icon: Sliders },
];

export function SidePanel({
  activeTab,
  snapshot,
  following,
  highlightedSpeciesId,
  onSelectTab,
  onToggleFollow,
  onClone,
  onSelectRandom,
  onClearSelection,
  onSelectSpecies,
  onFocusSpecies,
  onUpdateConfig,
  onCatastrophe,
}: SidePanelProps) {
  return (
    <aside className="glass-panel sidepanel" aria-label="Panneau laboratoire">
      <div className="tab-bar" role="tablist">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`tab-btn ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => onSelectTab(tab.id)}
            >
              <Icon size={15} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div className="panel-scroll">
        {activeTab === 'inspector' && (
          <InspectorTab
            snapshot={snapshot}
            following={following}
            onToggleFollow={onToggleFollow}
            onClone={onClone}
            onSelectRandom={onSelectRandom}
            onClearSelection={onClearSelection}
          />
        )}
        {activeTab === 'ecology' && <EcologyTab snapshot={snapshot} />}
        {activeTab === 'phylogeny' && (
          <PhylogenyTab
            snapshot={snapshot}
            highlightedSpeciesId={highlightedSpeciesId}
            onSelectSpecies={onSelectSpecies}
            onFocusSpecies={onFocusSpecies}
          />
        )}
        {activeTab === 'environment' && (
          <EnvironmentTab
            snapshot={snapshot}
            onUpdateConfig={onUpdateConfig}
            onCatastrophe={onCatastrophe}
          />
        )}
      </div>
    </aside>
  );
}
