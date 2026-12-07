// The scene's stage: spawns its actors, vehicles and props, dims the world's lights for a room, and tears it all down
// when the scene ends. Moved verbatim from director.ts (epic 9).
import * as THREE from 'three';
import { buildPrefab } from '@lawn/prefabs';
import type { GnomeLook } from '@lawn/gnome';
import { heightAt } from '../../terrain/terrain';
import { createStageActor, removeStageActor } from '../actors';
import { castOf } from '../cast';
import { ROOM_ORIGIN, fitPrefab } from '../rooms';
import { handBackAircraft, poseSceneVehicle, removeSceneVehicle, spawnSceneVehicle, vehicleGroundFor } from '../sceneVehicles';
import type { Vec3 } from '../script';
import { sampleFrame } from '../timeline';
import type { Playing, SceneDeps } from './playing';

export const ZERO = new THREE.Vector3();

/** A scene point in world coordinates (room points are room-local). */
export function worldOf(c: Playing, p: Vec3): THREE.Vector3 {
  return new THREE.Vector3(p[0], p[1], p[2]).add(c.room ? ROOM_ORIGIN : ZERO);
}

/** Dims every light of the world that is not part of the room's stage (room stages only). */
export function lightsDim(c: Playing, scene: THREE.Scene): void {
  scene.traverse((o) => {
    const l = o as THREE.Light;
    if (l.isLight && !c.stage.getObjectById(l.id)) {
      c.lightsSaved.push({ l, i: l.intensity });
      l.intensity *= 0.3;
    }
  });
}

/** Spawns the scene's actors into the stage. */
export function spawnActors(c: Playing, playerLook: GnomeLook | null): void {
  const { script, room, stage } = c;
  for (const def of script.actors ?? []) {
    const cast = castOf(def, { room, playerLook });
    c.actors.set(def.id, { a: createStageActor(stage, def, cast), cast, def });
  }
}

/** Vehicles: the player's own, or spawned. Room stages have none. */
export function spawnVehicles(c: Playing, deps: SceneDeps): void {
  const { script, room } = c;
  for (const def of script.vehicles ?? []) {
    if (room) {
      console.warn(`[director] vehicle "${def.id}" skipped: no vehicles on a room stage`);
      continue;
    }
    const engine = deps.cue.engine();
    const pv = def.from === 'player' ? deps.hooks.playerVehicle?.() : null;
    if (pv) {
      const [x, z] = def.at.length === 2 ? def.at : [def.at[0], def.at[2]];
      pv.x = x;
      pv.z = z;
      pv.y = def.at.length === 3 ? def.at[1] : vehicleGroundFor(pv.kind, x, z);
      pv.yaw = def.yaw ?? 0;
      // Owned by the scene while it plays: a driving pose sets driver 'npc', and live traffic must not take it over.
      const ownedBefore = pv.questOwned;
      pv.questOwned = true;
      c.vehicles.set(def.id, { v: pv, spawned: false, keep: false, driverBefore: pv.driver, ownedBefore, engine });
    } else {
      const v = spawnSceneVehicle(deps.scene, def);
      c.vehicles.set(def.id, { v, spawned: true, keep: !!def.keep, driverBefore: v.driver, ownedBefore: false, engine });
    }
  }
}

/** Spawns the scene's props into the stage (hidden ones start invisible). */
export function spawnProps(c: Playing): void {
  for (const def of c.script.props ?? []) {
    const obj = def.size !== undefined
      ? fitPrefab(def.prefab, def.size, def.by ?? 'w').obj
      : buildPrefab(def.prefab, { lights: false });
    obj.visible = !def.hidden;
    c.stage.add(obj);
    c.props.set(def.id, obj);
  }
}

/**
 * Tears the stage down when a scene ends: hands vehicles back (or keeps them), removes actors and props, restores the
 * world's lights, sky, weather, hidden objects and camera fov. The director does the rest (phase, onDone).
 */
export function teardownStage(c: Playing, camera: THREE.PerspectiveCamera, deps: SceneDeps): void {
  const { scene, hooks, cue, voice, ov } = deps;
  const fin = sampleFrame(c.tl, c.tl.duration, c.env);
  const world = !c.room;

  for (const [id, vr] of c.vehicles) {
    const s = fin.vehicles[id];
    if (s) poseSceneVehicle(vr.v, s, 0);
    vr.engine.stop();
    if (vr.spawned) {
      if (vr.keep && world) {
        vr.v.driver = 'none';
        hooks.adoptVehicle?.(vr.v);
      } else {
        removeSceneVehicle(scene, vr.v);
      }
    } else {
      // The player's own vehicle: put its driver back and give the game a fresh chassis.
      vr.v.driver = vr.driverBefore;
      vr.v.questOwned = vr.ownedBefore;
      if (world) handBackAircraft(vr.v, heightAt(vr.v.x, vr.v.z));
      hooks.resetVehicle?.(vr.v);
    }
  }

  for (const [id, rec] of c.actors) {
    const s = fin.actors[id];
    if (world && rec.def.player && s && !s.seatedIn && !s.mount) hooks.placePlayer?.(s.x, s.z, s.yaw);
    removeStageActor(rec.a);
  }
  for (const obj of c.props.values()) obj.removeFromParent();
  c.stage.removeFromParent();

  for (const s of c.lightsSaved) s.l.intensity = s.i;
  scene.background = c.savedBg;
  scene.fog = c.savedFog;
  if (c.savedFov !== null) {
    camera.fov = c.savedFov;
    camera.updateProjectionMatrix();
  }

  cue.stopAll();
  voice.stop();
  c.subtitles.destroy();
  ov.hideIntro();
  if (world) hooks.setPlayerVisible?.(true);
  if (world && c.script.sky) hooks.setSky?.(null);
  if (c.weatherPinned) hooks.setWeather?.(null);
  for (const h of c.hidden) h.obj.visible = h.was;
  hooks.onScene?.(null);
  ov.timeEl.style.opacity = '0';
}
