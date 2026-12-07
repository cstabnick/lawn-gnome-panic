// Poses the scene's actors, vehicles, props and the bodega corner from one sampled frame. Moved verbatim from director.ts
// (epic 9).
import * as THREE from 'three';
import { clamp } from '../../core/math';
import { gnomeState } from '../../npc/gnomes';
import { stepMount } from '../../vehicle/mount';
import { setDoorOpen } from '../../vehicle/vehicles';
import { drawMountPose, poseActor } from '../actors';
import { poseSceneVehicle, seatLocal } from '../sceneVehicles';
import type { SceneFrame } from '../script';
import type { Playing } from './playing';

/** Actors: a running mount sequence drives the model; otherwise the sample does. */
export function poseActors(c: Playing, frame: SceneFrame, dt: number): void {
  for (const [id, rec] of c.actors) {
    const s = frame.actors[id];
    if (!s) continue;
    const m = c.mounts.get(id);
    if (m && !m.done) {
      const f = stepMount(m.seq, dt);
      drawMountPose(rec.a, f.pose, dt);
      if (f.door) setDoorOpen(m.seq.vehicle, f.door.pivot, f.door.open);
      if (f.done) m.done = true;
      continue;
    }
    if (m && m.done && s.mount) continue; // the sequence finished before its step: hold its last pose (never back in the seat)
    if (s.seatedIn) {
      const vr = c.vehicles.get(s.seatedIn);
      if (vr) {
        poseActor(rec.a, s, dt, c.clock, { object: vr.v.object, local: seatLocal(vr.v, s.seat), vehicle: vr.v, index: s.seat });
        continue;
      }
    }
    if (s.mount) continue; // a finished mount still on the sample: hold the last pose
    poseActor(rec.a, s, dt, c.clock);
  }
}

/** Vehicles: pose, engine hum by distance from the camera. */
export function poseVehicles(c: Playing, frame: SceneFrame, dt: number, camera: THREE.PerspectiveCamera): void {
  for (const [id, vr] of c.vehicles) {
    const s = frame.vehicles[id];
    if (!s) continue;
    poseSceneVehicle(vr.v, s, dt);
    const dist = camera.position.distanceTo(new THREE.Vector3(s.x, s.y, s.z));
    vr.engine.set(clamp(Math.abs(s.speed) / vr.v.spec.maxSpeed, 0, 1), s.visible ? clamp(1 - dist / 50, 0, 1) : 0);
  }
}

/** Props: visibility, position and yaw from the sample. */
export function poseProps(c: Playing, frame: SceneFrame): void {
  for (const [id, obj] of c.props) {
    const s = frame.props[id];
    if (!s) continue;
    obj.visible = s.visible;
    obj.position.set(s.x, s.y, s.z);
    obj.rotation.y = s.yaw;
  }
}

/** Bodega corner: the keeper sweeps, the cat turns, like the old dialogue cutscene. */
export function poseBodega(c: Playing, dt: number): void {
  if (c.built?.bodega) {
    const { keeper, cat } = c.built.bodega;
    const sweep = Math.sin(c.clock * 2.2) * 0.35;
    keeper.update(gnomeState(-0.7 + sweep, 0, -2.1, 0.2, 0, false), dt);
    keeper.arms.left.rotation.set(-0.7, 0, -0.2);
    keeper.arms.right.rotation.set(-0.7 + Math.sin(c.clock * 4.4) * 0.2, 0, 0.2);
    cat.rotation.y = Math.sin(c.clock * 2.6) * 0.25;
  }
}
