// The ?debug test hook (moved verbatim out of app.ts, epic 4 wave B; GameCtx in app/ctx.ts): window.__gta exposes the live
// objects for scripted checks, demos and tools/gta-*.mjs. app.ts calls installDebugApi only when ?debug is in the URL, at
// the same point as before (after the first frame is requested), so tools that wait for window.__gta see no change.
import type * as THREE from 'three';
import { defaultLoadout, normalizeLoadout, type Loadout } from '@lawn/glaze';
import type { HudRoute, Vehicle, VehicleKind } from '../types';
import { forceWeather, getWeather, isWeatherEnabled, weatherAt, weatherRegion } from '../weather';
import { getSetup, getTune, resetSetup, setSetup, setTune } from '../vehicle/simdrive';
import { createVehicle, damageVehicle, repaintVehicle, repairVehicle, setVehicleLook } from '../vehicle/vehicles';
import { shareVehicle } from '../online/shared';
import { SCENES } from '../cutscene/scenes';
import { playAt, soundStats } from '../sound';
import { ANIMS } from '../anim';
import { ownedLoadout } from '../glaze/glazeStore';
import * as terrain from '../terrain/terrain';
import type { GameCtx } from './ctx';

/** Values that live in app.ts's frame or its lifted blocks rather than on GameCtx. */
export interface DebugExtras {
  aim: THREE.Vector3;
  muzzle: THREE.Vector3;
  route(): HudRoute | null;
  getIn(v: Vehicle): void;
  getOut(): void;
}

export function installDebugApi(ctx: GameCtx, extras: DebugExtras): void {
  const {
    social, jobs, tubing, jobDeps, streetRacing, winter, golf, court, skate, birding, fishing, sky, refreshDriving, scene,
    vehicles, fleet, lockup, phone, player, traffic, npcs, watch, world, chase, hud, weapons, radio, economy, easterEggs,
    garages, vibeNpcs, quests, worldEvents, tessieWorld, taxi, cutscene, flora, emote, emoteMenu, seats, st, remotes, net,
    streetEvents, hunting, gnomecinoDoor, renderer, camera, underglowLights,
  } = ctx;
  const { aim, muzzle, getIn, getOut } = extras;
  (window as unknown as Record<string, unknown>).__gta = {
    // Social (social/): social.target (with npcs.react(n, 'attack', x, z) to start a fight).
    social,
    // Sim jobs and tubing (jobs/, tubing/): jobs.goOnDuty('taxi'), jobs.forceGig(), jobs.callCab(id), jobs.debug(); tubing.setTow(true), tubing.hopOn(), tubing.debug().
    jobs, tubing, jobDeps, onlineHub: () => ctx.onlineSync?.hub,
    // Street racing (streetRace/): streetRacing.session.start(...), and the online sync (onlineSync.race = RaceNet) for tools/gta-race-e2e.mjs.
    streetRacing, get onlineSync() { return ctx.onlineSync; },
    // Winter sports (winter/): winter.debug(), winter.api.startRun('wool-run'), winter.api.startRun('tea-tray-run').
    winter,
    // Hedgeworth Links (golf/): golf.debug(), golf.api.startRound(0), golf.api.breakBoard().
    golf,
    // Founders' Green (court/, skate/): court.debug(), court.api.startGame(), skate.debug(), skate.api.startLine('first-push').
    court,
    skate,
    // Birding: birding.spawn(id, x, z), birding.markSeen(id), birding.species, birding.stats().
    birding,
    // Fishing: fishing.biteNow(id), fishing.catchById(id, size), fishing.grantAll(), fishing.species, fishing.stats().
    fishing,
    // Sky traffic (skyTraffic/): sky.spawn('banner-tow'), sky.list(), sky.clear().
    sky,
    // Weather (weather/, E06): weather.force('rain', 0.8, true), weather.force(null), weather.get(), weather.at('pardonlin').
    weather: { force: forceWeather, get: getWeather, at: weatherAt, region: weatherRegion, enabled: isWeatherEnabled },
    // Garage (the Handling modal in garages.ts and the Pay 'n' Glaze Handling tab use it too): read or change a vehicle model's setup knobs, then the driven chassis is rebuilt to feel it. Mode: setMode('arcade' | 'casual' | ...).
    garage: { get: getSetup, set: (k: VehicleKind, patch: Record<string, number>) => { const r = setSetup(k, patch); refreshDriving(); return r; }, reset: (k: VehicleKind) => { const r = resetSetup(k); refreshDriving(); return r; } },
    setMode: (id: string) => { setTune(id); refreshDriving(); return getTune().id; },
    // Mount (mount.ts): getIn(v) starts the climb into a vehicle, getOut() the climb down out of the driven one, for scripted shots.
    getIn, getOut,
    damageVehicle, repairVehicle, repaintVehicle, spawn: (k: VehicleKind, x: number, z: number, yaw: number) => { const nv = createVehicle(scene, k, x, z, yaw, 0xd8342c); vehicles.push(nv); shareVehicle(nv); return nv; }, fleet, lockup, phone, player, vehicles, traffic, npcs, watch, world, chase, hud, weapons, aim, muzzle, radio, economy, easterEggs, garages, vibeNpcs, quests, worldEvents, tessie: tessieWorld, taxi, route: () => extras.route(), cutscene, scenes: SCENES,
    // World sound (src/sound/): live voice counts, and playAt for scripted checks.
    sound: { stats: soundStats, playAt },
    // Mowable plants: flora.nearest(x, z), flora.stats(), flora.mowAllNear(x, z, r), flora.regrowAll().
    flora,
    // Gnome animations (src/anim/): every id, and play / stop one on the player (any row; 'lawn:<id>' for @lawn/emotes).
    anim: { list: () => ANIMS.map((a) => a.id), play: (id: string) => emote.play(id), stop: () => emote.stop(), menu: emoteMenu },
    // Pay 'n' Glaze: the owned look of a model; patch the driven vehicle's look (demos: glaze.look({ spoiler: 'picket' })); open the shop on the driven vehicle.
    glaze: {
      owned: ownedLoadout,
      look: (patch: Partial<Loadout>) => {
        const pv = player.vehicle;
        if (!pv) return null;
        const next = normalizeLoadout({ ...(pv.look ?? defaultLoadout(pv.tint)), ...patch });
        setVehicleLook(pv, next);
        refreshDriving(); // the sim reads the ride height when the chassis is built
        return next;
      },
      open: () => { if (player.vehicle) garages.openGlaze(player.vehicle); },
    },
    // Terrain (terrain.ts): heightAt, normalAt, options. Try the test hill with ?terrain=hill (Dust Flats, x 545, z 30).
    terrain,
    // Online riders: who holds a seat in my mower (seat book), the seat I hold in someone else's, and the other players.
    seats: () => seats.riders(), riding: () => st.riding, remotes, net, online: ctx.onlineSync, streetEvents, hunting,
    // Crossover portal (src/portal/): portal.enterNow(), portal.active, portal.door, portal.prompt(heat).
    portal: gnomecinoDoor,
    // Render internals for tools/gta-perf.mjs (renderer.info, scene census).
    renderer, scene, camera, setLook: setVehicleLook, lights: underglowLights?.pool };
}
