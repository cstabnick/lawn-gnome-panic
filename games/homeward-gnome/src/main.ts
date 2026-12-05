// App entry: the 15 start-up and loop steps of contracts §12, in order.
import * as THREE from 'three';
import { getMyGnome, loadMyGnome } from '@lawn/gnome';
import { loadOakcount, getAcorns, spendAcorns, earnAcorns } from '@lawn/oakcount';
import levelJson from './data/far-beds-1.level.json';
import paintJson from './data/far-beds-1.paint.json';
import { createTerrain, type FarBedsLevel, type PaintDoc } from './world';
import { SAVE_KEY, STEP } from './config';
import { applyDevFlags, parseDevFlags } from './dev';
import { loadSettings } from './settings';
import { pushCloud, syncCloud } from './cloud';
import { createBus } from './events';
import { loadWorld, newSim, newWorld, saveWorld } from './rules/save';
import { seedShared } from './rules/seed';
import { stepWorld } from './rules/world';
import { priceOf, canBuy, buy as buyItemRule, claimRation as claimRationRule } from './rules/economy';
import { takeJob as takeJobRule } from './rules/jobs';
import { onDelivered, onJobTaken } from './rules/story';
import { settlementAt } from './world/locations';
import type { Builder, Sim, Terrain } from './types';
import type { Ctx } from './ctx';
import type { ViewCtx, CameraInput, CameraRig, Quality } from './view/types';
import type { PanelId, Panels, TouchState, BuildUiState, UiActions, UiCtx, UiSystem } from './ui/types';
import type { ViewSystem } from './view/types';
import { createSky } from './view/sky';
import { createGroundView } from './view/ground';
import { createGrass } from './view/grass';
import { createWaterView } from './view/water';
import { createProps } from './view/props';
import { createPiecesView } from './view/pieces';
import { createGhost } from './view/ghost';
import { createCarrierView } from './view/carrier';
import { createCargoView } from './view/cargo';
import { createNpcView } from './view/npcs';
import { createCamera } from './view/camera';
import { createRain } from './fx/rain';
import { createFootprints } from './fx/footprints';
import { createSplashes } from './fx/splashes';
import { createHud } from './ui/hud';
import { createTouch } from './ui/touch';
import { createPack } from './ui/pack';
import { createBuildSheet } from './ui/build';
import { createMap } from './ui/map';
import { createJobsUi } from './ui/jobs';
import { createDialog } from './ui/dialog';
import { createPause } from './ui/pause';
import { createSfx } from './audio/sfx';
import { createAmbience } from './audio/ambience';
import { createMusic } from './audio/music';
import { startAudio, applyVolumes } from './audio/context';
import { createInput } from './input';
import { createAchievements } from './achievements';

const TOUCH_START: TouchState = { active: false, move: [0, 0], lean: 0, brace: false, hurry: false, interact: 0, setDown: 0 };
const BUILD_START: BuildUiState = { open: 0, rotate: 0, confirm: 0, cancel: 0, kind: null, msg: 0, aim: null, aimB: null };

