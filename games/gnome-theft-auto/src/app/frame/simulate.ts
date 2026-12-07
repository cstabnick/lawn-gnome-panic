// Everyone else (moved verbatim out of app.ts frameBody, epic 4 wave D): biomes, traffic, vehicles, pedestrians, the
// Hat Watch, guns (app/frame/weapons.ts), quests, the activity modules, the route, the world-life modules, effects, world
// toys, the atmosphere and weather, interiors and homes, the Speedway and the routes, wildlife and hobbies, world sound,
// the world, boats and the fleet, the network pose, and the player's hurt / cracked check.
// appWiring.test.ts reads this file's `.update(` calls (and its own `// wiring:` lines, recursively) in place of the
// frame's `// wiring:` line.
import { play } from '../../engine/audio';
import { BIOME_NAMES, HEAT, WORLD_HALF } from '../../config';
import { forEachBulkStep } from '../../loop/frameClock';
import { section } from '../../engine/perf';
import { getWeather, isWeatherEnabled } from '../../weather';
import { stepCoasting } from '../../police/bail';
import { districtAt } from '../../worldBuild/districts';
import { regionAt } from '../../worldBuild/levels';
import { bandAchievement } from '../../worldBuild/bandAchievements';
import { roadRoute } from '../../traffic/route';
import { VEHICLE_CODES } from '../../net';
import { setTowerNight } from '../../towers';
import { updateHomeWindows } from '../../homes/pieces';
import { updateUndersides } from '../../vehicle/undersides';
import { collideVehicles, repairVehicle, setVehicleHeadlights, stepKnock, syncVehicleMesh, updateMulchSlicks } from '../../vehicle/vehicles';
import { isBoat, stepIdleBoats } from '../../vehicle/boats';
import { stepSunk } from '../../vehicle/swim';
import { encodeGunWire } from '../../weapons/gunMods';
import { encodeLoadout, isStockLoadout, type Loadout } from '@lawn/glaze';
import type { Vehicle } from '../../types';
import type { Frame } from '../module';
import type { GameCtx } from '../ctx';
import type { FrameShared } from './shared';
import type { Tick } from './input';
import type { Moved } from './move';
import type { WeaponsFrame } from './weapons';

export type SimulateFrame = ReturnType<typeof createSimulateFrame>;
export type Simulated = ReturnType<SimulateFrame['step']>;

