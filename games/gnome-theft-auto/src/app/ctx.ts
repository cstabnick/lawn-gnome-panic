// GameCtx (epic 4 wave B, docs/roadmaps/gta-refactor/4-gamectx.md): the one context the blocks lifted out of app.ts
// read. Field types come from the real factories (ReturnType<typeof createX>) through type-only imports, so this file
// adds no runtime import edge and cannot drift from what app.ts really builds.
import type * as THREE from 'three';
import type { GnomeLook } from '@lawn/gnome';
import type { AchievementTracker } from '@lawn/achievements';
import type { Driver, Vehicle, VehicleKind } from '../types';
import type { MountSeq } from '../vehicle/mount';
import type { Ride } from '../net';
import type { JobsDeps } from '../jobs/types';
import type { Online } from '../online/install';
import type { CityHub } from '../city/install';
import type { HomeRuntime } from '../home/runtime';
import type { Workplaces } from '../workplaces';
import type { Societies } from '../societies';
import type { SeatBook } from '../vehicle/seats';
import type { createNet } from '../net';
import type { createChaseCamera } from '../engine/camera';
import type { createInput } from '../engine/input';
import type { createWeapons } from '../weapons/weapons';
import type { createNpcs } from '../npc/npcs';
import type { createTraffic } from '../traffic/traffic';
import type { createWatch } from '../police/police';
import type { createAmbulances } from '../police/ambulance';
import type { createRadio } from '../radio/player';
import type { createAtmosphere } from '../engine/atmosphere';
import type { createFx } from '../engine/fx';
import type { createTaxi } from '../services/taxi';
import type { createLockup } from '../lockup/runtime';
import type { createLivingWorld } from '../living/runtime';
import type { createFleetRuntime } from '../services/fleetRuntime';
import type { createCraftRuntime } from '../craft/craftRuntime';
import type { createRemotes } from '../remotes';
import type { createSkyTraffic } from '../skyTraffic/runtime';
import type { createHunting } from '../hunting/hunting';
import type { createBirding } from '../birding/birding';
import type { createFishing } from '../fishing/fishing';
import type { createCritters } from '../npc/critters';
import type { createDestructibles } from '../services/destructibles';
import type { createAmbientGnomes } from '../npc/ambientGnomes';
import type { createQuests } from '../quests/quests';
import type { createCutscene } from '../quests/cutscene';
import type { createIntroTour } from '../services/introTour';
import type { createRaceTrack } from '../raceTrack';
import type { createDirtCountry } from '../dirtCountry';
import type { createStreetRacing } from '../streetRace';
import type { createMountainRoutes } from '../mountainRoutes';
import type { createGunStore } from '../weapons/gunStore';
import type { createOutskirts } from '../outskirts';
import type { createDealers } from '../dealers/runtime';
import type { createHomeVisits } from '../homes/visits';
import type { createVibeNpcs } from '../npc/vibeNpcs';
import type { createEasterEggs } from '../services/easterEggs';
import type { createWorldEvents } from '../services/worldEvents';
import type { createEventDirector } from '../events/director';
import type { createPerkEffects } from '../save/perkEffects';
import type { createTessieWorld } from '../services/tessie';
import type { createStunts } from '../services/stunts';
import type { createEncounters } from '../npc/encounters';
import type { installJobs } from '../jobs/runtime';
import type { installTubing } from '../tubing/runtime';
import type { installCoast } from '../coast';
import type { installWinter } from '../winter/runtime';
import type { installGolf } from '../golf/runtime';
import type { installRootwell } from '../campus';
import type { installCountryside } from '../country';
import type { installCourt } from '../court/runtime';
import type { installSkate } from '../skate/runtime';
import type { createParty } from '../party';
import type { createSocial } from '../social/runtime';
import type { createFlora } from '../flora/runtime';
import type { createPlayerEmote } from '../anim/playerEmote';
import type { createEmoteMenu } from '../anim/emoteMenu';
import type { createGarages } from '../services/garages';
import type { createGnomecinoDoor } from '../portal/gnomecinoDoor';
import type { createUnderglowLights } from '../lights/underglowLights';
import type { createPhone } from '../phone/phone';
import type { createEconomy } from '../save/economy';
import type { installGlenLife } from '../lochMoss/life';
import type { installDewdrop } from '../dewdrop/runtime';
import type { installWorldChanges } from '../worldChanges/runtime';
import type { installHobbyIntros } from '../services/hobbyIntros';
import type { StageSets } from '../worldBuild/stageSets';
import type { createWorldDetails } from '../worldBuild/worldDetails';
import type { createDirectorViews } from '../traffic/trafficDirectorsView';
import type { createWaveWatch } from '../traffic/trafficDirectors';
import type { createLapWatch } from '../traffic/roundabouts';
import type { createPardonlinLife } from '../pardonlin/life';
import type { createPardonlinSound } from '../pardonlin/sound';
import type { createPardonlinActivities } from '../pardonlin/activities';
import type { CityDressing } from '../cityScenery/install';
import type { createInsurance } from '../lockup/insurance';
import type { createBag } from '../bag/runtime';
import type { createPickups } from '../bag/pickups';
import type { MyGnome } from '@lawn/gnome';
import type { GuideDeps } from '../guide/guideApp';
import type { createHud } from '../hud';
import type { createQualityGovernor } from '../engine/quality';
import type { initPerf } from '../engine/perf';
import type { createAimHud } from '../weapons/aimHud';
import type { createHighways } from '../highways/system';
import type { createVending } from '../services/vending';
import type { createPhysicsAchievements } from '../vehicle/physicsAchievements';
import type { createInteractables } from '../services/interactables';
import type { createWorldSound } from '../sound';
import type { buildShopFronts } from '../shops/fronts';
import type { createGunModKit } from '../weapons/gunModKit';
import type { createWeaponWheel } from '../weapons/weaponWheel';
import type { createIdleFidget } from '../anim/playerIdle';
import type { createBriefing } from '../briefing/briefing';
import type { createQuestJournal } from '../quests/journal';
import type { createGuideWalk } from '../guide/guideWalk';
import type { createBoatTraffic } from '../traffic/boatTraffic';
import type { createWakes } from '../traffic/wake';
import type { createOwnership } from '../save/ownership';
import type { createInventory } from '../save/inventory';
import type { createLedger } from '../save/ledger';
import type { findSafeSpot } from '../lockup/safeSpot';
import type { createInteriors } from '../interiors';
import type { createDecorPanel } from '../home/decorUi';
import type { createRoofLife } from '../interiors/roofLife';
import type { VehicleEntry } from './vehicleEntry';
import type { Bullets } from './rules/bullets';
import type { createDeath } from './rules/death';
import type { createMapBlips } from './mapBlips';
import type { Registry } from './module';
import type { Driving } from './frame/drive';
import type { RadioFrame } from './frame/radio';
import type { createNearMiss } from './rules/nearMiss';
import type { Culvert } from './rules/culvert';
import type { createSteamVent } from './rules/steamVent';
import type { createFraud } from './rules/fraud';

