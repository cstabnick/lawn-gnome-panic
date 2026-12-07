// The 3D play loop (E4.8, E5 on foot): session, view modules, kernel clock at 1 Hz, the player on foot (input, weighted
// movement, collisions, chase camera), the near tier and the HUD.
// Scene space is window-local metres (X = localTileX * 2, Z = localTileY * 2); PlayerState.pos is in that space.
import * as THREE from 'three';
import { createGnomeModel, createLocomotion, getMyGnome, GNORMAN_LOOK, loadMyGnome } from '@lawn/gnome';
import { MOVE, WORLD3D } from '../config';
import { createInput } from '../game/input';
import { stepMove } from '../game/move';
import { createTileBlocked, resolve } from '../game/collide';
import { bindPlayer, playerSlot, readNeeds, unbindPlayer, writePlayer, type Needs } from '../game/playerAgent';
import { applyBite, createFighter } from '../game/combat';
import { createDeathWatch, riseAsHatless, type DeathInfo } from '../game/death';
import { epitaph, lives, recordLife, type LifeRecord } from '../game/chronicle';
import { createGz3Achievements } from '../game/achievements';
import {
  add, count, createInventory, drinkFromWater, ITEM_INFO, remove as removeItem, tickCarried, use as useItem, weightKg,
  type Inventory, type ItemId, type UseCtx,
} from '../game/inventory';
import { createSearcher, findSearchSpot, searchAt, type SearchSpot } from '../game/search';
import {
  freshSpawnTile, gnomeName, spawnAnchor, kilnSpawnAvailable, listTakeOverCandidates, spawnAtKiln, spawnFresh, takeOver,
  type Difficulty, type SpawnContext, type SpawnKind,
} from '../game/spawn';
import { T } from '../world/tiles';
import { newPlayer, type AgentSnap, type PlayerState, type ShapePreset, type Vec3 } from '../game/types';
import { createNearTier, playerNoiseRadius } from '../near/near';
import { createHud } from '../ui/hud3d';
import { createInventoryPanel } from '../ui/inventoryPanel';
import { createPrompts } from '../ui/prompts';
import { showDeathScreen } from '../ui/deathScreen';
import { showSpawnScreen, type SpawnScreen } from '../ui/spawnScreen';
import type { KernelViews } from '../sim/kernelStream';
import type { Lot } from '../world/types';
import { createAgentsView } from '../view/agents';
import { createBuildings } from '../view/buildings';
import { createChaseCamera, CHASE } from '../view/camera';
import { createNature } from '../view/nature';
import { createSky } from '../view/sky';
import { createLights, lanternSpots } from '../view/lights';
import { weatherAt } from '../view/weather';
import { sunDirection } from '../view/skyCurves';
import { createAudio } from '../audio';
import { RADIO_STATIONS } from '../audio/radio';
import { createSites } from '../view/sites';
import { claimSite, siteOwners } from '../sites/siteState';
import { createSiteScripts } from '../sites/scripts';
import { SITE_SCRIPTS } from '../sites/scripts/index';
import { vignetteBeats } from '../sites/vignettes';
import { SITE_PACKS } from '../sites/packs';
import { createMapKnowledge, deserializeKnowledge, hearRumour, inkAround, rumourLine, serializeKnowledge, type MapKnowledge } from '../sim/rumours';
import { createCrudeMap } from '../ui/crudeMap';
import { createRadioPanel } from '../ui/radioPanel';
import { createNoteReader } from '../ui/noteReader';
import { makeRng } from '../world/rng';
import type { SiteId } from '../game/types';
import type { Box } from '../view/buildings';
import { createDirector, scanHorde } from '../audio/director';
import type { BiomeId } from '../audio/types';
import { createTerrain } from '../view/terrainMesh';
import { createVehicleStore, makeVehicle, burn, crash, engineNoise, VEHICLE_SPECS, type Vehicle, type VehicleKind } from '../game/vehicles';
import { createChassis, stepChassis, type Chassis, type DriveWorld } from '../game/drive';
import { createGroundProbe } from '../game/groundProbe';
import { dismount, findMountable, interact, mountPrompt, seatWorld } from '../game/mount';
import { createVehiclesView } from '../view/vehicles';
import { createDriveHud } from '../ui/driveHud';
import { createSession, sessionOrigin, startScene } from './session';
import { createSocietyAdapter, type SocietyAdapter } from './societyAdapter';
import { createTalk } from '../ui/talk';
import { createFactionBoard } from '../ui/factionBoard';
import type { Wallet } from '../game/society';
import { createSnapper } from './snaps';

interface CurLife { uid: number; name: string; bornTick: number; spawn: SpawnKind; searched: number; putDown: number; faction: number }

declare global {
  interface Window {
    __gz3?: {
      session: unknown; scene: THREE.Scene; camera: THREE.PerspectiveCamera; renderer: THREE.WebGLRenderer; player: PlayerState; input: unknown; near: unknown;
      views: () => KernelViews; colliders: () => unknown[]; heightAt: (x: number, z: number) => number;
      state: () => 'choosing' | 'alive' | 'dead'; inv: Inventory; life: () => CurLife | null;
      startLife: (kind: SpawnKind, difficulty?: Difficulty, takeOverUid?: number) => boolean;
      holdAttack: (on: boolean) => void; killPlayer: () => void; giveItem: (item: ItemId, n: number) => number; teleport: (sceneX: number, sceneZ: number) => void;
      nearestSearchSpot: () => (SearchSpot & { sceneX: number; sceneZ: number }) | null;
      vehicles: () => Vehicle[]; driving: () => Vehicle | null;
      /** Test helper: a running vehicle `ahead` metres in front of the player (full tank unless fuel given). */
      spawnVehicle: (kind: VehicleKind, ahead?: number, o?: { wreck?: boolean; fuel?: number }) => Vehicle;
      /** E9 test hooks. */
      sites: () => { id: SiteId; tileX: number; tileY: number; rot: number; owner: number; distTiles: number }[];
      gotoSite: (id: SiteId) => Promise<void>;
      claimSite: (id: SiteId, faction: number) => boolean;
      factionFood: (faction: number) => number;
      knowledge: () => MapKnowledge;
      scripts: () => unknown;
      openMap: () => void;
      hearRumour: (id: SiteId, q: number) => void;
      /** E10 test hooks. */
      society: () => SocietyAdapter;
      openBoard: () => void;
      openTalk: (uid: number) => void;
      /** Test helper: n fresh gnomes in a ring around the player (uids). */
      spawnNpcs: (n: number) => number[];
    };
  }
}

const SHAPES: ShapePreset[] = ['peninsula', 'fenced-basin', 'island', 'coast-and-fence'];