export function createSimulateFrame(ctx: GameCtx, shared: FrameShared, guns: WeaponsFrame) {
  const {
    st, stats, world, player, camera, quality, traffic, vehicles, viewForTraffic, craft, drivenVehicle, sky, npcs, watch, hud,
    radio, achievements, quests, taxi, modules, chase, jobs, fx, ambulances, stunts, highways, destructibles, vending, remotes,
    flora, encounters, nearMiss, atmosphere, shopFronts, underglowLights, weatherFrame, interiors, homeVisits, roofLife,
    raceTrack, dirtCountry, streetRacing, mountainRoutes, critters, hunting, cutscene, garages, gunStore, modKit, birding,
    introTour, lockup, phone, journal, weaponWheel, fishing, outskirts, worldSound, worldEvents, showroom, boatTraffic, wakes,
    fleet, net, weapons,
  } = ctx;
  const { talkersRunOver } = ctx.bullets;
  const { getOut } = ctx.entry;
  const { crackedUp } = ctx.death;
  const remoteMowers: Vehicle[] = [];
  let remoteMowersT = 0;
  let lastFootX = 0;
  let lastFootZ = 0;
  let lastHeatLevel = 0;
  let routeT = 0;
  // The look last sent to the other players (identity: a vehicle's look object changes on every change).
  let sentLook: Loadout | null | undefined;

  function step(t: Tick, m: Moved) {
    const { dt, now, inp, rawInp, timing, shooterSeat, hpBefore } = t;
    const { v, interiorHome, simX, simY, simZ } = m;
    // Biomes: a toast and an explorer count the first time each one is entered.
    const nowBiome = world.biomeAt(simX, simZ);
    if (nowBiome !== shared.biome) {
      shared.biome = nowBiome;
      hud.toast('Entering ' + BIOME_NAMES[shared.biome]);
      if (!shared.visitedBiomes.has(shared.biome)) {
        shared.visitedBiomes.add(shared.biome);
        void achievements.increment('gta-explorer');
      }
      const bandId = bandAchievement(shared.biome); if (bandId) void achievements.unlock(bandId);
    }

    // Everyone else.
    section('traffic');
    forEachBulkStep(timing, (d) => traffic.update(d, vehicles, world, simX, simZ, viewForTraffic()));
    section('vehicles');
    updateMulchSlicks(dt, vehicles);
    stepCoasting(vehicles, dt, world);
    craft.update(dt, drivenVehicle());
    sky.update(dt, simX, simY, simZ, drivenVehicle(), !player.vehicle);
    collideVehicles(vehicles, dt);
    stepKnock(vehicles, dt, world);
    for (const veh of vehicles) syncVehicleMesh(veh, dt);
    // The vehicles moved again above (bumps, knocks, the body's suspension heave): keep the player's gnome in its seat.
    if (player.vehicle) player.reseat?.();
    section('npcs');
    forEachBulkStep(timing, (d) => npcs.update(d, world, simX, simZ, vehicles));
    talkersRunOver(dt);
    section('police');

    const b = world.base;
    const inBase = simX > b.minX && simX < b.maxX && simZ > b.minZ && simZ < b.maxZ;
    if (inBase && !stats.trespassed) {
      stats.trespassed = true;
      watch.addHeat(HEAT.trespass);
      hud.banner('FORT SANDPIT: TRESPASSER');
      play('alarm');
    }
    if (!inBase) stats.trespassed = false;

    const damage = watch.update(dt, { playerX: simX, playerY: simY, playerZ: simZ, playerVehicle: v }, world);
    if (damage > 0) player.hurt(damage);
    const level = Math.floor(watch.heat);
    if (level > lastHeatLevel) {
      play('whistle');
      if (level >= 1) radio.news(`heat-${Math.min(4, level)}`);
      if (level === 4) {
        hud.banner('HOA ENFORCEMENT', 3000);
        hud.toast('4-Hat HOA Enforcement! Watch out for the HOA Van!', 4500);
      } else {
        // E23 L103: say how to lose them (the HUD's search circle and evade meter show the rest).
        hud.toast(level === 1 ? 'The Hat Watch has noticed you. Break line of sight and leave the search circle to lose them.' : `Hat Watch level ${level}!`);
      }
      if (level >= 3) void achievements.unlock('gta-three-hats');
    }
    lastHeatLevel = level;

    // Guns: on foot or driving, bullets fly from the crosshair along the camera's aim. No firing while falling.
    section('weapons');
    // Gun pose, holster, emotes and fidgets, aim, fire, casings, social, burning wrecks (app/frame/weapons.ts).
    const { gunOnFoot, gunRaised, aimPitch } = guns.step(dt, v, inp, shooterSeat); // wiring: app/frame/weapons.ts
    section('quests');
    quests.update(dt, interiorHome ? player.x : simX, interiorHome ? player.z : simZ);
    const taxiEvent = taxi.update(dt);
    section('jobs');
    // What the registered modules see this frame (app/module.ts Frame).
    const frameIn: Frame = { dt, now, x: simX, y: simY, z: simZ, player, vehicle: v, input: inp, rawInput: rawInp };
    modules.run('activities', frameIn); // wiring: app/modules/activities.ts
    if (taxiEvent === 'jump' && player.vehicle) chase.yaw = player.vehicle.yaw;
    else if (taxiEvent === 'dropoff' && player.vehicle && player.vehicle === taxi.vehicle()) getOut();
    // The route to the waypoint (an objective, or a giver pinned in the journal), along the roads, re-planned twice a second.
    routeT -= dt;
    if (routeT <= 0) {
      routeT = 0.5;
      const jobWp = jobs.waypoint();
      const wp = jobWp ?? ctx.workplaces?.waypoint() ?? quests.waypoint();
      const simY = player.vehicle ? player.vehicle.y : player.y;
      shared.route = wp ? { points: jobWp?.direct ? [{ x: simX, z: simZ }, { x: wp.x, z: wp.z }] : roadRoute(world.roads, { x: simX, z: simZ, y: showroom.home ? undefined : simY }, wp), color: wp.color } : null;
    }
    if (shared.route) shared.route.points[0] = { x: simX, z: simZ };
    section('world-life');
    modules.run('world-life', frameIn); // wiring: app/modules/worldLife.ts
    section('fx');
    fx.update(dt);
    section('world-life');
    ambulances.update(dt, simX, simZ);
    const stuntRes = stunts.update(dt, player, vehicles);
    highways.update(dt, player);
    if (stuntRes.jumpJustLanded) {
      chase.shake?.(0.28);
      npcs.cheerAt?.(player.x, player.z);
      if (v) v.boost = Math.min(100, (v.boost ?? 100) + 35);
    }
    destructibles.update(dt, player, vehicles);
    vending.update(dt, vehicles);
    // Other players' vehicles mow too (from their relayed poses): the list is refreshed every 10 frames.
    if (--remoteMowersT <= 0) {
      remoteMowersT = 10;
      remoteMowers.length = 0;
      if (remotes.count() > 0) for (const r of remotes.blips()) { const rv = remotes.vehicleOf(r.id); if (rv) remoteMowers.push(rv); }
    }
    flora.update(dt, vehicles, player, remoteMowers);
    world.updateLamps?.(dt, vehicles, simX, simZ, fx, play);
    encounters.update(dt, player, vehicles);

    nearMiss.update(dt, v, vehicles);

    section('atmosphere');
    atmosphere?.update(dt, simX, simZ, shared.biome, player.airborne || !!v?.spec.flies);
    shopFronts.update(atmosphere?.nightFactor() ?? 0);
    underglowLights?.update(vehicles, camera.position.x, camera.position.z, atmosphere?.nightFactor() ?? 0, quality.tier, performance.now() / 1000);
    weatherFrame(dt, simX, simZ, !interiorHome && !showroom.home);
    const nightF = atmosphere?.nightFactor() ?? 0;
    setTowerNight(nightF);
    updateHomeWindows(nightF);
    updateUndersides(nightF);
    interiors.update(dt);
    ctx.homeRuntime?.update(dt);
    if (!interiorHome) homeVisits.update(player.x, player.z);
    roofLife.update(dt);
    section('speedway');
    raceTrack.update(dt, v && !showroom.home ? v : null, simX, simZ, nightF);
    dirtCountry.update(dt, simX, simZ, nightF);
    streetRacing.update(dt, simX, simZ, nightF);
    mountainRoutes.update(dt, simX, simZ, nightF);
    shared.critterTime += dt;
    const footSpeed = v || dt <= 0 ? 0 : Math.hypot(player.x - lastFootX, player.z - lastFootZ) / dt;
    lastFootX = player.x;
    lastFootZ = player.z;
    section('critters');
    critters.update({
      dt, time: shared.critterTime, playerX: player.x, playerY: player.y, playerZ: player.z, playerVehicle: player.vehicle,
      playerSpeed: Math.min(30, footSpeed), vehicles, world, night: nightF, ammo: weapons.ammo,
    });
    hunting.update({
      dt, time: shared.critterTime, playerX: player.x, playerZ: player.z,
      onFoot: !player.vehicle && !st.mount && !player.airborne && !player.ragdolling, footSpeed: Math.min(30, footSpeed),
      vehicleSpeed: player.vehicle ? Math.abs(player.vehicle.speed) : 0, night: nightF, ammo: weapons.ammo,
      paused: cutscene.active || garages.isOpen() || gunStore.isOpen() || modKit.isOpen(),
    });
    section('birding');
    birding.update({
      dt, time: shared.critterTime, playerX: player.x, playerY: player.y, playerZ: player.z,
      onFoot: !player.vehicle && !st.mount && !player.airborne && !player.ragdolling && st.deathT <= 0, footSpeed: Math.min(30, footSpeed),
      vehicles, timeLabel: atmosphere?.timeLabel() ?? 'Noon', ammo: weapons.ammo,
      lookYaw: rawInp.camYaw, lookPitch: rawInp.camPitch, camYaw: chase.yaw, camPitch: chase.pitch,
      paused: cutscene.active || introTour.active || garages.isOpen() || gunStore.isOpen() || modKit.isOpen() || hunting.isOpen()
        || lockup.isOpen() || phone.isOpen() || journal.isOpen() || weaponWheel.isOpen() || craft.shop.isOpen() || ctx.econOpen(),
    });
    section('fishing');
    fishing.update({
      dt, time: shared.critterTime, playerX: player.x, playerY: player.y, playerZ: player.z, camYaw: chase.yaw,
      onFoot: !player.vehicle && !st.mount && !player.airborne && !player.ragdolling && !player.swimming && st.deathT <= 0,
      inBoat: !!player.vehicle && isBoat(player.vehicle) && !st.mount, boatSpeed: player.vehicle ? Math.abs(player.vehicle.speed) : 0,
      fire: !!rawInp.fire, timeLabel: atmosphere?.timeLabel() ?? 'Noon',
      paused: cutscene.active || introTour.active || garages.isOpen() || gunStore.isOpen() || modKit.isOpen() || hunting.isOpen()
        || birding.isOpen() || birding.viewing() || lockup.isOpen() || phone.isOpen() || journal.isOpen() || weaponWheel.isOpen() || ctx.econOpen()
        || craft.shop.isOpen() || st.deathT > 0,
    });
    {
      const fy = fishing.facing();
      if (fy !== null && !player.vehicle) player.yaw = fy;
    }
    section('pebblewick');
    outskirts.update({ dt, playerX: simX, playerZ: simZ, timeLabel: atmosphere?.timeLabel() ?? 'Noon', night: nightF });
    section('sound');
    worldSound.update({
      dt, time: shared.critterTime, listener: { x: simX, z: simZ, yaw: chase.yaw },
      player: { x: player.x, y: player.y, z: player.z, onFoot: !player.vehicle && !st.mount, grounded: player.grounded, airborne: player.airborne },
      playerVehicle: player.vehicle, vehicles, heat: Math.floor(watch.heat), ambulances: ambulances.sirens(), world,
      critters: critters.list, npcs: npcs.list, biome: shared.biome, night: nightF, timeLabel: atmosphere?.timeLabel() ?? 'Noon',
      district: districtAt(simX, simZ), eventKind: worldEvents.activeEvent()?.kind ?? null, cutscene: cutscene.active,
      shopOpen: garages.isOpen(),
      // Rain and snow beds (sound/ambience.ts): only on the map (not in interiors at x >= 5000) and with weather on.
      weather: isWeatherEnabled() && Math.abs(simX) < WORLD_HALF + 200 && Math.abs(simZ) < WORLD_HALF + 200 ? getWeather() : null,
      region: regionAt(simX, simZ),
    });
    section('world');
    setVehicleHeadlights(vehicles, nightF, showroom.lightsPreview ? showroom.vehicle : null);
    world.update(dt, simX, simZ, nightF);
    section('boats');
    stepIdleBoats(vehicles, dt, world);
    boatTraffic.update(dt, player, Math.floor(watch.heat));
    wakes.update(dt, vehicles);
    stepSunk(vehicles, dt, simX, simZ, repairVehicle);
    fleet.update(dt, player.vehicle);
    section('net');
    remotes.update(dt);
    st.hurtTimer = Math.max(0, st.hurtTimer - dt);
    const chuteOpen = player.airborne && player.chute > 0.5;
    net.setPose({
      x: simX, y: v ? simY : player.y, z: simZ, yaw: v ? v.yaw : player.yaw,
      veh: v ? VEHICLE_CODES.indexOf(v.kind) : -1, tint: v ? v.tint : 0,
      moving: !interiorHome && Math.abs(inp.moveX) + Math.abs(inp.moveY) > 0.1, aiming: gunOnFoot && gunRaised, hurt: st.hurtTimer > 0,
      chute: chuteOpen, ride: st.riding, pitch: aimPitch,
      ...(v && v.driver === 'player' && v.air ? { tilt: { pitch: v.air.pitch, roll: v.air.roll } } : {}),
    });
    // Online world sync (online/): emotes, activities, quarry, flocks, sky traffic, street events, the Sling-Lift.
    ctx.onlineSync?.update(dt, simX, simZ);
    // The look the player drives in goes out to the other players (a stock look sends nothing).
    const look = v && v.driver === 'player' && v.look && !isStockLoadout(v.look) ? v.look : null;
    if (look !== sentLook) {
      net.setLook(look ? encodeLoadout(look) : null);
      sentLook = look;
    }
    // The gun I hold and its Ammu-Gnation mods (net.ts sends it only when it changes).
    net.setGun(encodeGunWire(weapons.gun, weapons.loadoutOf(weapons.gun)));

    if (player.health < hpBefore && player.health > 0) {
      play('gnome-hit');
      chase.shake?.(0.14);
    }
    if (player.health <= 0 && st.deathT <= 0) crackedUp();
    return { level, stuntRes, chuteOpen };
  }

  return { step };
}
