import { Viewport } from './render/viewport';
import {
  createSim,
  DEFAULT_PARAMS,
  PRESETS,
  type BrushTool,
  type DeadGridSim,
  type SimParams,
} from './sim/bridge';
import { EconomyModal, type PriceSample } from './ui/economyModal';
import { Hud, type HistorySample } from './ui/hud';
import { OptimizerModal } from './ui/optimizerModal';
import { WorldMap } from './ui/worldMap';
import { mountView3dToggle } from './view3d';
import { WindowStreamer } from './sim/streamer';
import { createChunkSource } from './world/stream/chunkSource';
import { createChunkStore } from './world/stream/store';
import type { ChunkSource, ChunkStore } from './world/stream/types';

/** Open World regions from which a reset is slow enough to show a status line first. */
const BUILD_STATUS_REGIONS = 16;

declare global {
  interface Window {
    __deadGrid?: {
      sim: DeadGridSim;
      viewport: Viewport;
      hud: Hud;
    };
  }
}

/** The forked Dead Grid sandbox UI (the "watch" view). Called by src/app.ts. */
export async function startWatch(): Promise<void> {
  const canvas = document.getElementById('game') as HTMLCanvasElement | null;
  const ui = document.getElementById('ui');
  if (!canvas || !ui) throw new Error('Missing #game or #ui element');

  let params: SimParams = { ...DEFAULT_PARAMS };
  let seed = 1337;
  let speed = 1;
  let paused = false;
  let tickAccum = 0;
  let activeBrush: BrushTool = 'inspect';
  let brushRadius = 12;
  let brushCount = 200;

  const history: HistorySample[] = [];
  const priceHistory: PriceSample[] = [];
  let lastHistoryTick = -100;

  const sim = await createSim(seed, params);

  const applyBrushAt = (wx: number, wy: number) => {
    if (activeBrush === 'zombies') {
      sim.brushSpawnZombies(wx, wy, brushRadius, brushCount);
    } else if (activeBrush === 'humans') {
      sim.brushSpawnHumans(wx, wy, brushRadius, Math.max(5, Math.round(brushCount * 0.25)));
    } else if (activeBrush === 'animals') {
      sim.brushSpawnAnimals(wx, wy, brushRadius, Math.max(5, Math.round(brushCount * 0.25)));
    } else if (activeBrush === 'airdrop') {
      sim.brushAirdrop(wx, wy, Math.max(4, Math.round(brushRadius * 0.7)));
    } else if (activeBrush === 'clear') {
      sim.brushClear(wx, wy, brushRadius);
    } else if (activeBrush === 'wildfire') {
      sim.disasterWildfire(wx, wy, brushRadius);
    } else if (activeBrush === 'extinguish') {
      sim.brushExtinguish(wx, wy, brushRadius);
    } else if (activeBrush === 'flood') {
      sim.disasterFlood(wx, wy, brushRadius);
    } else if (activeBrush === 'quake') {
      sim.disasterQuake(wx, wy, brushRadius);
    } else if (activeBrush === 'plague') {
      sim.disasterPlague(wx, wy, brushRadius);
    } else if (activeBrush === 'drought') {
      sim.disasterDrought(wx, wy, brushRadius);
    } else if (activeBrush === 'zone-city') {
      sim.brushPaintZone(wx, wy, brushRadius, 9);
    } else if (activeBrush === 'zone-military') {
      sim.brushPaintZone(wx, wy, brushRadius, 10);
    } else if (activeBrush === 'zone-farm') {
      sim.brushPaintZone(wx, wy, brushRadius, 11);
    } else if (activeBrush === 'zone-industrial') {
      sim.brushPaintZone(wx, wy, brushRadius, 12);
    }
    hud.updateStats(sim.readStats(), history);
  };

  const viewport = new Viewport(canvas, {
    isBrushActive: () => activeBrush !== 'inspect',
    onBrushStroke(wx, wy) {
      applyBrushAt(wx, wy);
    },
    onTap(wx, wy) {
      if (activeBrush !== 'inspect') {
        applyBrushAt(wx, wy);
        return;
      }
      const ag = sim.findNearestAgent(wx, wy, Math.max(4, 14 / viewport.zoom));
      viewport.selectedAgent = ag;
      viewport.selectedTile = { x: Math.floor(wx), y: Math.floor(wy) };
      const tile = sim.inspectTile(wx, wy);
      const agent = ag >= 0 ? sim.inspectAgent(ag) : null;
      hud.showInspection(tile, agent, sim.readFactions(), sim.readRepublics());
    },
  });

  // Streaming state for the loaded Open World (null in classic).
  let source: ChunkSource | null = null;
  let store: ChunkStore | null = null;
  let streamer: WindowStreamer | null = null;

  // Sizes the viewport to the sim, hands it the loaded Open World region (null in classic) and
  // rebuilds the chunk source, store and window streamer for the new world.
  const afterReset = (): void => {
    viewport.syncWorldSize(sim.gridW, sim.gridH);
    viewport.setOpenRegion(sim.openWorld ? sim.openWorld.region : null);
    source?.dispose();
    source = null;
    store = null;
    streamer = null;
    if (sim.openWorld) {
      const world = sim.openWorld.world;
      source = createChunkSource(world.spec);
      store = createChunkStore(world, sim.density);
      streamer = new WindowStreamer({ sim, world, source, store, density: sim.density });
      viewport.setWindowView(streamer.windowView());
      worldMap.setWindow(streamer.window);
    } else {
      viewport.setWindowView(null);
    }
  };

  // Runs a sim reset followed by afterReset. Big Open World builds show 'Building world...' and
  // wait one frame first so the message paints before the work starts.
  const rebuild = async (): Promise<void> => {
    const big = params.worldMode === 'open' && (params.worldRegions ?? BUILD_STATUS_REGIONS) >= BUILD_STATUS_REGIONS;
    if (big) {
      hud.setStatus('Building world...');
      await new Promise<null>((resolve) => requestAnimationFrame(() => resolve(null)));
    }
    try {
      sim.reset(seed, params);
      afterReset();
    } finally {
      if (big) hud.setStatus('');
    }
  };

  const hud = new Hud(ui, params, seed, {
    onSpeedChange(newSpeed, isPaused) {
      speed = newSpeed;
      paused = isPaused;
    },
    onParamsChange(next) {
      params = next;
      sim.applyParams(params);
    },
    onPresetSelect(presetId) {
      const preset = PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      params = { ...preset.params };
      history.length = 0;
      lastHistoryTick = -100;
      tickAccum = 0;
      void rebuild();
    },
    onResetWorld(newSeed, nextParams) {
      seed = newSeed;
      params = { ...nextParams };
      history.length = 0;
      lastHistoryTick = -100;
      tickAccum = 0;
      viewport.selectedAgent = -1;
      viewport.selectedTile = null;
      hud.showInspection(null, null, [], []);
      void rebuild();
    },
    onOpenWorldMap() {
      if (sim.openWorld) worldMap.open(sim.openWorld.world, { rx: sim.openWorld.rx, ry: sim.openWorld.ry });
    },
    onOverlayChange(overlay) {
      viewport.overlay = overlay;
    },
    onBrushChange(brush, radius, count) {
      activeBrush = brush;
      brushRadius = radius;
      brushCount = count;
      viewport.brushRadius = brush === 'inspect' ? 0 : radius;
    },
    onRecenter() {
      viewport.fitWorld();
    },
    onOpenOptimizer() {
      optimizerModal.open();
    },
    onOpenEconomy() {
      economyModal.open();
    },
  });

  const economyModal = new EconomyModal(ui, {
    getLootTable: () => params.lootTable,
    onApplyLootLive(table) {
      params = { ...params, lootTable: table };
      sim.applyParams(params);
    },
    onApplyLootReset(table) {
      params = { ...params, lootTable: table };
      history.length = 0;
      priceHistory.length = 0;
      lastHistoryTick = -100;
      void rebuild();
    },
    onSelectZoneBrush(brush) {
      hud.setBrushTool(brush);
    },
  });

  const optimizerModal = new OptimizerModal(ui, {
    getCurrentParams: () => ({ ...params }),
    getCurrentSeed: () => seed,
    onApplyBest(bestParams) {
      params = { ...bestParams };
      hud.syncParams(params);
      history.length = 0;
      lastHistoryTick = -100;
      tickAccum = 0;
      void rebuild();
    },
  });

  const worldMap = new WorldMap(ui, {
    onPick(rx, ry) {
      params = { ...params, worldMode: 'open', regionX: rx, regionY: ry };
      hud.syncParams(params);
      history.length = 0;
      lastHistoryTick = -100;
      tickAccum = 0;
      viewport.selectedAgent = -1;
      viewport.selectedTile = null;
      void rebuild();
    },
    onClose() {},
  });

  afterReset();

  // Low-detail 3D view (button "3D" or key "V"): reads the kernel views of the window on screen.
  mountView3dToggle(ui, () => (streamer?.isVisiting ? null : { views: sim.stream.views, gridW: sim.gridW, gridH: sim.gridH, bases: sim.readBases() }));

  window.__deadGrid = { sim, viewport, hud };

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && worldMap.isOpen) {
      worldMap.close();
      return;
    }
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    if (e.code === 'Space') {
      e.preventDefault();
      paused = !paused;
      hud.setSpeedVisual(speed, paused);
    } else if (e.code === 'Digit1') {
      paused = false; speed = 1; hud.setSpeedVisual(speed, paused);
    } else if (e.code === 'Digit2') {
      paused = false; speed = 5; hud.setSpeedVisual(speed, paused);
    } else if (e.code === 'Digit3') {
      paused = false; speed = 15; hud.setSpeedVisual(speed, paused);
    } else if (e.code === 'Digit4') {
      paused = false; speed = 40; hud.setSpeedVisual(speed, paused);
    } else if (e.code === 'KeyR' || e.code === 'KeyH') {
      viewport.fitWorld();
    }
  });

  let frameNo = 0;
  let lastTime = performance.now();
  function frame(now: number): void {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    viewport.stepKeyboardPan(dt);

    // A visit to an off-screen chunk block holds the kernel (cleared, or holding the far block) while it waits
    // for the encode worker. Stepping or drawing it then flashes an empty map and ticks an empty window, so hold
    // the last frame on screen until the camera window is back.
    if (streamer?.isVisiting) {
      requestAnimationFrame(frame);
      return;
    }

    // Open World: slide the kernel window toward the camera before stepping the sim.
    if (streamer) {
      const cam = viewport.cameraWorld();
      const r = streamer.update(cam.x, cam.y);
      if (r === 'shifted') {
        viewport.setWindowView(streamer.windowView());
        worldMap.setWindow(streamer.window);
      } else if (r === 'waiting') {
        // Hold the camera at the trigger line until the next chunk is ready (window-local tiles).
        const win = streamer.window;
        const lx = cam.x - win.originX;
        const ly = cam.y - win.originY;
        const box = { x0: 0, y0: 0, x1: 2048, y1: 2048 };
        if (lx >= 1536) box.x1 = 1536;
        else if (lx < 512) box.x0 = 512;
        if (ly >= 1536) box.y1 = 1536;
        else if (ly < 512) box.y0 = 512;
        viewport.setCameraBox(box);
      } else {
        viewport.setCameraBox(null);
      }
    }

    if (!paused && speed > 0) {
      tickAccum += speed;
      const toRun = Math.floor(tickAccum);
      if (toRun > 0) {
        tickAccum -= toRun;
        const budgetStart = performance.now();
        let left = toRun;
        while (left > 0) {
          const chunk = Math.min(left, 4);
          sim.step(chunk);
          left -= chunk;
          if (performance.now() - budgetStart > 12) break;
        }
      }
    }

    const stats = sim.readStats();
    streamer?.onTicks(stats.tick);
    frameNo++;
    if (frameNo % 30 === 0) hud.setStreamStats(streamer ? streamer.stats() : null);

    if (stats.tick - lastHistoryTick >= 15) {
      lastHistoryTick = stats.tick;
      history.push({
        tick: stats.tick,
        day: stats.day,
        humans: stats.humans,
        zombies: stats.zombies,
        animals: stats.animals,
        soloHumans: stats.soloHumans,
        groupHumans: stats.groupHumans,
        societyHumans: stats.societyHumans,
        settlements: stats.settlements,
        zombiePacks: stats.zombiePacks,
        pdCoops: stats.pdCoops,
        pdDefects: stats.pdDefects,
        pdMutualCoop: stats.pdMutualCoop,
        pdBetrayals: stats.pdBetrayals,
        avgFood: stats.avgFood,
        avgWater: stats.avgWater,
        avgGear: stats.avgGear,
        republics: stats.republics,
        roadTiles: stats.roadTiles,
        roadsBuilt: stats.roadsBuilt,
        territoryTiles: stats.territoryTiles,
        farmsBuilt: stats.farmsBuilt,
        terraforms: stats.terraforms,
        disasters: stats.disasters,
        avgAdaptTrust: stats.avgAdaptTrust,
        stratCoop: stats.stratCoop,
        stratRecip: stats.stratRecip,
        stratDefect: stats.stratDefect,
        activeFires: stats.activeFires,
        indWater: stats.indWater,
        indWorkshops: stats.indWorkshops,
        indClinics: stats.indClinics,
        indGenerators: stats.indGenerators,
        indOutput: stats.indOutput,
        caravansCompleted: stats.caravansCompleted,
        indNextTier: stats.indTowers + stats.indRadios + stats.indGreenhouses,
        warsActive: stats.warsActive,
        stashes: stats.stashes,
        groupBases: stats.groupBases,
        children: stats.children,
        totalBirths: stats.totalBirths,
      });
      if (history.length > 1000) history.shift();
      priceHistory.push({
        tick: stats.tick,
        food: stats.avgPriceFood,
        water: stats.avgPriceWater,
        gear: stats.avgPriceGear,
        mats: stats.avgPriceMats,
      });
      if (priceHistory.length > 500) priceHistory.shift();
    }

    const factions = sim.readFactions();
    const republics = sim.readRepublics();
    const bases = sim.readBases();
    viewport.render(sim, factions, republics, bases);
    hud.updateStats(stats, history);
    hud.appendEvents(sim.drainEvents());
    economyModal.update(stats, factions, priceHistory);

    if (viewport.selectedAgent >= 0) {
      const ag = sim.inspectAgent(viewport.selectedAgent);
      if (ag) {
        hud.showInspection(sim.inspectTile(ag.x, ag.y), ag, factions, republics);
      }
    }

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