export async function startPlay(): Promise<void> {
  const app = document.getElementById('app');
  const ui = document.getElementById('ui');
  if (!app || !ui) throw new Error('Missing #app or #ui element');
  const watchCanvas = document.getElementById('game');
  if (watchCanvas) watchCanvas.style.display = 'none';
  try { await loadMyGnome(); } catch { /* no custom gnome: fall back */ }

  const q = new URLSearchParams(location.search);
  const seed = Number(q.get('seed') ?? 1337) || 1337;
  const shapeParam = q.get('shape') as ShapePreset | null;
  const preset: ShapePreset = shapeParam && SHAPES.includes(shapeParam) ? shapeParam : 'fenced-basin';
  const speed = Math.max(0, Number(q.get('speed') ?? 1)) || 1;
  const hourQ = q.get('hour') !== null && Number.isFinite(Number(q.get('hour'))) ? Number(q.get('hour')) : null;
  const weatherQ = q.get('weather');

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  app.appendChild(renderer.domElement);
  renderer.domElement.style.cssText = 'display:block;width:100vw;height:100vh;touch-action:none';
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9ab4c8);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 1500);
  const resize = (): void => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize);
  resize();

  const loading = document.createElement('div');
  loading.id = 'play-loading';
  loading.textContent = 'Building the Fencelands...';
  loading.style.cssText = 'position:fixed;left:50%;top:45%;transform:translate(-50%,-50%);font:600 18px ui-sans-serif,system-ui,sans-serif;color:#fff;text-shadow:0 1px 4px #000';
  ui.appendChild(loading);
  await new Promise<void>((r) => requestAnimationFrame(() => r()));

  let session;
  try {
    session = await createSession(seed, preset);
  } catch (e) {
    loading.textContent = 'Could not build the world: ' + String(e);
    throw e;
  }
  loading.remove();
  const { sim, streamer } = session;
  streamer.prefetchWindow(); // start generating the window's chunks (lots, buildings) in the background

  const terrain = createTerrain(scene);
  const heightAt = (x: number, z: number): number => terrain.heightAt(x, z);
  const buildings = createBuildings(scene, heightAt);
  const nature = createNature(scene, heightAt);
  const sites = createSites(scene, sim.openWorld?.world.sites ?? [], heightAt);
  const agents = createAgentsView(scene, heightAt);
  const sky = createSky(scene, renderer);
  const lights = createLights(scene, heightAt);
  const audio = createAudio({ seed, onRumour: (site, quality) => onRumourHeard(site, quality) });
  const director = createDirector();
  let audioAt = -Infinity;
  let audioState = director.step({
    horde: { nearestM: Infinity, within30: 0, within60: 0 }, hour: 12, weather: 'clear', fog01: 0, hp: 100, infection: 0, hunted: false,
    biome: 'grass', region: '', traits: [], panelOpen: false, menu: true, fightRecent: false,
  }, 0);
  let fightUntil = 0;
  let stepAcc = 0;
  let lastHour = -1;
  let lanternKey = '';
  const lanternIds = new Set<string>();
  const FIELD_BURN_TICKS = 255 * 8; // a fresh repel stamp decays by 1 every 8 kernel ticks
  let chaseCam = createChaseCamera(camera);
  const snapper = createSnapper(5);
  const near = createNearTier();
  const input = createInput(renderer.domElement, ui);
  const hud = createHud(ui);
  const driveHud = createDriveHud(ui);
  const vehicleStore = createVehicleStore();
  const vehiclesView = createVehiclesView(scene, heightAt);
  const groundProbe = createGroundProbe(heightAt);
  const CHASE_FOOT_DISTANCE = CHASE.distance;
  let driving: { v: Vehicle; ch: Chassis } | null = null;
  const ground = {
    heightAt,
    slopeAt: (x: number, z: number): number => Math.hypot(heightAt(x + 0.5, z) - heightAt(x - 0.5, z), heightAt(x, z + 0.5) - heightAt(x, z - 0.5)),
  };
  // On foot the kernel's visits (full-sim of far chunks) would evict the window: off in play mode.
  streamer.setVisitsEnabled(false);

  // The player: no one until a life is chosen (spawn screen). The kernel keeps running behind it; the camera
  // and the hidden player wait at the start spot. Life state: 'choosing' -> 'alive' -> 'dead' -> 'choosing'.
  let origin = sessionOrigin(session);
  const s0 = startScene(session);
  const views0: KernelViews = sim.stream.views;
  const player: PlayerState = newPlayer(-1, s0.x, s0.z, 0);
  player.pos.y = heightAt(player.pos.x, player.pos.z);
  session.player = player;

  const look = getMyGnome()?.look ?? GNORMAN_LOOK;
  const model = createGnomeModel(look);
  const loco = createLocomotion(model, { strideM: 0.7, heightAt });
  scene.add(model.object);
  model.object.visible = false;
  input.setMode('menu');
  const gPose = { position: new THREE.Vector3(), velocity: new THREE.Vector3(), facing: 0, grounded: true, jumpsUsed: 0 };

  // Per-module guard: one warning per module, then silence.
  const warned = new Set<string>();
  const guard = (name: string, fn: () => void): void => {
    try { fn(); } catch (e) {
      if (!warned.has(name)) { warned.add(name); console.warn(`[play] ${name} failed:`, e); }
    }
  };

  let lots: Lot[] = [];
  let vehicleLots: Lot[] | null = null;
  let lotsAt = -Infinity;
  let lotsOrigin = '';
  let acc = 0;
  let last = performance.now();
  let frames = 0;
  let camYaw = 0;
  let needs: Needs = { hp: 100, hunger: 100, thirst: 100, energy: 100, infection: 0, serum: 0 };
  let needsAt = -Infinity;
  const merged: AgentSnap[] = [];
  const nearUids = new Set<number>();
  const camPos = new THREE.Vector3();
  const tileBlocked = createTileBlocked(views0);

  // ---- Life: 'choosing' -> 'alive' -> 'dead' -> 'choosing' -------------------------------------------------------
  let state: 'choosing' | 'alive' | 'dead' = 'choosing';
  let inv: Inventory = createInventory();
  let searcher = createSearcher();
  const fighter = createFighter();
  const death = createDeathWatch();
  const ach = createGz3Achievements(ui);
  const prompts = createPrompts(ui);
  let cur: CurLife | null = null;
  let lastFaction = -1;
  let spawnScreen: SpawnScreen | null = null;
  let pendingDeath: { rec: LifeRecord; uid: number; wasInfected: boolean; at: number; ticked: boolean } | null = null;
  const testHold = { attack: false };
  let anchor: { x: number; y: number } | null = null;
  let searching = false;
  let eHeld = false;
  let eNeedsRelease = false;
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'KeyE') eHeld = true;
    if (e.code === 'KeyT' && state === 'alive' && !driving && !talkPanel.isOpen()) tryTalk();
  };
  const onKeyUp = (e: KeyboardEvent): void => { if (e.code === 'KeyE') { eHeld = false; eNeedsRelease = false; } };
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', onKeyUp);

  const world = sim.openWorld?.world;
  if (!world) throw new Error('[play] the sim has no open world');
  const nowTick = (): number => sim.readStats().tick;

  // ---- Sites (E9): map knowledge, rumours, scripts, notes, colliders ----
  const MAP_KEY = 'gnomez-3.map.v1', SITES_KEY = 'gnomez-3.sites.v1';
  const store = {
    get(k: string): string | null { try { return localStorage.getItem(k); } catch { return null; } },
    set(k: string, v: string): void { try { localStorage.setItem(k, v); } catch { /* storage unavailable */ } },
  };
  let knowledge: MapKnowledge = createMapKnowledge(world);
  {
    const saved = store.get(MAP_KEY);
    if (saved) { try { knowledge = deserializeKnowledge(world, saved); } catch { /* corrupt: start fresh */ } }
  }
  const saveKnowledge = (): void => store.set(MAP_KEY, serializeKnowledge(knowledge));
  const rumourRng = makeRng(seed ^ 0x52756d);
  const rumourNext = (): number => rumourRng.next();
  const hearSite = (id: SiteId, quality: number, say: boolean): void => {
    const placed = (world.sites ?? []).find((s) => s.id === id);
    if (!placed) return;
    hearRumour(knowledge, placed, quality, rumourNext);
    saveKnowledge();
    if (say) prompts.say('You hear a rumour: ' + rumourLine(id, rumourNext), 4000);
  };
  const onRumourHeard = (site: SiteId, quality: number): void => hearSite(site, quality, true);
  const noteReader = createNoteReader(ui);
  const crudeMap = createCrudeMap(ui, world);
  const radioPanel = createRadioPanel(ui, { setRadio: (id) => audio.setRadio(id), stations: RADIO_STATIONS });
  const playerWorldTile = (): { x: number; y: number } => ({ x: origin.x + player.pos.x / 2, y: origin.y + player.pos.z / 2 });
  const openMap = (): void => {
    const t = playerWorldTile();
    crudeMap.show(knowledge, { x: t.x, y: t.y, yaw: player.yaw });
  };
  const onMapKey = (e: KeyboardEvent): void => { if (e.code === 'Escape' && crudeMap.isOpen()) crudeMap.hide(); };
  addEventListener('keydown', onMapKey);
  let inkAt = -Infinity, saveAt = performance.now();
  let useNow = false;
  const scripts = createSiteScripts({
    playerTile: () => playerWorldTile(),
    playerActive: () => state === 'alive' && !driving && !crudeMap.isOpen() && !noteReader.isOpen() && !panel.isOpen() && !talkPanel.isOpen(),
    usePressed: () => useNow,
    owner: (site) => siteOwners(sim.stream.views)[site] ?? -1,
    playerFaction: () => lastFaction,
    hour: () => session.clock().hour,
    count: (item) => count(inv, item, invCtx()),
    take: (item, n) => count(inv, item, invCtx()) >= n && removeItem(inv, item, n, invCtx()) >= n,
    give: (item, n) => add(inv, item, n, invCtx()) >= n,
    say: (t, ms) => prompts.say(t, ms),
    note: (title, body) => noteReader.show(title, body),
    hearRumour: (site, quality) => hearSite(site, quality, false),
    setLit: (site, on) => sites.setLit(site, on),
  }, SITE_SCRIPTS);
  scripts.setSites(world.sites ?? []);
  for (const site of world.sites ?? []) {
    const pack = SITE_PACKS.find((p) => p.id === site.id);
    if (pack) scripts.addBeats(site.id, vignetteBeats(site, pack));
  }
  {
    const saved = store.get(SITES_KEY);
    if (saved) { try { scripts.load(JSON.parse(saved)); } catch { /* corrupt: start fresh */ } }
  }
  let boxes: Box[] = [];
  const allColliders = (): Box[] => boxes;
  const refreshColliders = (): void => { boxes = [...buildings.colliders(), ...sites.colliders()]; };
  let anchorDone: (() => void) | null = null;
  let spawnAt: { tileX: number; tileY: number } | null = null; // test hook: spawn here instead of near a settlement
  const spawnCtx = (): SpawnContext => ({
    views: sim.stream.views, kernel: sim.stream, world, originX: origin.x, originY: origin.y, activeAgents: sim.stream.activeAgents, tick: nowTick(),
  });
  const invCtx = (): { views: KernelViews; uid: number } => ({ views: sim.stream.views, uid: player.uid });
  const useCtx = (): UseCtx => ({
    views: sim.stream.views, kernel: sim.stream, uid: player.uid, tileX: Math.floor(player.pos.x / 2), tileY: Math.floor(player.pos.z / 2),
  });
  const waterNear = (): boolean => {
    const views = sim.stream.views;
    const cx = Math.floor(player.pos.x / 2), cy = Math.floor(player.pos.z / 2);
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const tx = cx + dx, ty = cy + dy;
        if (tx < 0 || ty < 0 || tx >= 2048 || ty >= 2048) continue;
        if (views.tile[ty * 2048 + tx] === T.WATER) return true;
      }
    }
    return false;
  };

  const panel = createInventoryPanel(ui, {
    rows: () => {
      if (state !== 'alive') return [];
      const ctx = invCtx();
      const out: { item: ItemId; n: number }[] = [];
      for (const item of Object.keys(ITEM_INFO) as ItemId[]) {
        const n = count(inv, item, ctx);
        if (n > 0) out.push({ item, n });
      }
      return out;
    },
    onUse: (item) => {
      if (state !== 'alive') return;
      const before = readNeeds(sim.stream.views, player.uid).infection;
      const r = useItem(inv, item, useCtx());
      if (r.ok) {
        if (item === 'brazier' || item === 'candle') {
          // A brazier is set down ahead of the player, not under their feet.
          const ahead = item === 'brazier' ? 1.6 : 0;
          const wx = origin.x * 2 + player.pos.x + Math.sin(player.yaw) * ahead, wz = origin.y * 2 + player.pos.z + Math.cos(player.yaw) * ahead;
          lights.add({ id: `${item}:${Math.round(wx)},${Math.round(wz)}`, kind: item, wx, wz, untilTick: nowTick() + FIELD_BURN_TICKS });
          audio.event(item);
        } else if (item === 'torch' || item === 'sourgrass') audio.event('torch');
        else if (item === 'food') audio.event('eat');
        else if (item === 'water') audio.event('drink');
      }
      panel.setMessage(r.message);
      if (!panel.isOpen()) prompts.say(r.message);
      if (item === 'meds' && r.ok && before >= 1 && before < 180) ach.cured();
      syncCarried();
    },
    onDrink: () => {
      if (state !== 'alive') return;
      const msg = waterNear() ? drinkFromWater(sim.stream.views, player.uid).message : 'No water here.';
      if (waterNear()) audio.event('drink');
      panel.setMessage(msg);
      prompts.say(msg);
    },
  });
  const syncCarried = (): void => {
    if (state === 'alive') player.loadKg = weightKg(inv, invCtx());
    panel.refresh();
  };

  // ---- Society (E10): talk, recruit, faction board, politics, site effects ----
  const wallet = (): Wallet => ({
    count: (i) => count(inv, i, invCtx()),
    take: (i, n) => { const ok = count(inv, i, invCtx()) >= n && removeItem(inv, i, n, invCtx()) >= n; if (ok) syncCarried(); return ok; },
    give: (i, n) => { const got = add(inv, i, n, invCtx()); syncCarried(); return got; },
  });
  const society = createSocietyAdapter({
    kernel: sim.stream, origin: () => origin, tick: nowTick, playerUid: () => (state === 'alive' ? player.uid : -1), playerTile: playerWorldTile,
    wallet, sites: () => world.sites ?? [], say: (t, ms) => prompts.say(t, ms), ach, spawnCtx,
    onEvent: (e) => {
      if (e.kind === 'reckoning-called') prompts.say('Your faction is holding a Reckoning.', 4000);
      else if (e.kind === 'reckoning-won') prompts.say('The Reckoning is settled. A new leader holds the table.', 4000);
      else if (e.kind === 'coup') prompts.say('A coup! The faction splits.', 4000);
      else if (e.kind === 'succession') prompts.say('The faction has a new leader.', 3500);
    },
    onReveal: () => { for (const st of world.sites ?? []) hearSite(st.id, 0.5, false); },
  });
  const talkPanel = createTalk(ui, society.talk, {
    onClose: () => { if (state === 'alive' && !driving) input.setMode('foot'); },
    onTalk: (uid) => openTalk(uid),
  });
  const boardPanel = createFactionBoard(ui, society.board);
  const openTalk = (uid: number): void => {
    talkPanel.open(uid);
    if (talkPanel.isOpen()) input.setMode('menu');
  };
  const tryTalk = (): void => {
    const c = society.nearest();
    if (c) openTalk(c.uid); else prompts.say('No one is near enough to talk to.', 1500);
  };
  let societyAt = -Infinity;

  const startLife = (kind: SpawnKind, difficulty: Difficulty = 'normal', takeOverUid?: number): boolean => {
    if (state === 'alive') return false;
    const ctx = spawnCtx();
    const tx = Math.floor(player.pos.x / 2), ty = Math.floor(player.pos.z / 2);
    let uid = -1;
    let way: SpawnKind = kind;
    const takeNearest = (): number => {
      const c = listTakeOverCandidates(ctx, tx, ty);
      for (const cand of c) {
        try { takeOver(ctx.views, cand.uid); return cand.uid; } catch { /* try the next */ }
      }
      return -1;
    };
    if (kind === 'fresh') {
      const t = spawnAt ?? freshSpawnTile(ctx, difficulty, lives().length);
      spawnAt = null;
      if (t) uid = spawnFresh(ctx, t.tileX, t.tileY, difficulty);
    } else if (kind === 'kiln') {
      if (!kilnSpawnAvailable(ctx, lastFaction)) prompts.say('No Kiln of yours stands near.', 3000);
      uid = spawnAtKiln(ctx, lastFaction, difficulty);
    } else {
      if (takeOverUid !== undefined) {
        try { takeOver(ctx.views, takeOverUid); uid = takeOverUid; } catch (e) { console.warn('[play] take over failed:', e); }
      } else uid = takeNearest();
    }
    if (uid < 0 && kind !== 'takeover') {
      console.warn(`[play] spawn "${kind}" failed; taking over the nearest gnome`);
      uid = takeNearest();
      way = 'takeover';
    }
    if (uid < 0) { console.warn('[play] no gnome to become'); return false; }

    const views = sim.stream.views;
    const slot = playerSlot(views, uid);
    if (slot < 0) { console.warn('[play] spawned gnome has no slot'); return false; }
    Object.assign(player, newPlayer(uid, views.agX[slot] * 2, views.agY[slot] * 2, 0));
    player.pos.y = heightAt(player.pos.x, player.pos.z);
    bindPlayer(views, uid);
    inv = createInventory();
    searcher = createSearcher();
    searching = false;
    death.reset();
    ach.newLife();
    if (way === 'takeover') ach.tookOver(views.agHp[slot]);
    const faction = views.agSocial[slot] === 2 && views.agGroup[slot] !== 0xffff ? views.agGroup[slot] : -1;
    cur = { uid, name: gnomeName(uid), bornTick: nowTick(), spawn: way, searched: 0, putDown: 0, faction };
    lastFaction = faction;
    needs = readNeeds(views, uid);
    needsAt = performance.now();
    model.object.visible = true;
    input.setMode('foot');
    chaseCam = createChaseCamera(camera); // re-initialises behind the gnome
    snapper.force();
    near.flush(views);
    lotsAt = -Infinity;
    state = 'alive';
    audio.event('respawn');
    syncCarried();
    prompts.say(`You are ${cur.name}.`, 2500);
    return true;
  };

  const openSpawn = (note?: string): void => {
    spawnScreen?.dispose();
    const tx = Math.floor(player.pos.x / 2), ty = Math.floor(player.pos.z / 2);
    state = 'choosing';
    input.setMode('menu');
    spawnScreen = showSpawnScreen(ui, {
      candidates: () => listTakeOverCandidates(spawnCtx(), tx, ty),
      kilnAvailable: () => kilnSpawnAvailable(spawnCtx(), lastFaction),
      note,
      onChoose: (c) => {
        spawnScreen = null;
        if (!startLife(c.kind, c.difficulty, c.takeOverUid)) openSpawn('No gnome could be found there. Choose again.');
      },
    });
  };

  const finishDeath = (): void => {
    const p = pendingDeath;
    if (!p) return;
    pendingDeath = null;
    const risen = riseAsHatless(sim.stream.views, p.uid, p.wasInfected);
    showDeathScreen(ui, { life: p.rec, all: lives(), risen, onContinue: () => openSpawn(epitaph(p.rec)) });
  };

  const die = (info: DeathInfo): void => {
    if (!cur || state !== 'alive') return;
    const views = sim.stream.views;
    const tick = nowTick();
    const slot = playerSlot(views, cur.uid);
    const rec: LifeRecord = {
      uid: cur.uid, name: cur.name, bornTick: cur.bornTick, diedTick: tick, cause: info.cause, folk: 0,
      rank: slot >= 0 ? views.rank[slot] : 0, notes: [], spawn: cur.spawn,
      stats: { searched: cur.searched, putDown: cur.putDown, daysLived: Math.max(0, Math.floor((tick - cur.bornTick) / 1440)) },
    };
    recordLife(rec);
    const uid = cur.uid;
    exitVehicle(true);
    const wasInfected = needs.infection > 0;
    // The kernel does not turn a hp 0 gnome into a corpse by itself (it healed ours back to life): do it here.
    if (slot >= 0 && views.agKind[slot] === 1) { views.agHp[slot] = 0; views.agKind[slot] = 0; }
    unbindPlayer(views, uid);
    audio.event('death');
    state = 'dead';
    player.uid = -1;
    searching = false;
    model.object.visible = false;
    input.setMode('menu');
    panel.refresh();
    prompts.setHint(null);
    prompts.setProgress(null);
    pendingDeath = { rec, uid, wasInfected, at: performance.now(), ticked: false };
    finishDeath();
  };

  // Once a second of kernel time while alive.
  const perSecond = (): void => {
    if (pendingDeath) pendingDeath.ticked = true;
    if (state !== 'alive' || !cur) return;
    tickCarried(inv, useCtx());
    society.step(nowTick());
    { const f = society.myFaction(); if (f >= 0) lastFaction = f; }
    ach.lived(Math.floor((nowTick() - cur.bornTick) / 1440));
    syncCarried();
  };

  // ---- Driving (E8): GTA Casual chassis, vehicles found as wrecks, repaired with mats and run on Black Dew ----
  const driveWorld = (): DriveWorld => ({ heightAt, boxes: allColliders(), tileBlocked, probe: groundProbe });
  const startDriving = (v: Vehicle): void => {
    driving = { v, ch: createChassis(v, driveWorld()) };
    input.setMode('drive');
    CHASE.distance = Math.max(CHASE_FOOT_DISTANCE, 3 + VEHICLE_SPECS[v.kind].radius * 3);
    chaseCam = createChaseCamera(camera); // re-initialises behind the vehicle
    model.object.visible = !VEHICLE_SPECS[v.kind].closed;
    searching = false;
  };
  /** Get out (or, forced, drop out wherever it is: death). Refuses above 6 m/s or with no clear spot. */
  const exitVehicle = (force = false): boolean => {
    if (!driving) return true;
    const { v } = driving;
    if (!force) {
      if (Math.abs(v.speed) > 6) { prompts.say('Too fast to get out.', 1200); return false; }
      if (!dismount(v, player, allColliders(), tileBlocked, heightAt)) { prompts.say('No room to get out.', 1200); return false; }
    } else { v.driver = -1; player.inVehicle = -1; }
    v.speed = 0;
    driving = null;
    CHASE.distance = CHASE_FOOT_DISTANCE;
    chaseCam = createChaseCamera(camera);
    model.object.visible = state === 'alive';
    if (state === 'alive') input.setMode('foot');
    return true;
  };
  const tryBoard = (): void => {
    const v = findMountable(vehicleStore, player);
    if (!v) return;
    const r = interact(v, player, inv, invCtx());
    prompts.say(r.message, 1800);
    syncCarried();
    if (r.kind === 'mounted') startDriving(v);
  };
  const driveFrame = (inp: ReturnType<typeof input.frame>, dt: number, views: KernelViews): void => {
    if (!driving) return;
    const { v, ch } = driving;
    if (inp.enterExit || inp.board) { if (exitVehicle()) return; }
    const dead = v.fuel <= 0 || v.wreck;
    const throttle = dead ? 0 : inp.throttle;
    const ev = stepChassis(v, ch, {
      steer: inp.steer, throttle, brake: inp.brake, handbrake: inp.handbrake ? 1 : 0,
      source: inp.source === 'gamepad' ? 'gamepad' : 'keyboard',
    }, dt, driveWorld());
    if (ev.impact > 0) {
      const lost = crash(v, ev.impact);
      if (ev.impact > 6) { audio.event('hit'); }
      if (lost > 0 && v.wreck) prompts.say('The engine is wrecked.', 2000);
    }
    if (burn(v, dt, throttle)) prompts.say('Out of Black Dew.', 2500);
    engineNoise(v, views, dt);
    const seat = seatWorld(v);
    player.pos.x = seat.x; player.pos.y = seat.y; player.pos.z = seat.z;
    player.yaw = v.yaw;
    player.vel.x = Math.sin(v.yaw) * v.speed; player.vel.z = Math.cos(v.yaw) * v.speed;
    player.speed = Math.abs(v.speed);
  };

  const nearestSpot = (radius = 1.5): SearchSpot | null =>
    findSearchSpot(lots, player.pos.x / 2, player.pos.z / 2, radius); // streamer lots are window-local tiles, not world tiles

  // Life actions of one frame: search, drink, fight, death.
  const lifeFrame = (inp: ReturnType<typeof input.frame>, dt: number, now: number, views: KernelViews, useConsumed = false): void => {
    if (state !== 'alive' || !cur) return;
    if (driving) {
      prompts.setHint(null);
      prompts.setProgress(null);
      searching = false;
      const info = death.check(views, player.uid);
      if (info) die(info);
      return;
    }
    const ctx = { views, uid: player.uid };
    const spot = nearestSpot();
    const moving = player.speed > 1;
    if (useConsumed) { searching = false; eNeedsRelease = eHeld; }
    const useKey = inp.use && !useConsumed;
    if (useKey && spot) searching = true;
    if (!spot || moving || inp.attack || testHold.attack) searching = false;
    if (useKey && !spot) {
      if (waterNear()) prompts.say(drinkFromWater(views, player.uid).message);
    }
    const holding = !useConsumed && (searching || (eHeld && !eNeedsRelease));
    const s = searcher.update(dt, holding, spot);
    if (s.done && s.spot) {
      searching = false;
      eNeedsRelease = true;
      const sp = s.spot;
      const found = searchAt(views, sp.tileX, sp.tileY, sp.room);
      const parts: string[] = [];
      let left = false;
      for (const item of Object.keys(found) as ItemId[]) {
        const want = found[item] ?? 0;
        if (want <= 0) continue;
        const got = add(inv, item, want, ctx);
        if (got > 0) parts.push(`${got} ${ITEM_INFO[item].name}`);
        if (got < want) left = true;
      }
      cur.searched++;
      audio.event('loot');
      prompts.say(parts.length ? `Found: ${parts.join(', ')}${left ? ' (bag full)' : ''}` : left ? 'Too heavy to carry more.' : 'Nothing here.');
      syncCarried();
    }
    prompts.setProgress(s.progress);
    if (s.progress > 0) prompts.setHint('Searching...');
    else if (spot) prompts.setHint(`${coarse ? 'Tap Use' : 'Hold E'} to search the ${spot.room}`);
    else if (waterNear()) prompts.setHint(coarse ? 'Tap Use to drink' : 'Press E to drink');
    else {
      const mv = findMountable(vehicleStore, player);
      const sh = scripts.hint();
      prompts.setHint(mv ? mountPrompt(mv, inv, ctx, coarse) : sh ? sh + (coarse ? ' (tap Use)' : ' (press E)') : null);
    }

    if (inp.attack || testHold.attack) {
      const weapon = count(inv, 'gear', ctx) > 0 ? 'tool' : 'fist';
      const r = fighter.swing(views, sim.stream.activeAgents, player, weapon, now / 1000);
      if (r) {
        audio.event(r.hit ? 'hit' : 'swing');
        if (r.hit) fightUntil = performance.now() + 6000;
        if (r.killed) {
          prompts.say(r.targetKind === 2 ? 'Put down' : 'Down', 1200);
          if (r.targetKind === 2) {
            cur.putDown++;
            if (r.targetSub === 2) ach.putDownAlpha(); // ZOM_ALPHA
          }
        } else prompts.say(r.hit ? 'Hit' : 'Miss', 700);
      }
    }

    const info = death.check(views, player.uid);
    if (info) die(info);
  };

  const frame = (): void => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const views: KernelViews = sim.stream.views;

    const inp0 = input.frame();
    if (inp0.map && state === 'alive') { if (crudeMap.isOpen()) crudeMap.hide(); else openMap(); }
    const mapOpen = crudeMap.isOpen();
    // While the map or a note is open: no attack, no use.
    const inp = mapOpen || noteReader.isOpen() ? { ...inp0, attack: false, use: false } : inp0;
    refreshColliders();
    useNow = inp.use;
    let useConsumed = false;
    guard('site-scripts', () => { useConsumed = scripts.step(dt).consumedUse; });

    // Walk: weighted movement, then collisions, then the kernel sees where we are. Driving replaces it (E8).
    guard('move', () => {
      if (state !== 'alive') return;
      if (driving) { driveFrame(inp, dt, views); return; }
      if (inp.enterExit || inp.board) tryBoard();
      if (driving) return;
      stepMove(player, inp, dt, ground, camYaw);
      resolve(player, allColliders(), tileBlocked);
    });
    guard('player-agent', () => { if (player.uid >= 0) writePlayer(views, player, origin.x, origin.y); });

    // Kernel clock, 1 Hz.
    acc += dt * speed;
    let steps = 0;
    while (acc >= 1 && steps < 3) {
      acc -= 1; steps++;
      guard('kernel', () => { sim.step(1); streamer.onTicks(sim.readStats().tick); perSecond(); });
    }
    if (acc > 3) acc = 0;

    // Stream the window around the player; rebase scene positions when it shifts.
    guard('streamer', () => {
      let wtx = origin.x + player.pos.x / 2, wty = origin.y + player.pos.z / 2;
      if (anchor) { wtx = anchor.x; wty = anchor.y; } // the start window holds no settlement: walk the window to one first
      const res = streamer.update(wtx, wty);
      if (anchor && res !== 'shifted') {
        const lx = anchor.x - origin.x, ly = anchor.y - origin.y;
        if ((res === 'idle' || res === 'prefetch') && lx >= 0 && lx < 2048 && ly >= 0 && ly < 2048) { // idle = the window will not move further (also true at a world edge)
          player.pos.x = lx * 2; player.pos.z = ly * 2;
          player.pos.y = heightAt(player.pos.x, player.pos.z);
          anchor = null;
          lotsAt = -Infinity;
          const done = anchorDone; anchorDone = null;
          if (done) done(); else afterAnchor();
        }
      }
      if (res === 'shifted') {
        const o = sessionOrigin(session);
        player.pos.x += (origin.x - o.x) * 2; player.pos.z += (origin.y - o.y) * 2;
        vehicleStore.rebase((origin.x - o.x) * 2, (origin.y - o.y) * 2);
        origin = o;
        lotsAt = -Infinity;
        near.flush(sim.stream.views);
        snapper.force();
      }
    });

    const center: Vec3 = { x: player.pos.x, y: player.pos.y, z: player.pos.z };
    guard('terrain', () => terrain.update(center, views, origin.x, origin.y));
    guard('lots', () => {
      const key = origin.x + ',' + origin.y;
      if (key !== lotsOrigin || now - lotsAt > 3000) {
        streamer.prefetchWindow(); // the start window has no cached chunks (and so no lots) until asked for
        lots = streamer.windowView().lots; lotsAt = now; lotsOrigin = key;
      }
    });
    guard('buildings', () => buildings.update(center, lots, origin.x, origin.y));
    guard('sites', () => sites.update(center, origin.x, origin.y));
    guard('society', () => {
      if (now - societyAt < 250) return;
      societyAt = now;
      if (talkPanel.isOpen()) talkPanel.refresh();
      const n = state === 'alive' && !driving && !talkPanel.isOpen() ? society.nearest() : null;
      talkPanel.setNearby(n ? n.uid : null, n ? n.name : undefined);
    });
    guard('map-ink', () => {
      if (state === 'alive' && now - inkAt > 2000) { inkAt = now; const t = playerWorldTile(); inkAround(knowledge, Math.floor(t.x), Math.floor(t.y), 500); }
      if (now - saveAt > 20000) {
        saveAt = now; saveKnowledge();
        try { localStorage.setItem(SITES_KEY, JSON.stringify(scripts.state())); } catch { /* storage unavailable */ }
      }
    });
    guard('vehicles', () => {
      if (lots.length && lots !== vehicleLots) { vehicleLots = lots; vehicleStore.sync(lots, origin.x, origin.y, seed, allColliders()); }
      vehiclesView.update(vehicleStore.list(), { x: player.pos.x, z: player.pos.z }, 400, dt);
    });
    guard('nature', () => nature.update(center, views, origin.x, origin.y));

    // Near tier: agents around us are steered at 30 Hz.
    let nearSnaps: AgentSnap[] = [];
    guard('near', () => {
      nearSnaps = near.step(dt, state === 'alive' ? [player] : [], views, origin.x, origin.y, {
        boxes: allColliders(), tileBlocked, activeCount: sim.stream.activeAgents,
        onBite: (zUid, p) => {
          const r = applyBite(sim.stream.views, p.uid, zUid);
          audio.event('bite'); fightUntil = performance.now() + 6000;
          prompts.bite();
          prompts.say(r.infected ? 'Bitten. The moss is in you.' : 'Ouch!', 1500);
        },
      });
    });
    guard('life', () => {
      lifeFrame(inp, dt, now, views, useConsumed);
      if (pendingDeath && (pendingDeath.ticked || now - pendingDeath.at > 2500)) finishDeath();
    });

    // The player's own gnome.
    guard('avatar', () => {
      gPose.position.set(player.pos.x, player.pos.y, player.pos.z);
      gPose.velocity.set(player.vel.x, 0, player.vel.z);
      gPose.facing = player.yaw;
      model.update(gPose, dt);
      if (driving) {
        model.object.position.y -= 0.22; // seated: the legs sink into the seat
        model.object.scale.y = 1;
        return;
      }
      const fx = Math.sin(player.yaw), fz = Math.cos(player.yaw);
      const slope = (heightAt(player.pos.x + fx * 0.6, player.pos.z + fz * 0.6) - heightAt(player.pos.x, player.pos.z)) / 0.6;
      loco.update({ speed: player.speed, load01: Math.min(1, player.loadKg / MOVE.loadKgMax), slope, turnRate: player.turnRate, groundY: heightAt(player.pos.x, player.pos.z) }, dt);
      if (player.stumbleT > 0 && !loco.stumbling) loco.stumble();
      model.object.scale.y = player.stance === 'crouch' ? 0.82 : 1;
    });

    guard('chase-camera', () => {
      chaseCam.update(center, player.yaw, inp, dt, allColliders(), heightAt);
      guard('occlusion', () => {
        const px = (driving ? driving.v.x : player.pos.x), pz = (driving ? driving.v.z : player.pos.z);
        nature.setOcclusion(
          state === 'choosing' ? null : { x: camera.position.x, y: camera.position.y, z: camera.position.z },
          state === 'choosing' ? null : { x: px, y: player.pos.y + 1, z: pz },
        );
      });
      // Stick directions are relative to where the camera looks (horizontal part of its view direction).
      camera.getWorldDirection(camPos);
      if (camPos.x * camPos.x + camPos.z * camPos.z > 1e-4) camYaw = Math.atan2(camPos.x, camPos.z);
    });

    guard('agents', () => {
      const far = snapper.get(now / 1000, views, sim.stream.activeAgents, player.pos.x, player.pos.z, WORLD3D.viewM);
      nearUids.clear();
      for (const s of nearSnaps) nearUids.add(s.uid);
      merged.length = 0;
      for (const s of far) if (s.uid !== player.uid && !nearUids.has(s.uid) && s.ctrl !== 2) merged.push(s);
      for (const s of nearSnaps) merged.push(s);
      agents.update(merged, dt, camera);
    });
    guard('hud', () => {
      if (now - needsAt > 250 && player.uid >= 0) { needs = readNeeds(views, player.uid); needsAt = now; }
      hud.update(needs, session.clock(), camYaw);
      driveHud.update(driving ? { name: VEHICLE_SPECS[driving.v.kind].name, speed: driving.v.speed, fuel: driving.v.fuel, hp: driving.v.hp } : null);
    });
    guard('sky', () => {
      const clock0 = session.clock();
      const clock = hourQ !== null ? { ...clock0, hour: hourQ } : clock0; // ?hour=N pins the time of day (tests)
      const w = weatherQ === 'fog' ? { weather: 'fog' as const, fog01: 1 } : weatherAt(seed, clock);
      sky.update(clock, w.weather, w.fog01);
      const sd = sunDirection(clock.hour, clock.season);
      const night01 = Math.min(1, Math.max(0, 1 - (sd.y + 0.1) * 4));
      guard('lights', () => {
        lights.setCarried(state === 'alive' && inv.torchLit > 0 ? { x: player.pos.x, y: player.pos.y + 1.1, z: player.pos.z } : null);
        const key = origin.x + ',' + origin.y + ',' + lots.length;
        if (key !== lanternKey) {
          lanternKey = key;
          const spots = lanternSpots(lots, origin.x, origin.y);
          const keep = new Set(spots.map((sp) => sp.id));
          for (const id of lanternIds) if (!keep.has(id)) { lights.remove(id); lanternIds.delete(id); }
          for (const sp of spots) { lights.add(sp); lanternIds.add(sp.id); }
        }
        lights.update(dt, { night01, camera: { x: camera.position.x, y: camera.position.y, z: camera.position.z }, originX: origin.x, originY: origin.y, tick: nowTick() });
      });
      guard('audio', () => {
        if (clock.hour >= 20 && lastHour >= 0 && lastHour < 20) audio.event('dusk');
        if (clock.hour >= 6 && clock.hour < 7 && lastHour >= 0 && lastHour < 6) audio.event('dawn');
        lastHour = clock.hour;
        if (state === 'alive' && player.speed > 1 && !driving) {
          stepAcc += player.speed * dt;
          if (stepAcc > 1.8) { stepAcc = 0; audio.event('step', playerNoiseRadius(player)); }
        }
        if (now - audioAt > 250) {
          audioAt = now;
          const px = player.pos.x, pz = player.pos.z;
          const horde = scanHorde(views, sim.stream.activeAgents, px, pz);
          const tx = Math.floor(px / 2), ty = Math.floor(pz / 2);
          const tile = tx >= 0 && ty >= 0 && tx < 2048 && ty < 2048 ? views.tile[ty * 2048 + tx] : T.GRASS;
          const biome: BiomeId = tile === T.WATER || tile === T.BEACH ? 'water' : tile === T.SWAMP ? 'swamp' : tile === T.FOREST || tile === T.TREE ? 'forest'
            : tile === T.HILL ? 'hills' : tile === T.MOUNTAIN ? 'mountain'
            : tile === T.ROAD || tile === T.TOWN || tile === T.CITY || tile === T.STREET || tile === T.BUILDING || tile === T.INDUSTRIAL || tile === T.FARM ? 'town' : 'grass';
          audioState = director.step({
            horde, hour: clock.hour, weather: w.weather, fog01: w.fog01, hp: needs.hp, infection: needs.infection,
            hunted: horde.nearestM < 12 && state === 'alive', biome, region: '', traits: [],
            panelOpen: panel.isOpen(), menu: state !== 'alive', fightRecent: now < fightUntil,
          }, 0.25);
        }
        audio.update(audioState, dt);
      });
    });
    guard('render', () => renderer.render(scene, camera));

    if (++frames === 1) {
      const marker = document.createElement('div');
      marker.id = 'play-ready';
      marker.textContent = 'GnomeZ 3 play-ready';
      marker.style.cssText = 'position:fixed;left:calc(12px + env(safe-area-inset-left,0px));top:calc(12px + env(safe-area-inset-top,0px));font:600 13px ui-sans-serif,system-ui,sans-serif;color:#fff;opacity:.8;pointer-events:none';
      ui.appendChild(marker);
    }
  };

  window.__gz3 = {
    session, scene, camera, renderer, player, input, near, views: () => sim.stream.views, colliders: () => allColliders(), heightAt,
    state: () => state,
    holdAttack: (on) => { testHold.attack = on; },
    get inv() { return inv; },
    life: () => cur,
    startLife: (kind, difficulty, takeOverUid) => { spawnScreen?.dispose(); spawnScreen = null; return startLife(kind, difficulty, takeOverUid); },
    killPlayer: () => { const v = sim.stream.views; const sl = playerSlot(v, player.uid); if (sl >= 0) v.agHp[sl] = 0; },
    giveItem: (item, n) => add(inv, item, n, invCtx()),
    teleport: (sx, sz) => {
      player.pos.x = sx; player.pos.z = sz; player.pos.y = heightAt(sx, sz);
      const v = sim.stream.views; const sl = playerSlot(v, player.uid);
      if (sl >= 0) { v.agX[sl] = sx / 2; v.agY[sl] = sz / 2; }
    },
    vehicles: () => vehicleStore.list(),
    driving: () => driving?.v ?? null,
    spawnVehicle: (kind, ahead = 4, o = {}) => {
      const x = player.pos.x + Math.sin(player.yaw) * ahead, z = player.pos.z + Math.cos(player.yaw) * ahead;
      const v = makeVehicle(1_000_000_000 + vehicleStore.list().length, kind, x, z, player.yaw + Math.PI / 2, { wreck: o.wreck, fuel: o.fuel ?? 1, y: heightAt(x, z) });
      vehicleStore.add(v);
      return v;
    },
    sites: () => {
      const owners = siteOwners(sim.stream.views);
      const t = playerWorldTile();
      return (world.sites ?? []).map((st) => ({
        id: st.id, tileX: st.tileX, tileY: st.tileY, rot: st.rot, owner: owners[st.id] ?? -1, distTiles: Math.hypot(st.tileX - t.x, st.tileY - t.y),
      }));
    },
    gotoSite: (id) => new Promise<void>((resolveP, rejectP) => {
      const st = (world.sites ?? []).find((x) => x.id === id);
      if (!st) { rejectP(new Error('no such site: ' + id)); return; }
      // A bound player agent would be refused by the streamer when the window moves: let it go first, and start a fresh life at the site.
      if (state === 'alive') { exitVehicle(true); unbindPlayer(sim.stream.views, player.uid); player.uid = -1; model.object.visible = false; state = 'dead'; near.flush(sim.stream.views); }
      anchorDone = () => {
        // 40 tiles out on the entrance side (rot 0 = north, 1 = east, 2 = south, 3 = west), facing the site.
        const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
        const [dx, dy] = dirs[st.rot] ?? [0, 1];
        const wx = st.tileX + dx * 40, wy = st.tileY + dy * 40;
        spawnAt = { tileX: Math.round(wx - origin.x), tileY: Math.round(wy - origin.y) };
        startLife('fresh', 'normal');
        player.yaw = Math.atan2(-dx, -dy);
        chaseCam = createChaseCamera(camera);
        lotsAt = -Infinity;
        resolveP();
      };
      anchor = { x: st.tileX, y: st.tileY };
    }),
    claimSite: (id, faction) => {
      const st = (world.sites ?? []).find((x) => x.id === id);
      if (!st) return false;
      const ok = claimSite(sim.stream, id, faction, origin.x, origin.y, st.tileX, st.tileY);
      if (ok) lastFaction = faction;
      return ok;
    },
    factionFood: (faction) => sim.stream.views.facFood[faction] ?? 0,
    knowledge: () => knowledge,
    scripts: () => scripts.state(),
    openMap,
    hearRumour: (id, qv) => hearSite(id, qv, true),
    society: () => society,
    openBoard: () => boardPanel.open(),
    openTalk: (uid) => openTalk(uid),
    spawnNpcs: (n) => {
      const c = spawnCtx(); const out: number[] = [];
      const tx = Math.floor(player.pos.x / 2), ty = Math.floor(player.pos.z / 2);
      for (let i = 0; i < n; i++) {
        const a = i * 1.3;
        const uid = spawnFresh(c, tx + Math.round(Math.cos(a) * (3 + i)), ty + Math.round(Math.sin(a) * (3 + i)), 'normal');
        if (uid > 0) out.push(uid);
      }
      return out;
    },
    nearestSearchSpot: () => {
      const sp = nearestSpot(40);
      return sp ? { ...sp, sceneX: (sp.tileX + 0.5) * 2, sceneZ: (sp.tileY + 0.5) * 2 } : null;
    },
  };
  const afterAnchor = (): void => {
    prompts.say('', 1);
    const kind = q.get('spawn');
    const dq = q.get('difficulty');
    const diff: Difficulty = dq === 'easy' || dq === 'hard' ? dq : 'normal';
    if (kind === 'fresh' || kind === 'takeover' || kind === 'kiln') {
      if (!startLife(kind, diff)) openSpawn('No gnome could be found. Choose again.');
    } else openSpawn();
  };
  {
    const a = spawnAnchor(world, { x: origin.x + s0.x / 2, y: origin.y + s0.z / 2 });
    if (a) { anchor = a; prompts.say('Choosing a spawn...', 600000); } else afterAnchor();
  }
  renderer.setAnimationLoop(frame);
  addEventListener('pagehide', () => {
    renderer.setAnimationLoop(null);
    removeEventListener('resize', resize);
    input.dispose();
    hud.dispose();
    driveHud.dispose();
    vehiclesView.dispose();
    audio.dispose();
    lights.dispose();
    panel.dispose();
    talkPanel.dispose(); boardPanel.dispose();
    sites.dispose(); crudeMap.dispose(); radioPanel.dispose(); noteReader.dispose();
    removeEventListener('keydown', onMapKey);
    prompts.dispose();
    removeEventListener('keydown', onKeyDown);
    removeEventListener('keyup', onKeyUp);
    for (const m of [terrain, buildings, nature, agents]) guard('dispose', () => m.dispose());
    renderer.dispose();
  });
}