/** An animated get-in / get-out in progress (vehicle/mount.ts). */
export interface ActiveMount {
  seq: MountSeq;
  /** The vehicle's driver before the sequence reserved it: 'none' when empty, 'npc' or 'police' for a yank. */
  prev: Driver;
  /** A yanked driver has come out, so the seat is empty. */
  pulled: boolean;
}

/**
 * The mutable top-level state the lifted blocks read and write (once `let`s in app.ts). Made on app.ts's first lines,
 * before any closure, so every reader sees the one value.
 */
export interface PlayState {
  /** Seconds left of the death sequence; > 0 while cracked. */
  deathT: number;
  /** Where the camera pans round the body. */
  deathTarget: { x: number; y: number; z: number };
  /** The vehicle whose radio plays out loud while the player is on foot (left running, bailed from, ...). */
  speakerVehicle: Vehicle | null;
  /** Flight: airborne last frame, and whether the canopy opened on this fall. */
  wasAirborne: boolean;
  hadChute: boolean;
  mount: ActiveMount | null;
  /** The seat I hold in another player's mower, and a seat request still waiting on its driver. */
  riding: Ride | null;
  askingRide: { host: number; name: string } | null;
  /** The vehicle the player last took the wheel of (the shops ask whether it is a stolen one parked near them). */
  lastDrivenCar: Vehicle | null;
  /** Aim-down-sights blend, 0..1 (gunMods.ts AIM). */
  aimT: number;
  /** The birding scope was up last frame (first person waits for it to come down). */
  scopeWasUp: boolean;
  /** The online line on the HUD ('Online: 3 in Turfton', 'Connecting...'), or null offline (net.ts onStatus). */
  onlineText: string | null;
  /** Seconds the online "hurt" flag stays on the pose after another player's bullet hit me. */
  hurtTimer: number;
  /** W4-10c: hours since the last play, read from gta-position-v1 at start (before the first write); null on a fresh save or a dev start. */
  setupGapHours: number | null;
  /** A quest finished in this session (the scene-setup prelude reads it). */
  questFinishedThisSession: boolean;
}

