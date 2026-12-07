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
  /** Options > Driving realism: rebuild the driven chassis (app.ts refreshDriving). */
  refreshDriving(): void;
  // Late-bound (assigned by app.ts after closures that read them were built): getters over app.ts's `let`s.
  readonly onlineSync: Online | null;
  readonly cityHub: CityHub | null;
  readonly homeRuntime: HomeRuntime | null;
  readonly workplaces: Workplaces | null;
  readonly societies: Societies | null;
}
