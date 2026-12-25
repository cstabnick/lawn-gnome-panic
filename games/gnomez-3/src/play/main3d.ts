// The 3D play loop (E4.8, E5 on foot): session, view modules, kernel clock at 1 Hz, the player on foot (input, weighted
// movement, collisions, chase camera), the near tier and the HUD.
// Scene space is window-local metres (X = localTileX * 2, Z = localTileY * 2); PlayerState.pos is in that space.
import * as THREE from 'three';
import { createGnomeModel, createLocomotion, getMyGnome, GNORMAN_LOOK, loadMyGnome } from '@lawn/gnome';
import { MOVE, WORLD3D } from '../config';
import { createInput } from '../game/input';
import { knockPlayer, stepMove } from '../game/move';
import { createTileBlocked, resolve } from '../game/collide';
import { bindPlayer, playerSlot, readNeeds, unbindPlayer, writePlayer, type Needs } from '../game/playerAgent';
import { applyBite, blastAt, createMoveFighter, strike, type StrikeHit } from '../game/combat';
import { bodyBlast, hearOf, isLost, moveMul, moveOf, readBody, speakOf } from '../game/body';
import { PART_EAR_L, PART_EAR_R, PART_EYE_L, PART_EYE_R, PART_LOST, PART_NAMES } from '../game/bodyParts';
import { createBodyHud } from '../ui/bodyHud';
import { equippedWeapon, newArsenal, type Arsenal } from '../game/arsenal';
import { createArsenalPanel } from '../ui/arsenalPanel';
import { createAnimPlayer } from '../view/animPlayer';
import { mountWeapon } from '../view/heldWeapon';
import { createCombatFx } from '../view/combatFx';
import { CLIPS } from '../combat/anims';
import type { AttachmentId, ReactionId, ResolvedMove, WeaponId } from '../combat/types';
import { ATTACHMENT_IDS, WEAPON_IDS } from '../combat/types';
import { KIND_ZOMBIE } from '../world/stream/types';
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
import { shapeInfo } from '../world/shape';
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
import { createFurniture } from '../view/furniture';
import { createLandProps } from '../view/landProps';
import { createWayfinder } from '../ui/wayfinder';
import { golfCourse, placeAt, type LandUse } from '../world/landuse';
import { createChaseCamera, CHASE } from '../view/camera';
import { createLook, lookFromQuery } from '../view/look';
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
import { createSnapper, snapAgents } from './snaps';
import { joinRoom, createGuestLink } from '../net/client';
import { createNetHost } from '../net/host';
import { createSeatRuntime } from '../net/seats';
import { createWindowManager } from '../sim/windows';
import { createRemotePlayersView } from '../view/remotePlayers';
import { createWorldSaver } from '../game/save';
import { createOnlineButton, showOnlineMenu } from '../ui/onlineMenu';
import { vehicleFromWire, vehicleToWire, worldToSnap } from '../net/codec';
import { NETCFG, GZ_PROTOCOL, type EventWire, type GuestLink, type OnlineRole, type PlayerWire, type PoseWire, type RoomJoin, type StanceCode, type VehicleWire, type WorldInfo } from '../net/protocol';
import type { HostWindowView, NetHost, OnlineMenu, PlayerPoint, PrimaryWindow, SeatEnv, SeatRuntime, SeatSave, WindowManager, WindowStats, WorldSaveData } from '../net/api';
import type { Session } from './session';
import type { VehicleStore } from '../game/vehicles';
import type { WorldClock } from '../game/types';
import { createWarp, type Warp } from '../sim/warp';
import { mountWatch, type WatchHandle } from '../watch';
import { showChronicle, type ChronicleScreen } from '../ui/chronicle';
import { catchUp, elapsedTicks } from '../sim/catchup';
import { createVotePanel, type VotePanel } from '../ui/votePanel';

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
      /** World revamp 2 test hook: start a fresh life at WORLD tile (wx, wy), walking the window there first. */
      gotoTile: (wx: number, wy: number) => Promise<void>;
      /** World revamp 2 test hook: the nearest area with this land use (golf: its first tee), as a WORLD tile, or null. */
      findUse: (use: LandUse) => { x: number; y: number; name: string } | null;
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
      /** Body parts test hooks: blast around the player's window tile (radius 3); returns agents touched. */
      blast: (strength: number) => number;
      /** The player's own 16 body-part plane values (null when not in the world). */
      body: () => number[] | null;
      /** Test helper: n fresh gnomes in a ring around the player (uids). */
      spawnNpcs: (n: number) => number[];
      /** E11 test hooks. */
      role: OnlineRole;
      online: {
        code: string | null; myId: number; link: GuestLink | null; manager: WindowManager | null; netHost: NetHost | null;
        primarySeats: SeatRuntime | null; stats: () => WindowStats[]; roster: () => unknown[];
      };
      weather: () => { weather: string; fog01: number; hour: number; tick: number };
      tick: () => number;
      teleportWorld: (wx: number, wz: number) => Promise<void>;
      playerWorld: () => { x: number; y: number; z: number; uid: number; alive: boolean };
      remoteCount: () => number;
      saveNow: () => Promise<boolean>;
      /** E12 test hooks. */
      watch: () => void;
      unwatch: () => void;
      warp: () => Warp;
      watching: () => boolean;
      chronicle: () => void;
      /** Weapon-system test hooks. */
      combat: () => { weapon: WeaponId; attachments: AttachmentId[]; playing: string | null; arsenal: Arsenal };
      equip: (id: WeaponId, attachments?: AttachmentId[]) => void;
    };
  }
}

const SHAPES: ShapePreset[] = ['peninsula', 'fenced-basin', 'island', 'coast-and-fence'];
const STANCE_CODES = ['walk', 'jog', 'sprint', 'crouch'] as const;
const stanceCode = (s: PlayerState['stance']): StanceCode => Math.max(0, STANCE_CODES.indexOf(s)) as StanceCode;

/** The vehicle list of a guest: whatever the host last sent (no wrecks are generated locally). */
function createGuestVehicleStore(): VehicleStore & { replace(list: Vehicle[]): void } {
  const byId = new Map<number, Vehicle>();
  return {
    list: () => Array.from(byId.values()),
    get: (id) => byId.get(id),
    add: (v) => { byId.set(v.id, v); },
    sync: () => { /* the host owns the vehicles */ },
    rebase: (dx, dz) => { for (const v of byId.values()) { v.x += dx; v.z += dz; } },
    nearest(x, z, maxM) {
      let best: Vehicle | null = null, bestD = Infinity;
      for (const v of byId.values()) {
        if (v.driver >= 0) continue;
        const d = (v.x - x) * (v.x - x) + (v.z - z) * (v.z - z);
        if (d <= maxM * maxM && d < bestD) { bestD = d; best = v; }
      }
      return best;
    },
    /** Keep the objects of vehicles that stay (the view and the driven chassis hold them), drop the ones that vanished. */
    replace(list) {
      const keep = new Set(list.map((v) => v.id));
      for (const id of Array.from(byId.keys())) if (!keep.has(id)) byId.delete(id);
      for (const v of list) {
        const old = byId.get(v.id);
        if (old) Object.assign(old, v); else byId.set(v.id, v);
      }
    },
  };
}