export function createPlayState(): PlayState {
  return {
    deathT: 0,
    deathTarget: { x: 0, y: 0, z: 0 },
    speakerVehicle: null,
    wasAirborne: false,
    hadChute: false,
    mount: null,
    riding: null,
    askingRide: null,
    lastDrivenCar: null,
    aimT: 0,
    scopeWasUp: false,
    onlineText: null,
    hurtTimer: 0,
    setupGapHours: null,
    questFinishedThisSession: false,
  };
}

/** Session counters shown on the HUD and used by achievements. */
export interface PlayStats { cracked: number; driven: Set<VehicleKind>; whirligigStolen: boolean; trespassed: boolean }

type Ret<F extends (...args: never[]) => unknown> = ReturnType<F>;

/**
 * Everything app.ts builds, as one object. JobsDeps widened (4.1): the activities that take JobsDeps take its core.
 * `net` here is the real link (net.ts), not JobsDeps' narrow JobsNet view; that view stays on `jobDeps`.
 */
export interface GameCtx extends Omit<JobsDeps, 'net'> {
  st: PlayState;
  stats: PlayStats;
  jobDeps: JobsDeps;
  canvas: HTMLCanvasElement;
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  myLook: GnomeLook;
  chase: Ret<typeof createChaseCamera>;
  input: Ret<typeof createInput>;
  weapons: Ret<typeof createWeapons>;
  npcs: Ret<typeof createNpcs>;
  traffic: Ret<typeof createTraffic>;
  watch: Ret<typeof createWatch>;
  ambulances: Ret<typeof createAmbulances>;
  tracker: AchievementTracker;
  achievements: Pick<AchievementTracker, 'unlock' | 'increment'>;
  radio: Ret<typeof createRadio>;
  atmosphere: Ret<typeof createAtmosphere> | null;
  fx: Ret<typeof createFx>;
  economy: Ret<typeof createEconomy>;
  phone: Ret<typeof createPhone>;
  net: Ret<typeof createNet>;
  seats: SeatBook;
  /** The mower I am driving on the ground or in the air, or null (a passenger is not driving). */
  drivenVehicle(): Vehicle | null;
  whirligig: Vehicle;
  taxi: Ret<typeof createTaxi>;
  lockup: Ret<typeof createLockup>;
  living: Ret<typeof createLivingWorld>;
  fleet: Ret<typeof createFleetRuntime>;
  craft: Ret<typeof createCraftRuntime>;
  remotes: Ret<typeof createRemotes>;
  sky: Ret<typeof createSkyTraffic>;
  hunting: Ret<typeof createHunting>;
  birding: Ret<typeof createBirding>;
  fishing: Ret<typeof createFishing>;
  critters: Ret<typeof createCritters>;
  destructibles: Ret<typeof createDestructibles>;
  ambientGnomes: Ret<typeof createAmbientGnomes>;
  plResidents: Ret<typeof createAmbientGnomes>;
  quests: Ret<typeof createQuests>;
  cutscene: Ret<typeof createCutscene>;
  introTour: Ret<typeof createIntroTour>;
  raceTrack: Ret<typeof createRaceTrack>;
  dirtCountry: Ret<typeof createDirtCountry>;
  streetRacing: Ret<typeof createStreetRacing>;
  mountainRoutes: Ret<typeof createMountainRoutes>;
  gunStore: Ret<typeof createGunStore>;
  outskirts: Ret<typeof createOutskirts>;
  dealers: Ret<typeof createDealers>;
  homeVisits: Ret<typeof createHomeVisits>;
  vibeNpcs: Ret<typeof createVibeNpcs>;
  easterEggs: Ret<typeof createEasterEggs>;
  worldEvents: Ret<typeof createWorldEvents>;
  streetEvents: Ret<typeof createEventDirector>;
  perkEffects: Ret<typeof createPerkEffects>;
  tessieWorld: Ret<typeof createTessieWorld>;
  stunts: Ret<typeof createStunts>;
  encounters: Ret<typeof createEncounters>;
  jobs: Ret<typeof installJobs>;
  tubing: Ret<typeof installTubing>;
  coast: Ret<typeof installCoast>;
  winter: Ret<typeof installWinter>;
  golf: Ret<typeof installGolf>;
  rootwell: Ret<typeof installRootwell>;
  countryside: Ret<typeof installCountryside>;
  court: Ret<typeof installCourt>;
  skate: Ret<typeof installSkate>;
  party: Ret<typeof createParty>;
  social: Ret<typeof createSocial>;
  flora: Ret<typeof createFlora>;
  emote: Ret<typeof createPlayerEmote>;
  emoteMenu: Ret<typeof createEmoteMenu>;
  garages: Ret<typeof createGarages>;
  gnomecinoDoor: Ret<typeof createGnomecinoDoor>;
  underglowLights: Ret<typeof createUnderglowLights> | null;
  // The per-frame participants registered as GameModules (app/modules/*.ts).
  glenLife: Ret<typeof installGlenLife>;
  dewdrop: Ret<typeof installDewdrop>;
  worldChanges: Ret<typeof installWorldChanges>;
  hobbyIntros: Ret<typeof installHobbyIntros>;
  stageSets: StageSets;
  worldDetails: Ret<typeof createWorldDetails>;
  directorViews: Ret<typeof createDirectorViews>;
  waveWatch: Ret<typeof createWaveWatch>;
  lapWatch: Ret<typeof createLapWatch>;
  shopLife: Ret<typeof createAmbientGnomes>;
  plLife: Ret<typeof createPardonlinLife>;
  plSound: Ret<typeof createPardonlinSound>;
  plActivities: Ret<typeof createPardonlinActivities>;
  cityDressing: Pick<CityDressing, 'update'>;
  insurance: Ret<typeof createInsurance>;
  bag: Ret<typeof createBag>;
  snackPickups: Ret<typeof createPickups>;
  culvert: Culvert;
  steamVent: Ret<typeof createSteamVent>;
  fraud: Ret<typeof createFraud>;
  /** Options > Driving realism: rebuild the driven chassis (app/install/player.ts refreshDriving). */
  refreshDriving(): void;
  // Late-bound: null until their installer runs (app/install/*), read by closures built earlier.
  onlineSync: Online | null;
  cityHub: CityHub | null;
  homeRuntime: HomeRuntime | null;
  workplaces: Workplaces | null;
  societies: Societies | null;

