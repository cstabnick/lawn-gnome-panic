// The frame while a cutscene owns the screen (moved verbatim out of app.ts, epic 4 wave D): the live scene's clear zones,
// the ambient world kept running round a live-world scene, and the sky and birds under any scene. Not wired into
// appWiring.test.ts on purpose: these updates only run under a scene, as before (they were never in the frame's list).
import { districtAt } from '../../worldBuild/districts';
import { heightAt } from '../../terrain/terrain';
import { setTowerNight } from '../../towers';
import { setVehicleHeadlights, syncVehicleMesh } from '../../vehicle/vehicles';
import type { LiveWorld } from '../../cutscene/liveArea';
import type { Vehicle } from '../../types';
import type { GameCtx } from '../ctx';
import type { FrameShared } from './shared';

export type LiveWorldFrame = ReturnType<typeof createLiveWorldFrame>;

export function createLiveWorldFrame(ctx: GameCtx, shared: FrameShared) {
  const {
    camera, traffic, npcs, sky, ambientGnomes, plResidents, shopLife, plLife, living, world, atmosphere, weatherFrame, critters,
    vehicles, worldSound, player, ambulances, fx, remotes, birding, weapons, chase, viewForTraffic,
  } = ctx;
  /** The clear zones handed to traffic and pedestrians (the playing live scene's), so they are set and cleared once. */
  let liveZones: LiveWorld | null = null;
  /** Parked vehicles hidden because they stood in a live scene's clear zones; shown again when it ends. */
  let liveHidden: Vehicle[] = [];
  function syncLiveZones(live: LiveWorld | null): void {
    if (live === liveZones) return;
    liveZones = live;
    traffic.setKeepOut?.(live ? live.zones : null);
    npcs.setKeepOut?.(live ? live.zones : null);
    for (const veh of liveHidden) veh.object.visible = true;
    liveHidden = [];
    if (live) {
      for (const veh of vehicles) {
        if (veh.driver !== 'none' || veh.questOwned || !veh.object.visible) continue;
        if (!live.zones.some((k) => Math.hypot(veh.x - k.x, veh.z - k.z) < k.r + veh.spec.radius)) continue;
        veh.object.visible = false;
        liveHidden.push(veh);
      }
    }
  }

  /**
   * A live-world cutscene (SceneScript.world, cutscene/liveArea.ts): the ambient world keeps running round the scene,
   * centred on it, while the player stays safe. No Hat Watch, no damage, no guns, no quests, no player physics: only
   * traffic, pedestrians, critters, the sky, world sounds and effects. The player's own vehicle, when the scene drives
   * it, is owned by the scene (questOwned) so traffic leaves it alone.
   */
  function liveWorldFrame(dt: number, live: LiveWorld): void {
    // Centred on the camera, so a scene that cuts across town has traffic wherever it looks.
    const cx = camera.position.x;
    const cz = camera.position.z;
    traffic.update(dt, vehicles, world, cx, cz, viewForTraffic());
    npcs.update(dt, world, cx, cz, vehicles);
    sky.update(dt, cx, camera.position.y, cz, null, false);
    // Far away as the "player": no chatter bubbles pop up in a scene's frame.
    ambientGnomes.update(dt, 1e6, 1e6);
    plResidents.update(dt, 1e6, 1e6);
    shopLife.update(dt, 1e6, 1e6);
    plLife.update(dt, 1e6, 1e6, 0);
    living.update(dt, 1e6, 1e6, false, 0, true);
    const liveBiome = world.biomeAt(cx, cz);
    atmosphere?.update(dt, cx, cz, liveBiome, false);
    weatherFrame(dt, cx, cz, false);
    const nightF = atmosphere?.nightFactor() ?? 0;
    setTowerNight(nightF);
    shared.critterTime += dt;
    critters.update({
      dt, time: shared.critterTime, playerX: live.x, playerY: heightAt(live.x, live.z), playerZ: live.z, playerVehicle: null,
      playerSpeed: 0, vehicles, world, night: nightF,
    });
    const ambient = vehicles.filter((veh) => !veh.questOwned);
    worldSound.update({
      dt, time: shared.critterTime,
      listener: { x: camera.position.x, z: camera.position.z, yaw: Math.atan2(-camera.matrixWorld.elements[8], -camera.matrixWorld.elements[10]) },
      player: { x: player.x, y: player.y, z: player.z, onFoot: false, grounded: true, airborne: false },
      playerVehicle: null, vehicles: ambient, heat: 0, ambulances: ambulances.sirens(), world,
      critters: critters.list, npcs: npcs.list, biome: liveBiome, night: nightF, timeLabel: atmosphere?.timeLabel() ?? 'Noon',
      district: districtAt(cx, cz), eventKind: null, cutscene: true, shopOpen: false,
    });
    setVehicleHeadlights(ambient, nightF, null);
    world.update(dt, cx, cz, nightF);
    fx.update(dt);
    remotes.update(dt);
  }

  /**
   * Cutscene frames: the NPC aircraft (and the banners they tow) and the bird flocks keep flying under any scene, so
   * nothing hangs frozen in the air while something else moves. A live scene already steps the sky and critters in
   * liveWorldFrame (and advances shared.critterTime); a plain scene steps the sky here and advances shared.critterTime itself.
   */
  function cutsceneSkyFrame(dt: number, live: LiveWorld | null): void {
    if (!live) {
      sky.update(dt, camera.position.x, camera.position.y, camera.position.z, null, false);
      shared.critterTime += dt;
      // The world clock stands still under a plain scene, but the drawn sky still runs (a time-lapse, weather).
      atmosphere?.render(dt, camera.position.x, camera.position.z, world.biomeAt(camera.position.x, camera.position.z));
      weatherFrame(dt, camera.position.x, camera.position.z, false);
    }
    for (const v of sky.aircraft()) syncVehicleMesh(v, dt);
    birding.update({
      dt, time: shared.critterTime,
      playerX: live ? live.x : player.x, playerY: live ? heightAt(live.x, live.z) : player.y, playerZ: live ? live.z : player.z,
      onFoot: false, footSpeed: 0, vehicles, timeLabel: atmosphere?.timeLabel() ?? 'Noon', ammo: weapons.ammo,
      lookYaw: 0, lookPitch: 0, camYaw: chase.yaw, camPitch: chase.pitch, paused: true,
    });
  }

  return { syncLiveZones, liveWorldFrame, cutsceneSkyFrame, get liveZones() { return liveZones; } };
}