export async function startPlay(): Promise<void> {
  const app = document.getElementById('app');
  const ui = document.getElementById('ui');
  if (!app || !ui) throw new Error('Missing #app or #ui element');
  const watchCanvas = document.getElementById('game');
  if (watchCanvas) watchCanvas.style.display = 'none';
  try { await loadMyGnome(); } catch { /* no custom gnome: fall back */ }

  const q = new URLSearchParams(location.search);
  let seed = Number(q.get('seed') ?? 1337) || 1337;
  const shapeParam = q.get('shape') as ShapePreset | null;
  let preset: ShapePreset = shapeParam && SHAPES.includes(shapeParam) ? shapeParam : 'fenced-basin';
  const speed = Math.max(0, Number(q.get('speed') ?? 1)) || 1;
  let hourPin: number | null = q.get('hour') !== null && Number.isFinite(Number(q.get('hour'))) ? Number(q.get('hour')) : null;
  let weatherForce: 'fog' | null = q.get('weather') === 'fog' ? 'fog' : null;

  // E11 role: solo (default), guest (?online=join&room=CODE), host (solo + Online > Host, or ?online=resume&room=CODE).
  const onlineQ = q.get('online');
  const roomQ = (q.get('room') ?? '').trim().toUpperCase();
  let role: OnlineRole = onlineQ === 'join' && roomQ ? 'guest' : 'solo';
  const guest = role === 'guest';
  const wantResume = onlineQ === 'resume' && roomQ !== '';
  const saver = createWorldSaver();
  const myName = (): string => getMyGnome()?.name || 'Gnome';
  const myCharacter = (): string => getMyGnome()?.code ?? '';
  let link: GuestLink | null = null;
  let guestJoin: RoomJoin | null = null;
  let resumeData: WorldSaveData | null = null;

  const lookQ = lookFromQuery(q);
  // The toon look draws on a coarse art-pixel grid, so MSAA on the canvas would be wasted work.
  const renderer = new THREE.WebGLRenderer({ antialias: lookQ.name === 'plain' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const screenLook = createLook(renderer, lookQ);
  app.appendChild(renderer.domElement);
  renderer.domElement.style.cssText = 'display:block;width:100vw;height:100vh;touch-action:none';
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9ab4c8);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, 1500);
  const resize = (): void => {
    renderer.setSize(innerWidth, innerHeight);
    screenLook.resize();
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

  const failLoading = (msg: string): never => {
    loading.textContent = msg + ' ';
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Back to solo';
    b.style.cssText = 'min-width:44px;min-height:44px;margin-top:10px;padding:8px 14px;font:600 15px ui-sans-serif,system-ui,sans-serif;pointer-events:auto';
    b.onclick = () => { location.href = location.pathname; };
    loading.appendChild(document.createElement('br'));
    loading.appendChild(b);
    throw new Error(msg);
  };
  let regionsOverride: number | undefined;
  let sessionOpts: { storeBytes?: Uint8Array; tickBase?: number } | undefined;
  if (guest) {
    loading.textContent = 'Joining...';
    try {
      guestJoin = await joinRoom(roomQ, myName(), myCharacter());
      link = await createGuestLink(guestJoin);
      for (let i = 0; i < 150 && !link.world() && link.status !== 'lost' && link.status !== 'ended'; i++) await new Promise((r) => setTimeout(r, 100));
    } catch (e) { failLoading('Could not join: ' + (e instanceof Error ? e.message : String(e))); }
    const w = link?.world();
    if (!link || !w) { link?.dispose(); failLoading('The host did not answer.'); return; }
    if (w.protocol !== GZ_PROTOCOL) { link.dispose(); failLoading('The host runs a different version of the game.'); return; }
    seed = w.seed; preset = w.preset; regionsOverride = w.regions;
    hourPin = w.hourPin; weatherForce = w.weatherForce;
  } else if (wantResume) {
    resumeData = await saver.load(roomQ).catch(() => null);
    if (!resumeData) { failLoading(`No saved world for room ${roomQ}.`); return; }
    seed = resumeData.seed; preset = resumeData.preset; regionsOverride = resumeData.regions;
    sessionOpts = { storeBytes: resumeData.store, tickBase: resumeData.tick };
  }
  let awayNote = '';

  let session: Session;
  try {
    session = await createSession(seed, preset, regionsOverride, sessionOpts);
  } catch (e) {
    loading.textContent = 'Could not build the world: ' + String(e);
    throw e;
  }
  if (sessionOpts?.storeBytes) {
    // A resumed world starts with an EMPTY (parked) window over the loaded store: put it round the host's saved spot.
    const rp = resumeData?.hostPos ?? null;
    const side = session.shared.regions * 2;
    const st = shapeInfo(session.sim.openWorld?.world.spec as Parameters<typeof shapeInfo>[0])?.start;
    const tx = rp ? rp.wx / 2 : st ? st.x : 1024, ty = rp ? rp.wz / 2 : st ? st.y : 1024;
    const cx0 = Math.min(Math.max(0, Math.floor((tx - 512) / 1024)), side - 2), cy0 = Math.min(Math.max(0, Math.floor((ty - 512) / 1024)), side - 2);
    // E12.8: the world moved on while the host was away (solo room: no guests exist yet). ?catchup=0 turns it off.
    const away = resumeData ? elapsedTicks(resumeData.savedAt, Date.now()) : 0;
    if (resumeData && q.get('catchup') !== '0' && away >= 1440) {
      const ow = session.sim.openWorld;
      if (ow) {
        const totalDays = Math.min(14, Math.max(1, Math.floor(away / 1440)));
        loading.textContent = `The world moved on without you... day 0 of ${totalDays}`;
        try {
          const res = await catchUp({
            store: session.shared.store, world: ow.world, regions: session.shared.regions,
            fromTick: resumeData.tick, toTick: resumeData.tick + away, maxDays: 14,
            onProgress: (p) => { loading.textContent = `The world moved on without you... day ${Math.min(totalDays, Math.floor(p * totalDays))} of ${totalDays}`; },
          });
          session.sim.stream.setTick(resumeData.tick + res.ticks);
          awayNote = `${res.days.toFixed(1)} days passed while you were away.`;
        } catch (e) { console.warn('[play] catch-up failed:', e); }
      }
    }
    loading.textContent = 'Opening the saved world...';
    let placed = false;
    for (let i = 0; i < 1200 && !placed; i++) {
      const r = session.streamer.relocate(cx0, cy0);
      if (r === 'ok') placed = true;
      else if (r === 'conflict') break;
      else await new Promise((res) => setTimeout(res, 250));
    }
    if (!placed) { failLoading('Could not open the saved world.'); return; }
  }
  loading.remove();
  const { sim, streamer } = session;
  streamer.prefetchWindow(); // start generating the window's chunks (lots, buildings) in the background

  const terrain = createTerrain(scene, sim.openWorld?.world);
  const heightAt = (x: number, z: number): number => terrain.heightAt(x, z);
  const buildings = createBuildings(scene, heightAt);
  const furniture = createFurniture(scene, heightAt);
  const nature = createNature(scene, heightAt, seed, sim.openWorld?.world);
  const landProps = sim.openWorld ? createLandProps(scene, sim.openWorld.world, heightAt) : null;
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
  const bodyHud = createBodyHud(ui);
  const driveHud = createDriveHud(ui);
  const guestVehicles = guest ? createGuestVehicleStore() : null;
  const vehicleStore: VehicleStore = guestVehicles ?? createVehicleStore();
  const remotePlayersView = createRemotePlayersView(scene, heightAt);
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
  /** World tick = kernel tick + tickBase (tickBase is the saved tick of a resumed world, or the host's tick for a guest). */
  const worldTick = (): number => sim.readStats().tick + session.tickBase;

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
  let arsenal: Arsenal = newArsenal();
  let weapon = equippedWeapon(arsenal);
  const animP = createAnimPlayer(model);
  let held = mountWeapon(model, weapon);
  const fx = createCombatFx(scene);
  const tipVec = new THREE.Vector3();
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
  let bodyAt = -Infinity;
  const merged: AgentSnap[] = [];
  const nearUids = new Set<number>();
  const camPos = new THREE.Vector3();
  const tileBlocked = createTileBlocked(views0);

  // ---- Life: 'choosing' -> 'alive' -> 'dead' -> 'choosing' -------------------------------------------------------
  let state: 'choosing' | 'alive' | 'dead' = 'choosing';
  let inv: Inventory = createInventory();
  let searcher = createSearcher();
  const moveFighter = createMoveFighter();
  let curMove: ResolvedMove | null = null;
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
    if (e.code === 'KeyT' && !guest && state === 'alive' && !driving && !talkPanel.isOpen()) tryTalk();
  };
  const onKeyUp = (e: KeyboardEvent): void => { if (e.code === 'KeyE') { eHeld = false; eNeedsRelease = false; } };
  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', onKeyUp);

  const world = sim.openWorld?.world;
  if (!world) throw new Error('[play] the sim has no open world');
  const nowTick = (): number => sim.readStats().tick;
  const wayfinder = createWayfinder(ui, world, seed);
  let wayAt = -Infinity;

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
    playerActive: () => !guest && state === 'alive' && !driving && !crudeMap.isOpen() && !noteReader.isOpen() && !panel.isOpen() && !talkPanel.isOpen() && !arsenalPanel.isOpen(),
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
  const refreshColliders = (): void => { boxes = [...buildings.colliders(), ...furniture.colliders(), ...sites.colliders()]; };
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
      const youInv = guest ? link?.you()?.inv ?? {} : null;
      for (const item of Object.keys(ITEM_INFO) as ItemId[]) {
        const n = youInv ? youInv[item] ?? 0 : count(inv, item, ctx);
        if (n > 0) out.push({ item, n });
      }
      return out;
    },
    onUse: (item) => {
      if (state !== 'alive') return;
      if (guest && link) {
        // The host owns the bag: ask it, then show what it says. Brazier / candle lights arrive as 'light' events.
        void link.act({ k: 'use', item }).then((r) => {
          panel.setMessage(r.message); if (!panel.isOpen()) prompts.say(r.message); panel.refresh();
          if (r.ok && item === 'bandage') ach.bandaged();
          if (r.ok && item === 'pliers') ach.pulledTooth();
        });
        return;
      }
      const before = readNeeds(sim.stream.views, player.uid).infection;
      const r = useItem(inv, item, useCtx());
      if (r.ok) {
        if (item === 'brazier' || item === 'candle') {
          // A brazier is set down ahead of the player, not under their feet.
          const ahead = item === 'brazier' ? 1.6 : 0;
          const wx = origin.x * 2 + player.pos.x + Math.sin(player.yaw) * ahead, wz = origin.y * 2 + player.pos.z + Math.cos(player.yaw) * ahead;
          const lw = { id: `${item}:${Math.round(wx)},${Math.round(wz)}`, kind: item, wx, wz, untilTick: worldTick() + FIELD_BURN_TICKS };
          lights.add(lw);
          netHost?.addLight(lw);
          audio.event(item);
        } else if (item === 'torch' || item === 'sourgrass') audio.event('torch');
        else if (item === 'food') audio.event('eat');
        else if (item === 'water') audio.event('drink');
      }
      panel.setMessage(r.message);
      if (!panel.isOpen()) prompts.say(r.message);
      if (item === 'meds' && r.ok && before >= 1 && before < 180) ach.cured();
      if (item === 'bandage' && r.ok) ach.bandaged();
      if (item === 'pliers' && r.ok) ach.pulledTooth();
      syncCarried();
    },
    onDrink: () => {
      if (state !== 'alive') return;
      if (guest) { doGuestDrink(); return; }
      const msg = waterNear() ? drinkFromWater(sim.stream.views, player.uid).message : 'No water here.';
      if (waterNear()) audio.event('drink');
      panel.setMessage(msg);
      prompts.say(msg);
    },
  });
  const syncCarried = (): void => {
    if (state === 'alive') player.loadKg = guest ? link?.you()?.loadKg ?? 0 : weightKg(inv, invCtx());
    panel.refresh();
  };
  const doGuestDrink = (): void => {
    if (!link) return;
    if (!waterNear()) { panel.setMessage('No water here.'); prompts.say('No water here.'); return; }
    void link.act({ k: 'drink' }).then((r) => { if (r.ok) audio.event('drink'); panel.setMessage(r.message); prompts.say(r.message); });
  };

  // ---- Arsenal (weapon system): equip, craft, fit; the held weapon follows ----
  const remount = (): void => {
    held.dispose();
    weapon = equippedWeapon(arsenal);
    held = mountWeapon(model, weapon);
    moveFighter.cancel();
    ach.kitted((arsenal.fitted[arsenal.equipped] ?? []).length, weapon.def.sockets.length);
    arsenalPanel.refresh();
  };
  const bagHas = (): { mats: number; gear: number } => {
    if (guest) { const i = link?.you()?.inv; return { mats: i?.mats ?? 0, gear: i?.gear ?? 0 }; }
    const ctx = invCtx();
    return { mats: count(inv, 'mats', ctx), gear: count(inv, 'gear', ctx) };
  };
  const arsenalPanel = createArsenalPanel(ui, {
    get: () => arsenal,
    onChange: remount,
    have: bagHas,
    pay: (c) => {
      const mats = c.mats ?? 0, gear = c.gear ?? 0;
      const h = bagHas();
      if (h.mats < mats || h.gear < gear) return false;
      if (guest) {
        if (!link) return false;
        void link.act({ k: 'spend', mats, gear }).then((r) => { if (!r.ok) prompts.say(r.message); });
        return true;
      }
      const ctx = invCtx();
      if (mats > 0) removeItem(inv, 'mats', mats, ctx);
      if (gear > 0) removeItem(inv, 'gear', gear, ctx);
      syncCarried();
      return true;
    },
    onOpenChange: (o) => input.setMode(o ? 'menu' : state === 'alive' && !driving ? 'foot' : 'menu'),
  });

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
  // Guests have no Talk / Fac UI: society is host-only for now (the stubs keep the shared code paths simple).
  const noopPanel = { isOpen: () => false, close: () => undefined, refresh: () => undefined, setNearby: () => undefined, open: () => undefined, dispose: () => undefined };
  const talkPanel = guest ? (noopPanel as unknown as ReturnType<typeof createTalk>) : createTalk(ui, society.talk, {
    onClose: () => { if (state === 'alive' && !driving) input.setMode('foot'); },
    onTalk: (uid) => openTalk(uid),
  });
  const boardPanel = guest ? (noopPanel as unknown as ReturnType<typeof createFactionBoard>) : createFactionBoard(ui, society.board);
  /** The player's own body values: the guest's from the host (YouWire.body), else the kernel planes. Null when no agent. */
  const bodyOfPlayer = (views: KernelViews): number[] | null => {
    if (guest) return link?.you()?.body ?? null;
    if (player.uid < 0) return null;
    return readBody(views.body, playerSlot(views, player.uid));
  };
  /** Top-speed multiplier from the player's legs (1 when no body is known). */
  const bodyMoveMul = (views: KernelViews): number => {
    if (guest) { const b = link?.you()?.body; return b ? moveOf(b) : 1; }
    if (player.uid < 0) return 1;
    return moveMul(views.body, playerSlot(views, player.uid));
  };
  /** Any eye lost this life (the host reads the planes; a guest reads its YouWire body). */
  const eyeLost = (views: KernelViews): boolean => {
    if (guest) { const b = link?.you()?.body; return !!b && (b[PART_EYE_L] === PART_LOST || b[PART_EYE_R] === PART_LOST); }
    if (player.uid < 0) return false;
    const sl = playerSlot(views, player.uid);
    return isLost(views.body, sl, PART_EYE_L) || isLost(views.body, sl, PART_EYE_R);
  };
  /** False (and says why) when the player is deaf or their mouth is hurt. */
  const canTalkNow = (): boolean => {
    const vals = bodyOfPlayer(sim.stream.views);
    if (vals && !speakOf(vals)) {
      prompts.say(hearOf(vals) ? "Your mouth won't work. No talking for now." : "You can't hear a thing. No talking for now.", 1800);
      return false;
    }
    return true;
  };
  const openTalk = (uid: number): void => {
    if (!canTalkNow()) return;
    talkPanel.open(uid);
    if (talkPanel.isOpen()) input.setMode('menu');
  };
  const tryTalk = (): void => {
    if (!canTalkNow()) return;
    const c = society.nearest();
    if (c) openTalk(c.uid); else prompts.say('No one is near enough to talk to.', 1500);
  };
  let societyAt = -Infinity;
  /** Closes the bag, talk, board, map and note panels (death, watch). */
  const closePanels = (): void => {
    if (panel.isOpen()) panel.toggle();
    if (talkPanel.isOpen()) talkPanel.close();
    if (boardPanel.isOpen()) boardPanel.close();
    if (crudeMap.isOpen()) crudeMap.hide();
    if (noteReader.isOpen()) noteReader.hide();
    if (arsenalPanel.isOpen()) arsenalPanel.close();
  };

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
    arsenal = newArsenal(); remount();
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

  /** Guest: ask the host for a life; on success walk the local window to the host's spot and stand there. */
  const guestSpawn = async (kind: SpawnKind, difficulty: Difficulty): Promise<void> => {
    if (!link) return;
    state = 'choosing';
    prompts.say('Asking the host for a gnome...', 600000);
    const r = await link.act({ k: 'spawn', kind: kind === 'takeover' ? 'takeover' : 'fresh', difficulty });
    prompts.say('', 1);
    const sp = r.spawn;
    if (!r.ok || !sp) { openSpawn(r.message || 'No gnome could be found. Choose again.'); return; }
    anchorDone = () => {
      Object.assign(player, newPlayer(sp.uid, sp.wx - 2 * origin.x, sp.wz - 2 * origin.y, 0));
      player.pos.y = heightAt(player.pos.x, player.pos.z);
      arsenal = newArsenal(); remount();
      inv = createInventory();
      searcher = createSearcher();
      searching = false;
      ach.newLife();
      cur = { uid: sp.uid, name: sp.name, bornTick: worldTick(), spawn: kind === 'takeover' ? 'takeover' : 'fresh', searched: 0, putDown: 0, faction: -1 };
      needs = link?.you()?.needs ?? needs;
      model.object.visible = true;
      input.setMode('foot');
      chaseCam = createChaseCamera(camera);
      snapper.force();
      lotsAt = -Infinity;
      state = 'alive';
      audio.event('respawn');
      syncCarried();
      prompts.say(`You are ${sp.name}.`, 2500);
      link?.sendPose(poseWire(1), performance.now());
    };
    anchor = { x: sp.wx / 2, y: sp.wz / 2 };
  };

  const openSpawn = (note?: string): void => {
    spawnScreen?.dispose();
    if (guest) {
      state = 'choosing';
      input.setMode('menu');
      spawnScreen = showSpawnScreen(ui, {
        candidates: () => [], kilnAvailable: () => false, note, ...extraOpts(),
        onChoose: (c) => { spawnScreen = null; void guestSpawn(c.kind, c.difficulty); },
      });
      return;
    }
    const tx = Math.floor(player.pos.x / 2), ty = Math.floor(player.pos.z / 2);
    state = 'choosing';
    input.setMode('menu');
    spawnScreen = showSpawnScreen(ui, {
      candidates: () => listTakeOverCandidates(spawnCtx(), tx, ty),
      kilnAvailable: () => kilnSpawnAvailable(spawnCtx(), lastFaction), ...extraOpts(),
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
    showDeathScreen(ui, { life: p.rec, all: lives(), risen, onContinue: () => openSpawn(epitaph(p.rec)), ...extraOpts() });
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
    closePanels();
    const wasInfected = needs.infection > 0;
    // The kernel does not turn a hp 0 gnome into a corpse by itself (it healed ours back to life): do it here.
    if (slot >= 0 && views.agKind[slot] === 1) { views.agHp[slot] = 0; views.agKind[slot] = 0; }
    unbindPlayer(views, uid);
    animP.stop(); moveFighter.cancel(); fx.endTrail();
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
    const days = Math.floor((nowTick() - cur.bornTick) / 1440);
    ach.lived(days);
    if (eyeLost(sim.stream.views)) ach.lostEye(days);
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
    animP.stop(); moveFighter.cancel(); fx.endTrail(); arsenalPanel.close();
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
    if (guest && link && !force) { void link.act({ k: 'exit' }); }
    driving = null;
    CHASE.distance = CHASE_FOOT_DISTANCE;
    chaseCam = createChaseCamera(camera);
    model.object.visible = state === 'alive';
    if (state === 'alive') input.setMode('foot');
    return true;
  };
  /** The pose of the local player as the wire wants it: WORLD metres. */
  const poseWire = (tp?: 1): PoseWire => ({
    x: player.pos.x + 2 * origin.x, y: player.pos.y, z: player.pos.z + 2 * origin.y, yaw: player.yaw,
    vx: player.vel.x, vz: player.vel.z, speed: player.speed, stance: stanceCode(player.stance),
    veh: driving ? driving.v.id : -1, loadKg: player.loadKg, ...(tp ? { tp } : {}),
  });
  let boardPending = false;
  const tryBoard = (): void => {
    const v = findMountable(vehicleStore, player);
    if (!v) return;
    if (guest && link) {
      if (boardPending) return;
      boardPending = true;
      void link.act({ k: 'board', id: v.id }).then((r) => {
        boardPending = false;
        prompts.say(r.message, 1800);
        if (!r.mounted || state !== 'alive' || driving) return;
        const mv = vehicleFromWire(r.mounted, origin.x, origin.y);
        mv.driver = player.uid;
        player.inVehicle = mv.id;
        player.vel = { x: 0, y: 0, z: 0 };
        player.speed = 0;
        vehicleStore.add(mv);
        startDriving(mv);
      }).catch(() => { boardPending = false; });
      return;
    }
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
    // Host only: a hard crash rattles the body (blast by impact; the hp it costs is taken off the player).
    if (!guest && ev.impact > 12 && player.uid >= 0) {
      const sl = playerSlot(views, player.uid);
      const b = bodyBlast(views.body, sl, Math.min(100, ev.impact * 4));
      views.agHp[sl] = Math.max(0, views.agHp[sl] - b.hpDamage);
      if (b.specials.some((s) => s.part === PART_EAR_L || s.part === PART_EAR_R)) prompts.say('Your ears ring.', 1500);
    }
    if (burn(v, dt, throttle)) prompts.say('Out of Black Dew.', 2500);
    if (guest) link?.sendVehicle(vehicleToWire(v, origin.x, origin.y), performance.now()); else engineNoise(v, views, dt);
    const seat = seatWorld(v);
    player.pos.x = seat.x; player.pos.y = seat.y; player.pos.z = seat.z;
    player.yaw = v.yaw;
    player.vel.x = Math.sin(v.yaw) * v.speed; player.vel.z = Math.cos(v.yaw) * v.speed;
    player.speed = Math.abs(v.speed);
  };

  const nearestSpot = (radius = 1.5): SearchSpot | null =>
    findSearchSpot(lots, player.pos.x / 2, player.pos.z / 2, radius); // streamer lots are window-local tiles, not world tiles

  /** What a landed strike looks like: hit reactions, impact fx, sounds; `mine` adds the local prompts and counters. */
  type HitView = { uid: number; hit: boolean; killed: boolean; kind: number; sub?: number; dirX: number; dirZ: number; staggerS: number; slot?: number };
  const showHits = (hits: (HitView | StrikeHit)[], mv: ResolvedMove, mine: boolean): void => {
    const views = sim.stream.views;
    let landed = 0;
    let killedKind = -1;
    let alpha = false;
    for (const h of hits) {
      if (!h.hit) continue;
      landed++;
      if (h.killed && killedKind < 0) { killedKind = h.kind; alpha = h.sub === 2; }
      const reaction: ReactionId = h.killed || h.staggerS >= 0.8 || mv.move.heavy ? 'react-knockdown' : h.staggerS >= 0.4 ? 'react-stagger' : 'react-flinch';
      agents.react(h.uid, reaction, h.dirX, h.dirZ);
      let x = NaN, z = NaN;
      const slot = h.slot ?? -1;
      if (slot >= 0 && views.agUid[slot] === h.uid) { x = views.agX[slot] * 2; z = views.agY[slot] * 2; }
      else { const s = merged.find((m) => m.uid === h.uid); if (s) { x = s.x; z = s.y; } }
      if (Number.isFinite(x)) fx.impact(x, heightAt(x, z) + 0.7, z, mv.move.fx, !!mv.move.heavy);
    }
    if (landed > 0) {
      fightUntil = performance.now() + 6000;
      audio.event(mv.finisher ? 'finisher' : mv.move.heavy ? 'hit-heavy' : 'hit');
    }
    if (!mine) return;
    if (landed > 0 && mv.finisher) ach.finisher();
    if (killedKind >= 0) {
      prompts.say(killedKind === 2 ? 'Put down' : 'Down', 1200);
      if (killedKind === 2 && cur) {
        cur.putDown++;
        if (alpha) ach.putDownAlpha(); // ZOM_ALPHA
      }
    } else if (landed > 0) prompts.say(mv.finisher ? mv.move.name : 'Hit', 700);
    else prompts.say('Miss', 700);
  };

  // Life actions of one frame: search, drink, fight, death.
  const lifeFrame = (inp: ReturnType<typeof input.frame>, dt: number, now: number, views: KernelViews, useConsumed = false): void => {
    if (state !== 'alive' || !cur) return;
    if (driving) {
      prompts.setHint(null);
      prompts.setProgress(null);
      searching = false;
      if (guest) return;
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
      if (waterNear()) { if (guest) doGuestDrink(); else prompts.say(drinkFromWater(views, player.uid).message); }
    }
    const holding = !useConsumed && (searching || (eHeld && !eNeedsRelease));
    const s = searcher.update(dt, holding, spot);
    if (s.done && s.spot) {
      searching = false;
      eNeedsRelease = true;
      const sp = s.spot;
      if (guest && link) {
        // The host rolls the loot and puts it in the bag; the search itself ran here.
        cur.searched++;
        void link.act({ k: 'search', tx: origin.x + sp.tileX, ty: origin.y + sp.tileY, room: sp.room }).then((r) => {
          audio.event('loot');
          const parts = (Object.keys(r.found ?? {}) as ItemId[]).filter((i) => (r.found?.[i] ?? 0) > 0).map((i) => `${r.found?.[i]} ${ITEM_INFO[i].name}`);
          prompts.say(r.ok && parts.length ? `Found: ${parts.join(', ')}` : r.message || 'Nothing here.');
          panel.refresh();
        });
        prompts.setProgress(null);
        return;
      }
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

    // Attacking: a press starts the weapon's next move; the blow lands at the clip's hit moment.
    if ((inp.attack || testHold.attack) && !arsenalPanel.isOpen()) {
      const st = moveFighter.start(weapon, now / 1000);
      if (st) {
        curMove = st.move;
        animP.play(st.move.move.clip);
        audio.event(st.move.move.heavy ? 'swing-heavy' : 'swing');
        if (st.move.rare) { prompts.say(st.move.move.name + '!', 1000); ach.rareMove(); }
      }
    }
    const due = moveFighter.due(now / 1000);
    if (due) {
      if (guest && link) {
        const mv = due.move;
        void link.act({
          k: 'attack', weapon: weapon.def.id, attachments: weapon.attachments.map((x) => x.id),
          move: mv.move.id, step: mv.step, rare: mv.rare, finisher: mv.finisher,
        }).then((r) => {
          if (!r.attack) { if (r.message) prompts.say(r.message, 700); return; }
          showHits(r.attack.hits ?? [], mv, true);
        });
      } else {
        const hits = strike(views, sim.stream.activeAgents, player, due.move);
        for (const h of hits) {
          if (h.knockMps <= 0) continue;
          if (!near.knock(h.uid, h.dirX * h.knockMps, h.dirZ * h.knockMps, h.staggerS)) {
            views.agX[h.slot] += h.dirX * h.knockMps * 0.15 / 2;
            views.agY[h.slot] += h.dirZ * h.knockMps * 0.15 / 2;
          }
        }
        showHits(hits, due.move, true);
      }
    }

    if (guest) return; // the host watches my needs and sends 'died'
    const info = death.check(views, player.uid);
    if (info) die(info);
  };

  /** The local player was bitten: flinch, hurt flash, sound, a shove away from the zombie, and its lunge. */
  const playerBitten = (zUid: number | undefined): void => {
    animP.play('react-flinch');
    fx.hurt(0.5);
    audio.event('hurt-hit');
    if (zUid === undefined) return;
    let zx = NaN, zz = NaN;
    if (guest) {
      const s = merged.find((m) => m.uid === zUid);
      if (s) { zx = s.x; zz = s.y; }
    } else {
      const v = sim.stream.views;
      const n = Math.min(sim.stream.activeAgents, v.agUid.length);
      for (let i = 0; i < n; i++) if (v.agUid[i] === zUid) { zx = v.agX[i] * 2; zz = v.agY[i] * 2; break; }
    }
    if (Number.isFinite(zx)) {
      const dx = player.pos.x - zx, dz = player.pos.z - zz;
      const len = Math.hypot(dx, dz);
      if (len > 1e-3) knockPlayer(player, (dx / len) * 4, (dz / len) * 4);
    }
    agents.react(zUid, 'zombie-lunge', 0, 0);
  };

  /** Guest: events the host sent since the last frame. */
  const guestEvent = (ev: EventWire): void => {
    if (ev.k === 'say') prompts.say(ev.text, ev.ms);
    else if (ev.k === 'bite') { audio.event('bite'); playerBitten(ev.zombie); fightUntil = performance.now() + 6000; prompts.bite(); prompts.say(ev.infected ? 'Bitten. The moss is in you.' : 'Ouch!', 1500); }
    else if (ev.k === 'audio') audio.event(ev.name, ev.arg);
    else if (ev.k === 'light') { if (!seenLights.has(ev.id)) { seenLights.set(ev.id, ev.untilTick); lights.add({ id: ev.id, kind: ev.kind, wx: ev.wx, wz: ev.wz, untilTick: ev.untilTick }); } }
    else if (ev.k === 'window') { if (ev.kind === 'light') prompts.say('The air is hazy here: walk toward the others.', 5000); }
    else if (ev.k === 'kick') showLost('The host removed you: ' + ev.reason);
    else if (ev.k === 'died') {
      if (state !== 'alive') return;
      recordLife(ev.rec);
      closePanels();
      exitVehicle(true);
      animP.stop(); moveFighter.cancel(); fx.endTrail();
      audio.event('death');
      state = 'dead';
      player.uid = -1;
      searching = false;
      model.object.visible = false;
      input.setMode('menu');
      panel.refresh();
      prompts.setHint(null);
      prompts.setProgress(null);
      showDeathScreen(ui, { life: ev.rec, all: lives(), risen: ev.risen, onContinue: () => openSpawn(epitaph(ev.rec)), ...extraOpts() });
    }
  };
  /** Full-screen "connection lost" message with a Reload button (guest). */
  let lostEl: HTMLElement | null = null;
  const showLost = (msg: string): void => {
    if (lostEl) return;
    const d = document.createElement('div');
    d.id = 'gz3-lost';
    d.style.cssText = 'position:fixed;inset:0;z-index:80;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:rgba(10,12,8,.92);color:#f3efe2;font:600 18px ui-sans-serif,system-ui,sans-serif;text-align:center;padding:16px;pointer-events:auto';
    const t = document.createElement('div');
    t.textContent = msg;
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = 'Reload';
    b.style.cssText = 'min-width:120px;min-height:48px;padding:8px 16px;border:0;border-radius:8px;background:#c9a23a;color:#1b1a10;font:700 16px ui-sans-serif,system-ui,sans-serif;cursor:pointer';
    b.onclick = () => { location.href = location.pathname; };
    d.append(t, b);
    ui.appendChild(d);
    lostEl = d;
    input.setMode('menu');
  };
  link?.onStatus((s) => { if (s === 'lost' || s === 'ended') showLost('Connection to the host lost'); });

  // ---- E12: kernel hooks shared by play and watch, time warp, the watch view, votes, guest lights ----
  const seenLights = new Map<string, number>();
  const votePanel: VotePanel | null = guest && link ? createVotePanel(ui, { onVote: (topic, yes) => link?.vote(topic, yes) }) : null;
  /** Per-tick hooks: streamer bookkeeping, the once-a-second life/society work, the window manager and the seats. */
  const kernelTick = (): void => {
    guard('kernel', () => { streamer.onTicks(sim.readStats().tick); perSecond(); });
    guard('host-tick', () => { manager?.tick(); primarySeats?.perSecond(); });
  };
  /** n kernel ticks for the warp: hooks on every tick for n <= 2, else only on ticks divisible by 60 (daily effects and politics align to that). */
  const runTicks = (n: number): void => {
    if (n <= 2) {
      for (let i = 0; i < n; i++) { guard('kernel', () => sim.step(1)); kernelTick(); }
      return;
    }
    let left = n;
    while (left > 0) {
      const chunk = Math.max(1, Math.min(30, left, 60 - (worldTick() % 60)));
      guard('kernel', () => sim.step(chunk));
      left -= chunk;
      if (worldTick() % 60 === 0) kernelTick();
    }
  };
  const warp = createWarp({ step: runTicks, tick: worldTick });
  let watching = false;
  let watchHandle: WatchHandle | null = null;
  let watchedAlive = false;
  let watchStartTick = 0;
  let watchDay = 0;
  let votePending = false;
  const WATCHED_KEY = 'gnomez-3.watchedDays';
  const addWatchedDays = (d: number): void => {
    if (d <= 0) return;
    const total = (Number(store.get(WATCHED_KEY)) || 0) + d;
    store.set(WATCHED_KEY, String(total));
    ach.watched(total);
  };
  warp.onSkipEnd((days) => {
    if (!watching) return;
    addWatchedDays(days);
    watchDay = Math.floor(worldTick() / 1440);
    netHost?.setWarp(warp.speed());
  });
  const guestsPresent = (): boolean => !!netHost && netHost.guestIds().length > 0;
  const propose = (label: string, go: () => void): void => {
    if (!netHost || votePending) return;
    votePending = true;
    void netHost.propose('warp', label).then((ok) => {
      votePending = false;
      if (ok) go(); else prompts.say('Not everyone agreed.', 3000);
    }).catch(() => { votePending = false; });
  };
  const setWarpSpeed = (s: number): void => { warp.setSpeed(s); netHost?.setWarp(warp.speed()); };
  /** What the watch bar sees: with guests in the room, going faster than x1 or skipping days is put to a vote first. */
  const watchWarp: Warp = {
    setSpeed(s) {
      if (s <= 1 || !guestsPresent()) { setWarpSpeed(s); return; }
      propose(`The host wants to run time at x${s}.`, () => setWarpSpeed(s));
    },
    speed: () => warp.speed(),
    skip(d) {
      if (!guestsPresent()) { warp.skip(d); return; }
      propose(`The host wants to skip ${d} days.`, () => warp.skip(d));
    },
    cancelSkip: () => warp.cancelSkip(),
    frame: (dt, budgetMs) => warp.frame(dt, budgetMs),
    state: () => warp.state(),
    onSkipEnd: (fn) => warp.onSkipEnd(fn),
  };

  let chronicleScreen: ChronicleScreen | null = null;
  const openChronicle = (): void => {
    chronicleScreen?.dispose();
    chronicleScreen = showChronicle(ui, { lives: lives(), onClose: () => { const c = chronicleScreen; chronicleScreen = null; c?.dispose(); } });
  };
  const extraOpts = (): { onWatch: () => void; onChronicle: () => void } => ({ onWatch: () => enterWatch(), onChronicle: () => openChronicle() });

  /** The window may have moved while watching: re-base everything that lives in scene metres (as the streamer branch of the frame does). */
  const applyShift = (): void => {
    const o = sessionOrigin(session);
    if (o.x === origin.x && o.y === origin.y) return;
    const dx = (origin.x - o.x) * 2, dz = (origin.y - o.y) * 2;
    player.pos.x += dx; player.pos.z += dz;
    vehicleStore.rebase(dx, dz);
    primarySeats?.rebase(dx, dz);
    origin = o;
    lotsAt = -Infinity;
    near.flush(sim.stream.views);
    snapper.force();
  };

  const jumpIn = (): void => {
    if (!watching) return;
    if (warp.state().skipping) warp.cancelSkip(); // counts the days run so far
    watchHandle?.dispose();
    watchHandle = null;
    watching = false;
    if (watchCanvas) watchCanvas.style.display = 'none';
    streamer.setVisitsEnabled(false);
    warp.setSpeed(1);
    netHost?.setWarp(1);
    votePending = false;
    last = performance.now();
    acc = 0;
    if (watchedAlive && cur) {
      guard('jump-in', () => {
        const slot = playerSlot(sim.stream.views, cur!.uid);
        if (slot < 0) { die({ cause: 'gone while watching', turned: false, hpZero: false }); return; }
        lotsAt = -Infinity;
        restoreInput();
      });
      return;
    }
    // Not alive: the kernel window may have moved. Walk it back to the spawn anchor as at start-up, then offer the spawn screen.
    guard('jump-in', () => {
      applyShift();
      state = 'choosing';
      const st = shapeInfo(world.spec as Parameters<typeof shapeInfo>[0])?.start;
      const a = spawnAnchor(world, st ? { x: st.x, y: st.y } : { x: origin.x + 1024, y: origin.y + 1024 });
      if (a) {
        anchorDone = () => { prompts.say('', 1); openSpawn(); };
        anchor = a;
        prompts.say('Choosing a spawn...', 600000);
      } else openSpawn();
    });
  };
  const enterWatch = (): void => {
    if (watching) return;
    if (guest) { prompts.say('Only the host can watch the world.', 3000); return; }
    if (anchor || state === 'dead' && pendingDeath) return; // a window walk or a death in progress
    closePanels();
    chronicleScreen?.dispose(); chronicleScreen = null;
    watchedAlive = state === 'alive';
    input.setMode('menu');
    prompts.setHint(null);
    prompts.setProgress(null);
    acc = 0;
    watching = true;
    setWarpSpeed(1);
    watchStartTick = worldTick();
    watchDay = Math.floor(watchStartTick / 1440);
    watchHandle = mountWatch({
      ui, canvas: watchCanvas as HTMLCanvasElement, sim, streamer, warp: watchWarp, onJumpIn: jumpIn, openChronicle,
      voteText: () => (votePending ? 'Waiting for the other players...' : null),
      canJumpIn: () => !votePending,
      visits: state !== 'alive', lockWindow: state === 'alive',
    });
  };
  void watchStartTick;
  const watchBtn = document.createElement('button');
  watchBtn.type = 'button';
  watchBtn.id = 'gz3-watch-btn';
  watchBtn.textContent = 'Watch';
  watchBtn.setAttribute('aria-label', 'Watch the world');
  watchBtn.style.cssText = 'position:fixed;z-index:40;top:calc(58px + env(safe-area-inset-top,0px));right:calc(12px + env(safe-area-inset-right,0px));width:48px;height:48px;min-width:44px;min-height:44px;padding:0;box-sizing:border-box;border:2px solid rgba(255,255,255,.7);border-radius:50%;background:rgba(40,52,30,.88);color:#f3efe2;font:600 11px ui-sans-serif,system-ui,sans-serif;text-shadow:0 1px 3px rgba(0,0,0,.8);cursor:pointer;pointer-events:auto;touch-action:manipulation';
  watchBtn.style.display = guest ? 'none' : '';
  watchBtn.addEventListener('click', () => enterWatch());
  ui.appendChild(watchBtn);
  // The faction board docks over the top right: its header and close button must not sit under these round buttons.
  const boardStyle = document.createElement('style');
  boardStyle.textContent = 'html[data-gz3-board="open"] .gz3on-btn,html[data-gz3-board="open"] #gz3-watch-btn,html[data-gz3-board="open"] .gz3-inv-bag{display:none !important}';
  document.head.appendChild(boardStyle);
  const onWatchKey = (e: KeyboardEvent): void => {
    if (e.code !== 'KeyK' || e.repeat || guest || watching || menu) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (state === 'alive' || (state === 'choosing' && !anchor)) enterWatch();
  };
  addEventListener('keydown', onWatchKey);

  const frame = (): void => {
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const views: KernelViews = sim.stream.views;
    if (guest && link) {
      guard('guest-link', () => {
        session.tickBase = Math.floor(link!.tick(now)); // the kernel never steps here: the clock is the host's
        for (const ev of link!.takeEvents()) guestEvent(ev);
      });
    }

    if (guest && link) {
      const lk = link;
      guard('guest-extras', () => {
        votePanel?.update(lk.proposal(), lk.warp());
        const tk = worldTick();
        for (const l of lk.lights()) {
          if (l.untilTick <= tk || seenLights.has(l.id)) continue;
          seenLights.set(l.id, l.untilTick);
          lights.add(l);
        }
        for (const [id, until] of seenLights) if (until <= tk) seenLights.delete(id);
      });
    }
    const inp0 = input.frame();
    if (inp0.map && state === 'alive') { if (crudeMap.isOpen()) crudeMap.hide(); else openMap(); }
    const mapOpen = crudeMap.isOpen();
    // While the map or a note is open: no attack, no use.
    const inp = mapOpen || noteReader.isOpen() ? { ...inp0, attack: false, use: false } : inp0;
    refreshColliders();
    useNow = inp.use;
    let useConsumed = false;
    if (!watching) guard('site-scripts', () => { useConsumed = scripts.step(dt).consumedUse; });

    // Walk: weighted movement, then collisions, then the kernel sees where we are. Driving replaces it (E8).
    guard('move', () => {
      if (state !== 'alive') return;
      if (driving) { driveFrame(inp, dt, views); return; }
      if (inp.enterExit || inp.board) tryBoard();
      if (driving) return;
      player.speedMul = bodyMoveMul(views);
      stepMove(player, inp, dt, ground, camYaw);
      resolve(player, allColliders(), tileBlocked);
    });
    guard('player-agent', () => { if (!guest && player.uid >= 0) writePlayer(views, player, origin.x, origin.y); });
    guard('guest-pose', () => { if (guest && link && state === 'alive') link.sendPose(poseWire(), now); });
    guard('host-frame', () => {
      if (!manager || !netHost || !primarySeats) return;
      const o = origin;
      const pts: PlayerPoint[] = [];
      if (state !== 'choosing') pts.push({ netId: localNetId, wx: player.pos.x + 2 * o.x, wz: player.pos.z + 2 * o.y, local: true });
      // Guests: where they SAY they are (a pose the seat refused for being outside its window still counts: that is how a player splits off).
      for (const id of netHost.guestIds()) {
        const seat = manager.windowOf(id)?.seats.seats().get(id);
        if (!seat?.alive) continue;
        const gp = netHost.guestPose(id);
        if (gp) pts.push({ netId: id, wx: gp.x, wz: gp.z });
        else pts.push({ netId: id, wx: seat.state.pos.x + 2 * o.x, wz: seat.state.pos.z + 2 * o.y });
      }
      manager.setPlayers(pts);
      manager.frame(dt, now);
      netHost.frame(dt, now);
      primarySeats.frame(dt, now);
      const key = netHost.roster().map((p) => p.id).join(',');
      if (key !== rosterKey) { rosterKey = key; remotePlayersView.setRoster(netHost.roster()); }
    });

    if (watching) {
      // Watch mode owns the kernel clock (warp.frame in its own loop) and the screen; play only keeps the room and the music alive.
      guard('watch-days', () => {
        const d = Math.floor(worldTick() / 1440);
        if (d > watchDay) {
          if (warp.speed() >= 5 && !warp.state().skipping) addWatchedDays(d - watchDay);
          watchDay = d;
        }
      });
      guard('audio', () => { audioState.engine = 0; audio.update(audioState, dt); });
      return;
    }

    // Kernel clock, 1 Hz (a guest never steps: the host's kernel is the world).
    if (!guest) acc += dt * speed;
    let steps = 0;
    while (acc >= 1 && steps < 3) {
      acc -= 1; steps++;
      guard('kernel', () => { sim.step(1); });
      kernelTick();
    }
    if (acc > 3) acc = 0;

    // Stream the window around the player; rebase scene positions when it shifts.
    guard('streamer', () => {
      let wtx = origin.x + player.pos.x / 2, wty = origin.y + player.pos.z / 2;
      const focus = manager?.primaryFocus();
      if (focus) { wtx = focus.x; wty = focus.y; } // hosting: follow the players of this window
      if (anchor) { wtx = anchor.x; wty = anchor.y; } // the start window holds no settlement: walk the window to one first
      let res: ReturnType<typeof streamer.update>;
      const jump = guest && anchor ? { lx: anchor.x - origin.x, ly: anchor.y - origin.y } : null;
      if (jump && (jump.lx < 256 || jump.lx >= 1792 || jump.ly < 256 || jump.ly >= 1792)) {
        // A guest's window is only a picture of the world: jump it straight to the spot instead of walking it strip by strip.
        const side = session.shared.regions * 2;
        const cx0 = Math.min(Math.max(0, Math.floor((anchor!.x - 512) / 1024)), side - 2), cy0 = Math.min(Math.max(0, Math.floor((anchor!.y - 512) / 1024)), side - 2);
        res = streamer.relocate(cx0, cy0) === 'ok' ? 'shifted' : 'waiting';
      } else res = streamer.update(wtx, wty);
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
        primarySeats?.rebase((origin.x - o.x) * 2, (origin.y - o.y) * 2);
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
    guard('furniture', () => furniture.update(center, lots));
    guard('wayfinder', () => {
      if (now - wayAt < 250) return;
      wayAt = now;
      const wx = origin.x + player.pos.x / 2, wy = origin.y + player.pos.z / 2;
      wayfinder.update(wx, wy);
      ach.explored(wayfinder.visited());
      ach.visitedPlace(placeAt(world, Math.floor(wx), Math.floor(wy)).use);
    });
    guard('sites', () => sites.update(center, origin.x, origin.y));
    guard('society', () => {
      if (guest || now - societyAt < 250) return;
      societyAt = now;
      if (talkPanel.isOpen()) talkPanel.refresh();
      const n = state === 'alive' && !driving && !talkPanel.isOpen() ? society.nearest() : null;
      talkPanel.setNearby(n ? n.uid : null, n ? n.name : undefined);
    });
    guard('map-ink', () => {
      if (state === 'alive' && now - inkAt > 2000) { inkAt = now; const t = playerWorldTile(); inkAround(knowledge, Math.floor(t.x), Math.floor(t.y), 500); }
      if (now - saveAt > 20000) {
        saveAt = now; saveKnowledge();
        if (!guest) { try { localStorage.setItem(SITES_KEY, JSON.stringify(scripts.state())); } catch { /* storage unavailable */ } }
      }
    });
    guard('world-save', () => {
      if (role === 'host' && now - worldSaveAt > NETCFG.saveEverySec * 1000) { worldSaveAt = now; void saveWorld(); }
    });
    guard('vehicles', () => {
      if (guestVehicles && link) {
        const dv = driving ? driving.v.id : -1;
        const list = link.vehicles().filter((w) => w.id !== dv).map((w) => vehicleFromWire(w, origin.x, origin.y));
        if (driving) list.push(driving.v); // my own chassis state stays local
        guestVehicles.replace(list);
      } else if (lots.length && lots !== vehicleLots) {
        vehicleLots = lots; vehicleStore.sync(lots, origin.x, origin.y, seed, allColliders());
        applyPendingVehicles();
      }
      vehiclesView.update(vehicleStore.list(), { x: player.pos.x, z: player.pos.z }, 400, dt);
    });
    guard('nature', () => nature.update(center, views, origin.x, origin.y));
    guard('landProps', () => landProps?.update(center, views, origin.x, origin.y));

    // Near tier: agents around us are steered at 30 Hz.
    let nearSnaps: AgentSnap[] = [];
    if (!guest) guard('near', () => {
      const players: PlayerState[] = state === 'alive' ? [player] : [];
      if (primarySeats) players.push(...primarySeats.nearPlayers());
      nearSnaps = near.step(dt, players, views, origin.x, origin.y, {
        boxes: allColliders(), tileBlocked, activeCount: sim.stream.activeAgents,
        onBite: (zUid, p) => {
          if (p !== player) { primarySeats?.onBite(zUid, p); agents.react(zUid, 'zombie-lunge', 0, 0); return; }
          const r = applyBite(sim.stream.views, p.uid, zUid);
          for (const s of r.body.specials) if (s.lost) prompts.say(`You lost your ${PART_NAMES[s.part].toLowerCase()}!`, 2000);
          audio.event('bite'); fightUntil = performance.now() + 6000;
          playerBitten(zUid);
          prompts.bite();
          prompts.say(r.infected ? 'Bitten. The moss is in you.' : 'Ouch!', 1500);
        },
      });
      lastNearSnaps = nearSnaps;
    });
    guard('life', () => {
      lifeFrame(inp, dt, now, views, useConsumed);
      if (pendingDeath && (pendingDeath.ticked || now - pendingDeath.at > 2500)) finishDeath();
    });

    // The player's own gnome.
    guard('combat-fx', () => { fx.update(dt); arsenalPanel.setButtonVisible(state === 'alive' && !driving); });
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
      const fwx = Math.sin(player.yaw), fwz = Math.cos(player.yaw);
      const slope = (heightAt(player.pos.x + fwx * 0.6, player.pos.z + fwz * 0.6) - heightAt(player.pos.x, player.pos.z)) / 0.6;
      loco.update({ speed: player.speed, load01: Math.min(1, player.loadKg / MOVE.loadKgMax), slope, turnRate: player.turnRate, groundY: heightAt(player.pos.x, player.pos.z) }, dt);
      if (player.stumbleT > 0 && !loco.stumbling) loco.stumble();
      model.object.scale.y = player.stance === 'crouch' ? 0.82 : 1;
      animP.update(dt * fx.timeScale());
      const clipId = animP.playing();
      const trail = clipId ? CLIPS[clipId].trail : undefined;
      const prog = animP.progress();
      if (trail && prog >= trail[0] && prog <= trail[1]) {
        held.tip(tipVec);
        const k = curMove?.move.fx;
        fx.trail(tipVec.x, tipVec.y, tipVec.z, k === 'slash' ? 0xfff3c0 : k === 'sour-flare' ? 0xd8f5b8 : k === 'spark' ? 0xffc070 : 0xffffff);
      } else fx.endTrail();
    });

    guard('chase-camera', () => {
      chaseCam.update(center, player.yaw, inp, dt, allColliders(), heightAt);
      { const sh = fx.shake(); camera.position.x += sh.x; camera.position.y += sh.y; camera.position.z += sh.z; }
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

    guard('remote-players', () => {
      let players: PlayerWire[] = [];
      if (guest && link) players = link.players(now);
      else if (manager) players = hostRemotePlayers();
      lastRemote = players.length;
      remotePlayersView.update(players, { originX: origin.x, originY: origin.y, dt, camera, vehicleKind: (id) => vehicleStore.get(id)?.kind ?? null });
    });
    guard('agents', () => {
      if (guest && link) {
        merged.length = 0;
        for (const a of link.agents(now)) {
          const s = worldToSnap(a, origin.x, origin.y);
          if (s.uid !== player.uid && s.ctrl !== 2) merged.push(s);
        }
        agents.update(merged, dt * fx.timeScale(), camera);
        return;
      }
      const far = snapper.get(now / 1000, views, sim.stream.activeAgents, player.pos.x, player.pos.z, WORLD3D.viewM);
      nearUids.clear();
      for (const s of nearSnaps) nearUids.add(s.uid);
      merged.length = 0;
      for (const s of far) if (s.uid !== player.uid && !nearUids.has(s.uid) && s.ctrl !== 2) merged.push(s);
      for (const s of nearSnaps) merged.push(s);
      agents.update(merged, dt * fx.timeScale(), camera);
    });
    guard('hud', () => {
      if (guest) { const y = link?.you(); if (y && state === 'alive') needs = y.needs; }
      else if (now - needsAt > 250 && player.uid >= 0) { needs = readNeeds(views, player.uid); needsAt = now; }
      if (now - bodyAt > 250) { bodyAt = now; bodyHud.update(state === 'alive' ? bodyOfPlayer(views) : null); }
      hud.update(needs, session.clock(), camYaw);
      driveHud.update(driving ? { name: VEHICLE_SPECS[driving.v.kind].name, speed: driving.v.speed, fuel: driving.v.fuel, hp: driving.v.hp } : null);
    });
    guard('sky', () => {
      const clock0 = session.clock();
      const clock: WorldClock = hourPin !== null ? { ...clock0, hour: hourPin } : clock0; // ?hour=N pins the time of day (tests)
      const w = weatherForce === 'fog' ? { weather: 'fog' as const, fog01: 1 } : weatherAt(seed, clock);
      lastWeather = { weather: w.weather, fog01: w.fog01, hour: clock.hour, tick: clock.tick };
      sky.update(clock, w.weather, w.fog01);
      const sd = sunDirection(clock.hour, clock.season);
      const night01 = Math.min(1, Math.max(0, 1 - (sd.y + 0.1) * 4));
      guard('lights', () => {
        lights.setCarried(state === 'alive' && (guest ? (link?.you()?.torchLit ?? 0) : inv.torchLit) > 0 ? { x: player.pos.x, y: player.pos.y + 1.1, z: player.pos.z } : null);
        const key = origin.x + ',' + origin.y + ',' + lots.length;
        if (key !== lanternKey) {
          lanternKey = key;
          const spots = lanternSpots(lots, origin.x, origin.y);
          const keep = new Set(spots.map((sp) => sp.id));
          for (const id of lanternIds) if (!keep.has(id)) { lights.remove(id); lanternIds.delete(id); }
          for (const sp of spots) { lights.add(sp); lanternIds.add(sp.id); }
        }
        lights.update(dt, { night01, camera: { x: camera.position.x, y: camera.position.y, z: camera.position.z }, originX: origin.x, originY: origin.y, tick: worldTick() });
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
          let horde = { nearestM: Infinity, within30: 0, within60: 0 };
          if (guest) {
            for (const s of merged) {
              if (s.kind !== 2) continue;
              const d = Math.hypot(s.x - px, s.y - pz);
              if (d < horde.nearestM) horde.nearestM = d;
              if (d < 30) horde.within30++;
              if (d < 60) horde.within60++;
            }
          } else horde = scanHorde(views, sim.stream.activeAgents, px, pz);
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
        audioState.engine = driving && !driving.v.wreck && driving.v.fuel > 0
          ? Math.max(0.03, Math.min(1, Math.abs(driving.v.speed) / VEHICLE_SPECS[driving.v.kind].maxSpeed)) : 0;
        audio.update(audioState, dt);
      });
    });
    guard('render', () => screenLook.render(scene, camera));

    if (++frames === 1) {
      const marker = document.createElement('div');
      marker.id = 'play-ready';
      marker.textContent = 'GnomeZ 3 play-ready';
      marker.style.cssText = 'position:fixed;left:calc(12px + env(safe-area-inset-left,0px));top:calc(12px + env(safe-area-inset-top,0px));font:600 13px ui-sans-serif,system-ui,sans-serif;color:#fff;opacity:.8;pointer-events:none';
      ui.appendChild(marker);
    }
  };

  // ---- E11 online: this world can also serve friends (host); a guest never gets here as a host ----
  let manager: WindowManager | null = null;
  let netHost: NetHost | null = null;
  let primarySeats: SeatRuntime | null = null;
  let localNetId = guest && link ? link.myId : -1;
  let roomCode: string | null = guest ? roomQ : null;
  let rosterKey = '';
  let lastNearSnaps: AgentSnap[] = [];
  let lastRemote = 0;
  let lastWeather = { weather: 'clear', fog01: 0, hour: 12, tick: 0 };
  let worldSaveAt = performance.now();
  let pendingVehicles: VehicleWire[] = resumeData?.vehicles ?? [];
  let resumePos: { wx: number; wz: number } | null = resumeData?.hostPos ?? null;
  const primaryEnv: SeatEnv = {
    world, seed, views: () => sim.stream.views, kernel: () => sim.stream, origin: () => origin, tick: worldTick, boxes: allColliders,
    tileBlocked, vehicles: vehicleStore, spawnCtx, lots: () => lots,
    knock: (uid, vx, vz, st) => { near.knock(uid, vx, vz, st); },
    onStrike: (_att, m, hits) => showHits(hits, m, false),
  };

  if (resumeData) {
    // Persisted society, sites and map (E10 leftovers). The chunk store and tick came in through createSession.
    try { if (resumeData.society) society.restoreState(resumeData.society); } catch (e) { console.warn('[play] resume: society failed', e); }
    try { if (resumeData.sites) scripts.load(resumeData.sites as Parameters<typeof scripts.load>[0]); } catch (e) { console.warn('[play] resume: sites failed', e); }
    try { if (resumeData.map) knowledge = deserializeKnowledge(world, resumeData.map); } catch (e) { console.warn('[play] resume: map failed', e); }
  }

  /** Saved vehicles go in AFTER the lot sync (a fresh wreck of the same lot would overwrite them), when their window is loaded. */
  const applyPendingVehicles = (): void => {
    if (!pendingVehicles.length) return;
    const rest: VehicleWire[] = [];
    for (const w of pendingVehicles) {
      const sx = w.x - 2 * origin.x, sz = w.z - 2 * origin.y;
      if (sx >= 0 && sx < 4096 && sz >= 0 && sz < 4096) {
        const v = vehicleFromWire(w, origin.x, origin.y);
        v.driver = -1; // whoever drove it is gone
        vehicleStore.add(v);
      } else rest.push(w);
    }
    pendingVehicles = rest;
  };

  /** Everyone else in the world as the remote-player view wants them: seats of every window, in WORLD metres. */
  const hostRemotePlayers = (): PlayerWire[] => {
    const out: PlayerWire[] = [];
    const hx = player.pos.x + 2 * origin.x, hz = player.pos.z + 2 * origin.y;
    const add = (rt: SeatRuntime, o: { x: number; y: number }, light: 0 | 1): void => {
      for (const seat of rt.seats().values()) {
        if (!seat.alive || seat.netId === localNetId) continue;
        const s = seat.state;
        const x = s.pos.x + 2 * o.x, z = s.pos.z + 2 * o.y;
        if (Math.abs(x - hx) > NETCFG.playerRadiusM || Math.abs(z - hz) > NETCFG.playerRadiusM) continue;
        out.push({
          id: seat.netId, uid: seat.uid, alive: 1, light, x, y: s.pos.y, z, yaw: s.yaw, vx: s.vel.x, vz: s.vel.z, speed: s.speed,
          stance: stanceCode(s.stance), veh: s.inVehicle, loadKg: s.loadKg,
        });
      }
    };
    let hasPrimary = false;
    for (const w of manager?.windows() ?? []) {
      if (w.id === 0) hasPrimary = true;
      add(w.seats, w.env.origin(), w.kind === 'light' ? 1 : 0);
    }
    if (!hasPrimary && primarySeats) add(primarySeats, origin, 0);
    return out;
  };

  /** The whole world as a save: every window snapshotted into the shared store first. */
  const buildSave = (): WorldSaveData | null => {
    if (!roomCode || role !== 'host') return null;
    const vehicles = new Map<number, VehicleWire>();
    const seatSaves: SeatSave[] = [];
    const roster = netHost?.roster() ?? [];
    const keyOf = (id: number, name: string): string => {
      const p = roster.find((r) => r.id === id);
      return p?.userId ? `u:${p.userId}` : `n:${p?.name ?? name}`;
    };
    const visit = (rt: SeatRuntime, env: SeatEnv, snapshot: () => void): void => {
      snapshot();
      const o = env.origin();
      for (const v of env.vehicles.list()) vehicles.set(v.id, vehicleToWire(v, o.x, o.y));
      for (const seat of rt.seats().values()) {
        if (!seat.alive) continue;
        const you = rt.you(seat.netId);
        seatSaves.push({
          key: keyOf(seat.netId, seat.name), name: seat.name, uid: seat.uid, items: { ...(you?.inv ?? {}) } as Record<string, number>,
          torchLit: you?.torchLit ?? 0, wx: seat.state.pos.x + 2 * o.x, wz: seat.state.pos.z + 2 * o.y,
        });
      }
    };
    let hasPrimary = false;
    for (const w of manager?.windows() ?? []) {
      if (w.id === 0) hasPrimary = true;
      visit(w.seats, w.env, () => w.snapshot());
    }
    if (!hasPrimary) { const snap = (): void => { near.flush(sim.stream.views); session.streamer.snapshotToStore(); }; if (primarySeats) visit(primarySeats, primaryEnv, snap); else snap(); }
    for (const w of pendingVehicles) vehicles.set(w.id, w);
    const ss = society.societyState();
    return {
      v: 1, code: roomCode, seed, preset, regions: session.shared.regions as 8 | 16, tick: worldTick(), savedAt: Date.now(),
      store: session.shared.store.serialize(), vehicles: Array.from(vehicles.values()),
      society: { soc: ss.soc, pol: ss.pol, recruited: ss.recruited, names: ss.names },
      sites: scripts.state(), map: serializeKnowledge(knowledge), seats: seatSaves,
      hostPos: state === 'alive' ? { wx: player.pos.x + 2 * origin.x, wz: player.pos.z + 2 * origin.y } : null,
    };
  };
  const saveWorld = async (): Promise<boolean> => {
    try {
      const d = buildSave();
      return d ? await saver.save(d) : false;
    } catch (e) { console.warn('[play] save failed', e); return false; }
  };

  /** Solo -> host, in place: the same world, now also served to friends over @lawn/mp. */
  let hostClient: { leave(): void } | null = null;
  const startHosting = async (code: string): Promise<void> => {
    if (role !== 'solo') throw new Error(role === 'host' ? 'Already hosting.' : 'Guests cannot host.');
    if (coarse) throw new Error('Hosting needs a desktop browser.');
    let join = await joinRoom(code, myName(), myCharacter());
    // A reload or resume: the relay keeps the old host's seat for a while (resumable connections), so the room can still look taken. Wait for it to clear.
    for (let i = 0; i < 24 && join.hostId !== join.you && wantResume; i++) {
      prompts.say('Waiting for the old session to close...', 3500);
      join.client.leave(); join.client.drop();
      await new Promise((r) => setTimeout(r, 3000));
      join = await joinRoom(code, myName(), myCharacter());
    }
    if (join.hostId !== join.you) { join.client.drop(); throw new Error('That room already has a host.'); }
    hostClient = join.client;
    const seats = createSeatRuntime(primaryEnv);
    try {
      const worldInfo: WorldInfo = {
        protocol: GZ_PROTOCOL, seed, preset, regions: session.shared.regions as 8 | 16, tick: worldTick(), hostId: join.you,
        hourPin, weatherForce, code,
      };
      const primary: PrimaryWindow = {
        session, seats, env: primaryEnv, nearSnaps: () => lastNearSnaps, flushNear: () => near.flush(sim.stream.views),
        farSnaps: (x, z, r) => snapAgents(sim.stream.views, sim.stream.activeAgents, x, z, r, []),
      };
      const mgr = createWindowManager({ primary });
      const host = createNetHost({
        client: join.client, world: worldInfo, players: join.players, manager: mgr, localId: join.you, tick: worldTick,
        localPose: () => (state === 'choosing' ? null : { pose: poseWire(), uid: player.uid, alive: state === 'alive' }),
      });
      primarySeats = seats; manager = mgr; netHost = host;
    } catch (e) {
      seats.dispose();
      join.client.drop();
      throw e;
    }
    localNetId = join.you;
    roomCode = code;
    role = 'host';
    worldSaveAt = performance.now();
    onlineBtn.setLabel(`Online: ${code}`);
    remotePlayersView.setRoster(join.players);
  };

  // ---- Online button and menu (all roles) ----
  const onlineBtn = createOnlineButton(ui, () => { void openOnlineMenu(); });
  if (guest) onlineBtn.setLabel(`Online: ${roomQ}`);
  let menu: OnlineMenu | null = null;
  const restoreInput = (): void => { input.setMode(state === 'alive' ? (driving ? 'drive' : 'foot') : 'menu'); };
  const closeMenu = (): void => {
    if (!menu) return;
    menu.dispose();
    menu = null;
    restoreInput();
    if (role === 'host') { worldSaveAt = performance.now(); void saveWorld(); }
  };
  const openOnlineMenu = async (): Promise<void> => {
    if (menu) return;
    const saves = await saver.list().catch(() => []);
    if (menu) return;
    input.setMode('menu');
    menu = showOnlineMenu(ui, {
      canHost: !coarse && role !== 'guest', saves, status: roomCode ? `Online: ${roomCode}` : undefined,
      onClose: () => { menu = null; restoreInput(); if (role === 'host') { worldSaveAt = performance.now(); void saveWorld(); } },
      onChoose: (c) => {
        if (c.kind === 'host') {
          menu?.setStatus('Opening the room...');
          startHosting(c.code).then(() => {
            closeMenu();
            prompts.say(`Hosting room ${c.code}. Friends join with that code.`, 8000);
          }).catch((e: unknown) => menu?.setStatus(e instanceof Error ? e.message : String(e)));
        } else {
          if (role === 'host') void saveWorld();
          const u = new URLSearchParams(location.search);
          u.set('online', c.kind);
          u.set('room', c.code);
          location.href = location.pathname + '?' + u.toString();
        }
      },
    });
  };

  window.__gz3 = {
    session, scene, camera, renderer, player, input, near, views: () => sim.stream.views, colliders: () => allColliders(), heightAt,
    state: () => state,
    holdAttack: (on) => { testHold.attack = on; },
    get inv() { return inv; },
    life: () => cur,
    startLife: (kind, difficulty, takeOverUid) => { if (guest) { spawnScreen?.dispose(); spawnScreen = null; void guestSpawn(kind, difficulty ?? 'normal'); return true; } spawnScreen?.dispose(); spawnScreen = null; return startLife(kind, difficulty, takeOverUid); },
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
    gotoTile: (gx, gy) => new Promise<void>((resolveP) => {
      if (state === 'alive') { exitVehicle(true); unbindPlayer(sim.stream.views, player.uid); player.uid = -1; model.object.visible = false; state = 'dead'; near.flush(sim.stream.views); }
      anchorDone = () => {
        spawnAt = { tileX: Math.round(gx - origin.x), tileY: Math.round(gy - origin.y) };
        startLife('fresh', 'normal');
        chaseCam = createChaseCamera(camera);
        lotsAt = -Infinity;
        resolveP();
      };
      anchor = { x: gx, y: gy };
    }),
    findUse: (use) => {
      const t = playerWorldTile();
      for (let r = 0; r <= 8000; r += 150) {
        const steps = Math.max(1, Math.round((2 * Math.PI * r) / 150));
        for (let k = 0; k < steps; k++) {
          const x = Math.round(t.x + Math.cos((k / steps) * Math.PI * 2) * r), y = Math.round(t.y + Math.sin((k / steps) * Math.PI * 2) * r);
          const p = placeAt(world, x, y);
          if (p.use !== use) continue;
          if (use === 'golf') { const tee = golfCourse(world.spec.seed, p).holes[0].tee; return { x: tee.x, y: tee.y, name: p.name }; }
          return { x: p.cx, y: p.cy, name: p.name };
        }
      }
      return null;
    },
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
    blast: (strength) => {
      const v = sim.stream.views;
      // Centred on the player's kernel agent (the kernel runs at 1 Hz, so its position can trail the walking gnome): the player takes the full bang.
      const sl = playerSlot(v, player.uid);
      const tx = sl >= 0 ? v.agX[sl] : player.pos.x / 2, ty = sl >= 0 ? v.agY[sl] : player.pos.z / 2;
      return blastAt(v, sim.stream.activeAgents, tx, ty, 3, strength);
    },
    body: () => bodyOfPlayer(sim.stream.views),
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
    get role() { return role; },
    online: {
      get code() { return roomCode; },
      get myId() { return localNetId; },
      get link() { return link; },
      get manager() { return manager; },
      get netHost() { return netHost; },
      get primarySeats() { return primarySeats; },
      stats: () => manager?.stats() ?? [],
      roster: () => netHost?.roster() ?? link?.roster() ?? [],
    },
    weather: () => ({ ...lastWeather }),
    tick: () => worldTick(),
    playerWorld: () => ({ x: player.pos.x + 2 * origin.x, y: player.pos.y, z: player.pos.z + 2 * origin.y, uid: player.uid, alive: state === 'alive' }),
    remoteCount: () => lastRemote,
    saveNow: () => saveWorld(),
    watch: () => enterWatch(),
    unwatch: () => jumpIn(),
    warp: () => warp,
    watching: () => watching,
    chronicle: () => openChronicle(),
    combat: () => ({ weapon: weapon.def.id, attachments: weapon.attachments.map((x) => x.id), playing: animP.playing(), arsenal }),
    equip: (id, attachments) => {
      if (!arsenal.owned.includes(id)) arsenal.owned.push(id);
      arsenal.equipped = id;
      arsenal.fitted[id] = attachments ? [...attachments] : [];
      remount();
    },
    teleportWorld: (wx, wz) => new Promise<void>((resolveP) => {
      const lx = wx / 2 - origin.x, ly = wz / 2 - origin.y;
      const place = (): void => {
        player.pos.x = wx - 2 * origin.x; player.pos.z = wz - 2 * origin.y; player.pos.y = heightAt(player.pos.x, player.pos.z);
        if (!guest) {
          const v = sim.stream.views; const sl = playerSlot(v, player.uid);
          if (sl >= 0) { v.agX[sl] = player.pos.x / 2; v.agY[sl] = player.pos.z / 2; }
        }
        lotsAt = -Infinity;
        if (guest && link && state === 'alive') link.sendPose(poseWire(1), performance.now());
      };
      if (lx >= 16 && lx < 2032 && ly >= 16 && ly < 2032) { place(); resolveP(); return; }
      if (guest) {
        if (driving) exitVehicle(true);
        anchorDone = () => { place(); resolveP(); };
      } else {
        // As gotoSite: a bound player agent would be refused when the window moves, so let it go and start a fresh life there.
        if (state === 'alive') { exitVehicle(true); unbindPlayer(sim.stream.views, player.uid); player.uid = -1; model.object.visible = false; state = 'dead'; near.flush(sim.stream.views); }
        anchorDone = () => {
          spawnAt = { tileX: Math.round(wx / 2 - origin.x), tileY: Math.round(wz / 2 - origin.y) };
          startLife('fresh', 'normal');
          resolveP();
        };
      }
      anchor = { x: wx / 2, y: wz / 2 };
    }),
  };
  const afterAnchor = (): void => {
    prompts.say('', 1);
    if (awayNote) { prompts.say(awayNote, 5000); awayNote = ''; }
    const kind = q.get('spawn');
    const dq = q.get('difficulty');
    const diff: Difficulty = dq === 'easy' || dq === 'hard' ? dq : 'normal';
    if (resumePos && !guest) { // a resumed world: the host starts where they stood
      spawnAt = { tileX: Math.floor(resumePos.wx / 2 - origin.x), tileY: Math.floor(resumePos.wz / 2 - origin.y) };
      resumePos = null;
    }
    if (guest && (kind === 'fresh' || kind === 'takeover')) void guestSpawn(kind, diff);
    else if (kind === 'fresh' || kind === 'takeover' || kind === 'kiln') {
      if (!startLife(kind, diff)) openSpawn('No gnome could be found. Choose again.');
    } else openSpawn();
    // Demo and test param: `?vehicle=golf-cart` puts a running vehicle of that kind a few metres ahead of the first life.
    // Test param: `?site=the-tall-glasshouse` walks the window to that site and starts a life 40 tiles from it (zfight, screenshots).
    // Test param (world revamp 2): `?use=golf|farmland|pasture|suburb|allotments|common` starts a life at the nearest such area.
    const demoUse = q.get('use') as LandUse | null;
    if (demoUse && !guest && !q.get('site')) {
      const iv3 = window.setInterval(() => {
        if (state !== 'alive') return;
        window.clearInterval(iv3);
        const hit = window.__gz3?.findUse(demoUse);
        if (hit) void window.__gz3?.gotoTile(hit.x, hit.y);
      }, 500);
    }
    const demoSite = q.get('site');
    if (demoSite && !guest) {
      const iv2 = window.setInterval(() => {
        if (state !== 'alive') return;
        window.clearInterval(iv2);
        void window.__gz3?.gotoSite(demoSite as SiteId);
      }, 500);
    }
    // Demo and test params: `?weapon=mallet&atts=iron-weight,grip-tape` equips the first life; `?hatless=4` rings it with Hatless.
    const demoWeapon = q.get('weapon') as WeaponId | null;
    const demoHatless = Math.min(12, Number(q.get('hatless') ?? 0) || 0);
    if ((demoWeapon || demoHatless > 0) && !guest) {
      const iv3 = window.setInterval(() => {
        if (state !== 'alive') return;
        window.clearInterval(iv3);
        if (demoWeapon && (WEAPON_IDS as readonly string[]).includes(demoWeapon)) {
          const atts = (q.get('atts') ?? '').split(',').filter((a): a is AttachmentId => (ATTACHMENT_IDS as readonly string[]).includes(a));
          window.__gz3?.equip(demoWeapon, atts);
        }
        if (demoHatless > 0) {
          const v = sim.stream.views;
          for (const uid of window.__gz3?.spawnNpcs(demoHatless) ?? []) {
            for (let i = 0; i < sim.stream.activeAgents; i++) if (v.agUid[i] === uid) { v.agKind[i] = KIND_ZOMBIE; v.agInfection[i] = 255; }
          }
        }
      }, 500);
    }
    const demoVehicle = q.get('vehicle');
    if (demoVehicle && demoVehicle in VEHICLE_SPECS) {
      const iv = window.setInterval(() => {
        if (state !== 'alive') return;
        window.clearInterval(iv);
        window.__gz3?.spawnVehicle(demoVehicle as VehicleKind, 6);
      }, 500);
    }
    // ?blast=<0..100>: a bang round the player a few seconds after spawn (demos and tests of the body-part HUD).
    const demoBlast = Number(q.get('blast') ?? 0) || 0;
    if (demoBlast > 0 && !guest) {
      const iv = window.setInterval(() => {
        if (state !== 'alive') return;
        window.clearInterval(iv);
        window.setTimeout(() => { window.__gz3?.blast(Math.min(100, demoBlast)); prompts.say('BANG! Your ears ring.', 2000); }, 3000);
      }, 500);
    }
  };
  {
    // A guest needs no settlement walk: its window goes wherever the host puts it. A resumed host starts at its saved spot.
    const a = guest ? null : resumePos ? { x: resumePos.wx / 2, y: resumePos.wz / 2 } : spawnAnchor(world, { x: origin.x + s0.x / 2, y: origin.y + s0.z / 2 });
    if (a) { anchor = a; prompts.say('Choosing a spawn...', 600000); } else afterAnchor();
  }
  renderer.setAnimationLoop(frame);
  if (wantResume) {
    startHosting(roomQ).catch((e: unknown) => prompts.say('Could not host: ' + (e instanceof Error ? e.message : String(e)), 8000));
  }
  addEventListener('pagehide', () => {
    if (role === 'host') void saveWorld();
    renderer.setAnimationLoop(null);
    try { hostClient?.leave(); } catch { /* socket already closed */ }
    netHost?.dispose(); manager?.dispose(); primarySeats?.dispose();
    link?.leave(); link?.dispose();
    remotePlayersView.dispose(); onlineBtn.dispose(); menu?.dispose();
    watchHandle?.dispose(); chronicleScreen?.dispose(); votePanel?.dispose(); watchBtn.remove(); boardStyle.remove();
    removeEventListener('keydown', onWatchKey);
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
    screenLook.dispose();
    renderer.dispose();
  });
}