  // ---- Wave D (app/install/*): everything else the installers and the frame steps share ----
  me: MyGnome | null;
  hud: Ret<typeof createHud>;
  /** Fit the renderer and the camera to the window. */
  resize(): void;
  guideDeps: GuideDeps;
  /** scene.children.length before the world was built: from here on is static scenery (cull.ts registerScenery). */
  sceneryFrom: number;
  /** scene.children.length after the static scenery: from here on is culled as moving objects (registerLate). */
  lateFrom: number;
  quality: Ret<typeof createQualityGovernor>;
  perf: Ret<typeof initPerf>;
  /** Last steps before the render: the culler and the sun's shadow box follow the camera and the focus. */
  preRender(focusX: number, focusZ: number): void;
  aimHud: Ret<typeof createAimHud>;
  /** The camera on the ground plane, for traffic: new cars only appear where it cannot see them. */
  viewForTraffic(): { x: number; z: number; dirX: number; dirZ: number };
  /** Turfton FM news about what the player does (at most every 2 minutes per id). */
  reportNews(id: string): void;
  /** One weather frame round (x, z): fade toward the schedule, dim the sky, draw the drops. */
  weatherFrame(dt: number, x: number, z: number, exposed: boolean): void;
  highways: Ret<typeof createHighways>;
  vending: Ret<typeof createVending>;
  physicsAch: Ret<typeof createPhysicsAchievements>;
  interactables: Ret<typeof createInteractables>;
  worldSound: Ret<typeof createWorldSound>;
  /** The Pay 'n' Glaze showroom: the vehicle it is open on and where that vehicle stood (app/install/shops.ts). */
  showroom: Showroom;
  shopFronts: Ret<typeof buildShopFronts>;
  /** On foot with nothing holding the controls: the gun-mod kit, the weapon wheel and the emote menu may open. */
  onFootFree(): boolean;
  modKit: Ret<typeof createGunModKit>;
  weaponWheel: Ret<typeof createWeaponWheel>;
  idleFidget: Ret<typeof createIdleFidget>;
  briefing: Ret<typeof createBriefing>;
  /** The region card text for a spot (scene-setup prelude, ?briefing). */
  setupPlaceAt(x: number, z: number): string;
  journal: Ret<typeof createQuestJournal>;
  /** The verb for getting into a nearby vehicle: the waiting taxi is boarded, an NPC's mower stolen, anything else driven. */
  enterVerb(n: Vehicle): string;
  guideWalk: Ret<typeof createGuideWalk>;
  boatTraffic: Ret<typeof createBoatTraffic>;
  wakes: Ret<typeof createWakes>;
  /** Sling-Lift drop spots: ground, water, slope and blocked tests (lockup/safeSpot.ts). */
  lockupProbe: Parameters<typeof findSafeSpot>[2];
  ownership: Ret<typeof createOwnership>;
  inventory: Ret<typeof createInventory>;
  ledger: Ret<typeof createLedger>;
  /** A dealership, insurance, the Ledger, the bag, a workplace or a society game is open (controls held). */
  econOpen(): boolean;
  /** The seat book belongs to the mower I drive: a new mower starts a new list. */
  syncSeats(): void;
  interiors: Ret<typeof createInteriors>;
  decor: Ret<typeof createDecorPanel>;
  roofLife: Ret<typeof createRoofLife>;
  nearMiss: Ret<typeof createNearMiss>;
  entry: VehicleEntry;
  bullets: Bullets;
  death: Ret<typeof createDeath>;
  mapBlips: Ret<typeof createMapBlips>;
  modules: Registry;
  driving: Driving;
  speakers: RadioFrame;
}

