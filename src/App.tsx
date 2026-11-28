import { Eye, Maximize2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SidePanel, type LabTabId } from './components/SidePanel';
import { ToolDock } from './components/ToolDock';
import { TopBar } from './components/TopBar';
import {
  hitTestCreature,
  screenToWorld,
  TerrariumRenderer,
  type CameraState,
} from './render/canvasRenderer';
import { clamp } from './sim/rng';
import type {
  CatastropheType,
  OverlayMode,
  PresetId,
  ToolMode,
  WorldConfig,
  WorldSnapshot,
} from './sim/types';
import { EvolutionWorld, FIXED_DT, WORLD_HEIGHT, WORLD_WIDTH } from './sim/world';

const BRUSH_RADIUS = 85;

function computeFitCamera(viewW: number, viewH: number, panelOpen: boolean): CameraState {
  const usableW = panelOpen && viewW > 960 ? viewW - 410 : viewW - 36;
  const usableH = viewH - 150;
  const zoom = clamp(Math.min(usableW / WORLD_WIDTH, usableH / WORLD_HEIGHT), 0.28, 1.4);
  const offsetX = panelOpen && viewW > 960 ? 195 / zoom : 0;
  return {
    x: WORLD_WIDTH * 0.5 + offsetX,
    y: WORLD_HEIGHT * 0.5,
    zoom,
  };
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const worldRef = useRef<EvolutionWorld | null>(null);
  if (!worldRef.current) {
    worldRef.current = new EvolutionWorld('pangaea', 4242);
  }
  const rendererRef = useRef<TerrariumRenderer | null>(null);
  if (!rendererRef.current) {
    rendererRef.current = new TerrariumRenderer();
  }

  const cameraRef = useRef<CameraState>({
    x: WORLD_WIDTH * 0.5 + 180,
    y: WORLD_HEIGHT * 0.5,
    zoom: 0.48,
  });

  const [snapshot, setSnapshot] = useState<WorldSnapshot>(() =>
    worldRef.current!.getSnapshot(null),
  );
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [activeTool, setActiveTool] = useState<ToolMode>('inspect');
  const [overlayMode, setOverlayMode] = useState<OverlayMode>('natural');
  const [showVision, setShowVision] = useState(false);
  const [panelOpen, setPanelOpen] = useState(true);
  const [zenMode, setZenMode] = useState(false);
  const [activeTab, setActiveTab] = useState<LabTabId>('inspector');
  const [selectedCreatureId, setSelectedCreatureId] = useState<number | null>(null);
  const [highlightedSpeciesId, setHighlightedSpeciesId] = useState<number | null>(null);
  const [following, setFollowing] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Refs synchronisées pour la boucle RAF sans ré-abonnements coûteux
  const stateRef = useRef({
    speed,
    paused,
    activeTool,
    overlayMode,
    showVision,
    selectedCreatureId,
    highlightedSpeciesId,
    following,
  });
  stateRef.current = {
    speed,
    paused,
    activeTool,
    overlayMode,
    showVision,
    selectedCreatureId,
    highlightedSpeciesId,
    following,
  };

  const pointerRef = useRef<{
    dragging: boolean;
    painting: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    lastPaintTime: number;
    brushWorldPos: { x: number; y: number } | null;
  }>({
    dragging: false,
    painting: false,
    moved: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    lastPaintTime: 0,
    brushWorldPos: null,
  });

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  const refreshSnapshot = useCallback(() => {
    const world = worldRef.current!;
    const selId = stateRef.current.selectedCreatureId;
    const snap = world.getSnapshot(selId);
    if (selId !== null && !snap.selectedCreature && stateRef.current.following) {
      setFollowing(false);
    }
    setSnapshot(snap);
  }, []);

  // Ajuster la caméra au montage
  useEffect(() => {
    cameraRef.current = computeFitCamera(window.innerWidth, window.innerHeight, true);
  }, []);

  // Boucle simulation + rendu 60 FPS
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let simAcc = 0;
    let hudAcc = 0;

    const frame = (now: number) => {
      const dtReal = Math.min(0.05, (now - lastTime) * 0.001);
      lastTime = now;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const viewW = canvas.clientWidth;
      const viewH = canvas.clientHeight;
      if (canvas.width !== Math.round(viewW * dpr) || canvas.height !== Math.round(viewH * dpr)) {
        canvas.width = Math.round(viewW * dpr);
        canvas.height = Math.round(viewH * dpr);
      }

      const world = worldRef.current!;
      const st = stateRef.current;

      if (!st.paused) {
        simAcc += dtReal * st.speed;
        let steps = 0;
        while (simAcc >= FIXED_DT && steps < 12) {
          world.step(FIXED_DT);
          simAcc -= FIXED_DT;
          steps++;
        }
        if (steps === 12) simAcc = 0;
      }

      if (st.following && st.selectedCreatureId !== null) {
        const target = world.creatures.find((c) => c.id === st.selectedCreatureId);
        if (target) {
          cameraRef.current.x += (target.x - cameraRef.current.x) * Math.min(1, dtReal * 9);
          cameraRef.current.y += (target.y - cameraRef.current.y) * Math.min(1, dtReal * 9);
        }
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      rendererRef.current!.render(ctx, viewW, viewH, world, cameraRef.current, {
        overlayMode: st.overlayMode,
        showVision: st.showVision,
        selectedCreatureId: st.selectedCreatureId,
        highlightedSpeciesId: st.highlightedSpeciesId,
        activeTool: st.activeTool,
        brushWorldPos: pointerRef.current.brushWorldPos,
        brushRadius: BRUSH_RADIUS,
      });
      ctx.restore();

      hudAcc += dtReal;
      if (hudAcc >= 0.16) {
        hudAcc = 0;
        refreshSnapshot();
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [refreshSnapshot]);

  // Raccourcis clavier
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.code === 'Space') {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === '1') {
        setPaused(false);
        setSpeed(1);
      } else if (e.key === '2') {
        setPaused(false);
        setSpeed(2);
      } else if (e.key === '3') {
        setPaused(false);
        setSpeed(5);
      } else if (e.key === '4') {
        setPaused(false);
        setSpeed(10);
      } else if (e.key === 'h' || e.key === 'H') {
        setZenMode((z) => !z);
      } else if (e.key === 'v' || e.key === 'V') {
        setShowVision((v) => !v);
      } else if (e.key === 'f' || e.key === 'F') {
        if (stateRef.current.selectedCreatureId !== null) {
          setFollowing((f) => !f);
        } else {
          cameraRef.current = computeFitCamera(
            window.innerWidth,
            window.innerHeight,
            panelOpen && !zenMode,
          );
        }
      } else if (e.key === 'Escape') {
        if (stateRef.current.activeTool !== 'inspect') {
          setActiveTool('inspect');
        } else {
          setSelectedCreatureId(null);
          setFollowing(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [panelOpen, zenMode]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);

    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const worldPos = screenToWorld(sx, sy, rect.width, rect.height, cameraRef.current);

    pointerRef.current.startX = sx;
    pointerRef.current.startY = sy;
    pointerRef.current.lastX = sx;
    pointerRef.current.lastY = sy;
    pointerRef.current.moved = false;
    pointerRef.current.brushWorldPos = worldPos;

    const isPanButton = e.button === 1 || e.button === 2 || activeTool === 'inspect';
    if (e.button === 0 && activeTool !== 'inspect') {
      pointerRef.current.painting = true;
      pointerRef.current.lastPaintTime = performance.now();
      worldRef.current!.applyTool(activeTool, worldPos.x, worldPos.y, BRUSH_RADIUS);
      refreshSnapshot();
    } else if (isPanButton) {
      pointerRef.current.dragging = true;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const p = pointerRef.current;

    p.brushWorldPos = screenToWorld(sx, sy, rect.width, rect.height, cameraRef.current);

    if (Math.hypot(sx - p.startX, sy - p.startY) > 4) {
      p.moved = true;
    }

    if (p.dragging) {
      const dx = sx - p.lastX;
      const dy = sy - p.lastY;
      cameraRef.current.x -= dx / cameraRef.current.zoom;
      cameraRef.current.y -= dy / cameraRef.current.zoom;
      if (Math.abs(dx) + Math.abs(dy) > 2 && stateRef.current.following) {
        setFollowing(false);
      }
    } else if (p.painting && activeTool !== 'inspect') {
      const now = performance.now();
      if (now - p.lastPaintTime > 75) {
        p.lastPaintTime = now;
        worldRef.current!.applyTool(
          activeTool,
          p.brushWorldPos.x,
          p.brushWorldPos.y,
          BRUSH_RADIUS,
        );
      }
    }

    p.lastX = sx;
    p.lastY = sy;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas && canvas.hasPointerCapture(e.pointerId)) {
      canvas.releasePointerCapture(e.pointerId);
    }

    const p = pointerRef.current;
    if (e.button === 0 && activeTool === 'inspect' && !p.moved && canvas) {
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const wp = screenToWorld(sx, sy, rect.width, rect.height, cameraRef.current);
      const hitId = hitTestCreature(worldRef.current!, wp.x, wp.y, cameraRef.current.zoom);
      setSelectedCreatureId(hitId);
      if (hitId !== null) {
        setActiveTab('inspector');
        stateRef.current.selectedCreatureId = hitId;
        refreshSnapshot();
      } else {
        setFollowing(false);
      }
    } else if (p.painting) {
      refreshSnapshot();
    }

    p.dragging = false;
    p.painting = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;

    const cam = cameraRef.current;
    const before = screenToWorld(sx, sy, rect.width, rect.height, cam);
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const nextZoom = clamp(cam.zoom * factor, 0.25, 3.8);
    cam.zoom = nextZoom;
    const after = screenToWorld(sx, sy, rect.width, rect.height, cam);
    cam.x += before.x - after.x;
    cam.y += before.y - after.y;
  };

  const handleChangePreset = (preset: PresetId) => {
    worldRef.current!.reset(preset);
    setSelectedCreatureId(null);
    setHighlightedSpeciesId(null);
    setFollowing(false);
    cameraRef.current = computeFitCamera(window.innerWidth, window.innerHeight, panelOpen && !zenMode);
    refreshSnapshot();
    showToast('Nouveau scénario généré');
  };

  const handleReset = () => {
    worldRef.current!.reset(worldRef.current!.presetId);
    setSelectedCreatureId(null);
    setHighlightedSpeciesId(null);
    setFollowing(false);
    refreshSnapshot();
    showToast('Terrarium réinitialisé');
  };

  const handleCatastrophe = (type: CatastropheType) => {
    worldRef.current!.triggerCatastrophe(type);
    refreshSnapshot();
  };

  const handleSelectRandom = () => {
    const list = worldRef.current!.creatures;
    if (list.length === 0) return;
    const pick = list[Math.floor(Math.random() * list.length)];
    setSelectedCreatureId(pick.id);
    stateRef.current.selectedCreatureId = pick.id;
    cameraRef.current.x = pick.x;
    cameraRef.current.y = pick.y;
    cameraRef.current.zoom = Math.max(cameraRef.current.zoom, 1.35);
    setFollowing(true);
    refreshSnapshot();
  };

  const handleFocusSpecies = (speciesId: number) => {
    const member = worldRef.current!.creatures.find((c) => c.speciesId === speciesId);
    if (!member) {
      showToast('Aucun individu vivant pour cette espèce');
      return;
    }
    setSelectedCreatureId(member.id);
    stateRef.current.selectedCreatureId = member.id;
    cameraRef.current.x = member.x;
    cameraRef.current.y = member.y;
    cameraRef.current.zoom = Math.max(cameraRef.current.zoom, 1.2);
    setFollowing(true);
    refreshSnapshot();
  };

  const handleExportJson = () => {
    const json = worldRef.current!.exportWorldJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pangaea-${worldRef.current!.presetId}-${Math.round(worldRef.current!.simTime)}s.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Monde exporté en JSON');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      worldRef.current!.importWorldJson(text);
      setSelectedCreatureId(null);
      setHighlightedSpeciesId(null);
      setFollowing(false);
      refreshSnapshot();
      showToast('Sauvegarde chargée');
    } catch {
      showToast('Fichier JSON invalide');
    }
  };

  return (
    <>
      <canvas
        ref={canvasRef}
        className="world-canvas"
        style={{ cursor: activeTool === 'inspect' ? 'grab' : 'crosshair' }}
        onContextMenu={(e) => e.preventDefault()}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => {
          pointerRef.current.brushWorldPos = null;
        }}
        onWheel={handleWheel}
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json,.json"
        style={{ display: 'none' }}
        onChange={handleImportFile}
      />

      {zenMode ? (
        <button
          type="button"
          className="glass-panel btn zen-restore"
          onClick={() => setZenMode(false)}
        >
          <Eye size={14} />
          <span>Quitter le mode Zen (H)</span>
        </button>
      ) : (
        <div className="hud-layer">
          <TopBar
            snapshot={snapshot}
            speed={speed}
            paused={paused}
            panelOpen={panelOpen}
            onChangePreset={handleChangePreset}
            onReset={handleReset}
            onTogglePause={() => setPaused((p) => !p)}
            onSetSpeed={(s) => {
              setPaused(false);
              setSpeed(s);
            }}
            onExportJson={handleExportJson}
            onImportJson={() => fileInputRef.current?.click()}
            onToggleZen={() => setZenMode(true)}
            onTogglePanel={() => setPanelOpen((o) => !o)}
          />

          <div className="hud-main">
            <div className="hud-center">
              {toast && <div className="floating-pill">{toast}</div>}

              {following && snapshot.selectedCreature && (
                <div className="floating-pill">
                  <span>
                    Caméra verrouillée sur <em>{snapshot.selectedCreature.speciesName}</em>
                  </span>
                  <button
                    type="button"
                    className="btn"
                    style={{ padding: '2px 8px', fontSize: 11 }}
                    onClick={() => setFollowing(false)}
                  >
                    Libérer
                  </button>
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, maxWidth: '100%' }}>
                <ToolDock
                  activeTool={activeTool}
                  overlayMode={overlayMode}
                  showVision={showVision}
                  onSelectTool={setActiveTool}
                  onSelectOverlay={setOverlayMode}
                  onToggleVision={() => setShowVision((v) => !v)}
                  onCatastrophe={handleCatastrophe}
                />
                <button
                  type="button"
                  className="glass-panel btn btn-icon"
                  style={{ height: 42, width: 42, borderRadius: 12 }}
                  title="Recentrer la vue sur le terrarium (F)"
                  onClick={() => {
                    setFollowing(false);
                    cameraRef.current = computeFitCamera(
                      window.innerWidth,
                      window.innerHeight,
                      panelOpen,
                    );
                  }}
                >
                  <Maximize2 size={15} />
                </button>
              </div>
            </div>

            {panelOpen && (
              <SidePanel
                activeTab={activeTab}
                snapshot={snapshot}
                following={following}
                highlightedSpeciesId={highlightedSpeciesId}
                onSelectTab={setActiveTab}
                onToggleFollow={() => setFollowing((f) => !f)}
                onClone={(id) => {
                  const cloned = worldRef.current!.cloneCreature(id);
                  if (cloned) {
                    setSelectedCreatureId(cloned.id);
                    stateRef.current.selectedCreatureId = cloned.id;
                    refreshSnapshot();
                    showToast('Spécimen cloné');
                  }
                }}
                onSelectRandom={handleSelectRandom}
                onClearSelection={() => {
                  setSelectedCreatureId(null);
                  setFollowing(false);
                  stateRef.current.selectedCreatureId = null;
                  refreshSnapshot();
                }}
                onSelectSpecies={setHighlightedSpeciesId}
                onFocusSpecies={handleFocusSpecies}
                onUpdateConfig={(patch: Partial<WorldConfig>) => {
                  Object.assign(worldRef.current!.config, patch);
                  refreshSnapshot();
                }}
                onCatastrophe={handleCatastrophe}
              />
            )}
          </div>
        </div>
      )}
    </>
  );
}

export default App;