async function boot(): Promise<void> {
  // 1. Accounts and cloud (the one await before the world exists)
  await loadMyGnome();
  await loadOakcount();
  await syncCloud();

  // 2. Dev flags, settings, quality
  const dev = parseDevFlags(location.search);
  const settings = loadSettings();
  const isTouch = dev.touch || matchMedia('(pointer: coarse)').matches;
  const quality: Quality = dev.quality ?? (isTouch ? 0 : 1);

  // 3. Renderer, scene, camera
  const canvas = document.getElementById('game') as HTMLCanvasElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isTouch });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, isTouch ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.05, 600);

  // 4. Terrain from the level and paint files
  const terrain: Terrain = createTerrain(levelJson as unknown as FarBedsLevel, paintJson as unknown as PaintDoc);

  // 5. World, shared seed, me, sim, dev flags
  const world = (!dev.nosave && loadWorld(localStorage.getItem(SAVE_KEY), terrain)) || newWorld(dev.seed ?? 1);
  seedShared(world, terrain);
  const mine = getMyGnome();
  const me: Builder = { id: mine?.code ?? 'carrier', name: mine?.name ?? 'Carrier', look: mine?.code };
  const sim: Sim = newSim(world, terrain, me);
  applyDevFlags(sim, terrain, dev);

  // 6. Bus and the UI root
  const bus = createBus();
  const ui = document.getElementById('ui') as HTMLElement;
  const root = document.createElement('div');
  root.id = 'hg-root';
  root.style.cssText = 'position:absolute;inset:0;pointer-events:none';
  ui.appendChild(root);

  // 7. Panels (a panel pauses the sim)
  let panelId: PanelId | null = null;
  let panelArg: unknown = undefined;
  const panelSubs = new Set<(p: PanelId | null, arg: unknown) => void>();
  const notifyPanels = () => panelSubs.forEach((fn) => fn(panelId, panelArg));
  const panels: Panels = {
    open(p, arg) {
      panelId = p;
      panelArg = arg;
      sim.paused = true;
      notifyPanels();
    },
    close() {
      panelId = null;
      panelArg = undefined;
      sim.paused = false;
      notifyPanels();
    },
    current: () => panelId,
    arg: () => panelArg,
    onChange(fn) {
      panelSubs.add(fn);
      return () => panelSubs.delete(fn);
    },
  };

  // 8. Actions (the UI talks to the game through these)
  const save = () => {
    if (!dev.nosave) localStorage.setItem(SAVE_KEY, saveWorld(sim));
    pushCloud();
  };
  const actions: UiActions = {
    acorns: getAcorns,
    buy(kind) {
      const at = settlementAt(sim.carrier.pos[0], sim.carrier.pos[2]);
      if (!at) return 'No stall here';
      const why = canBuy(sim, at, kind, getAcorns());
      if (why) return why;
      const price = priceOf(kind);
      if (!spendAcorns(price)) return 'Not enough acorns';
      if (!buyItemRule(sim, kind)) {
        earnAcorns(price);
        return 'Not for sale';
      }
      return null;
    },
    takeJob(id) {
      const why = takeJobRule(sim, terrain, id);
      if (why === null) bus.emit('jobTaken', { jobId: id });
      return why;
    },
    claimRation() {
      return claimRationRule(sim, terrain) === null ? 'Nothing to claim here' : null;
    },
    save,
    resetSave() {
      localStorage.removeItem(SAVE_KEY);
      location.reload();
    },
  };

  // Shared input objects (filled by touch, build UI and camera modules)
  const touch: TouchState = { ...TOUCH_START };
  const buildUi: BuildUiState = { ...BUILD_START };
  const cam: CameraInput = { dx: 0, dy: 0, zoom: 0 };

  const ctx: Ctx = {
    canvas, renderer, scene, camera, root, terrain, sim, bus, settings, quality, isTouch, dev,
    touch, buildUi, cam, panels, actions,
  };

  // 9. Views, in order
  const v: ViewCtx = { scene, camera, renderer, terrain, sim, bus, quality, settings };
  const views: ViewSystem[] = [];
  views.push(createSky(v), createGroundView(v), createGrass(v), createWaterView(v));
  views.push(createProps(v, paintJson.props as PaintDoc['props']));
  views.push(createPiecesView(v), createGhost(v));
  const cv = createCarrierView(v);
  views.push(cv, createCargoView(v, cv), createNpcView(v));
  const rig: CameraRig = createCamera(v, cv, cam);
  views.push(rig, createRain(v), createFootprints(v), createSplashes(v));

  // 10. UI
  const u: UiCtx = {
    root, sim, terrain, bus, settings, isTouch, touch, buildUi, cam, camera, panels, actions,
  };
  const uiSystems: UiSystem[] = [
    createHud(u), createTouch(u), createPack(u), createBuildSheet(u), createMap(u),
    createJobsUi(u), createDialog(u), createPause(u),
  ];

  // 11. Audio (starts on the first gesture: browsers block audio before that)
  const audio = [createSfx(bus, sim), createAmbience(sim, terrain), createMusic(sim, terrain)];
  const wakeAudio = () => {
    startAudio();
    applyVolumes(settings);
    window.removeEventListener('pointerdown', wakeAudio);
    window.removeEventListener('keydown', wakeAudio);
  };
  window.addEventListener('pointerdown', wakeAudio);
  window.addEventListener('keydown', wakeAudio);

  // 12. Input and achievements
  const input = createInput({
    canvas, camera, rig, terrain, sim, touch, buildUi, cam, settings, panels,
  });
  createAchievements(bus, sim, root);

  // 13. Bus wiring
  bus.on('delivered', (r) => {
    earnAcorns(r.acorns);
    onDelivered(sim, r, bus);
    save();
  });
  bus.on('jobTaken', ({ jobId }) => onJobTaken(sim, jobId, bus));
  bus.on('rested', () => save());
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') save();
  });
  window.addEventListener('resize', () => {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  });

  // 14. Loop: fixed step for the sim, then every view, UI and audio system
  let last = performance.now();
  let acc = 0;
  const frame = (now: number) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const inputState = input.read(dt);
    acc += dt;
    while (acc >= STEP) {
      stepWorld(sim, terrain, inputState, STEP, bus);
      acc -= STEP;
    }
    for (const s of views) s.update(dt);
    for (const s of uiSystems) s.update(dt);
    for (const s of audio) s.update(dt);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // 15. Handle for the console and the smoke test
  (window as unknown as { __hg: { sim: Sim; terrain: Terrain; bus: typeof bus; ctx: Ctx } }).__hg = { sim, terrain, bus, ctx };
}

void boot();