/** The Pay 'n' Glaze showroom stage (glaze/glazeStage.ts): mutable, owned by app/install/shops.ts. */
export interface Showroom {
  /** The vehicle the shop is open on (null when closed): it stays parked while the shop is open. */
  vehicle: Vehicle | null;
  /** Where that vehicle stood before it was warped to the stage, or null when not on the stage. */
  home: { x: number; y: number; z: number; yaw: number } | null;
  /** The shop's Lights tab shows the beams in daylight (window event 'gta-glaze-lights'). */
  lightsPreview: boolean;
}

/**
 * The context the installers fill in order (app/install/*). Its late-bound fields start null. On a dev host (localhost)
 * it is wrapped so that reading a field no installer has set yet throws at once, with the field's name: a closure that
 * destructured a subsystem before its installer ran would otherwise hold `undefined` and fail much later.
 */
export function createBootCtx(st: PlayState): GameCtx {
  const base = { st, onlineSync: null, cityHub: null, homeRuntime: null, workplaces: null, societies: null };
  const host = typeof location === 'undefined' ? '' : location.hostname;
  if (host !== 'localhost' && host !== '127.0.0.1') return base as unknown as GameCtx;
  return new Proxy(base, {
    get(target, key, recv) {
      if (typeof key === 'string' && key !== 'then' && key !== 'toJSON' && !(key in target)) {
        throw new Error(`GameCtx.${key} read before its installer ran (app/install/*)`);
      }
      return Reflect.get(target, key, recv);
    },
  }) as unknown as GameCtx;
}

/** An installer's share of the context: set on `ctx` (in the order written) and returned, typed against GameCtx. */
export function provide<K extends keyof GameCtx>(ctx: GameCtx, part: Pick<GameCtx, K>): Pick<GameCtx, K> {
  Object.assign(ctx, part);
  return part;
}
