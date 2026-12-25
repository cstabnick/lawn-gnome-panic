// Third-person over-the-shoulder chase camera (on foot, like GTA). Orbit yaw/pitch are driven by look input,
// drift back behind the target after a pause, and the camera pulls in against walls and never dips under terrain.
import * as THREE from 'three';
import type { InputFrame, Vec3 } from '../game/types';
import type { Box } from './buildings';
import { angleDelta, behindYaw, forwardOf, normalizeAngle, rightOf, segmentBoxHit, type V3 } from './cameraMath';

export { angleDelta, behindYaw, segmentBoxHit } from './cameraMath';

/** Tuning for the chase camera. Exported (and mutable) so it can be tuned in one place. */
export const CHASE = {
  distance: 6,          // m, pivot to camera at rest
  minDistance: 0.8,     // m, closest the camera pulls in before it lifts instead
  shoulder: 0.7,        // m, pivot offset to the camera's right
  lookHeight: 1.8,      // m, pivot height above the target origin
  lookAhead: 6,         // m, the look point sits this far ahead of the pivot
  fov: 62,              // degrees
  pitch: 0.2,           // rad, default pitch (positive looks down)
  pitchMin: -0.35,
  pitchMax: 0.9,
  followAfter: 1.2,     // s without look input before the yaw drifts back
  followRate: 1.4,      // rad/s drift rate
  moveThreshold: 0.1,   // |moveX|+|moveY| needed for the drift
  smoothing: 10,        // position follow rate (1/s), used when not pulled in
  wallPad: 0.25,        // m, colliders are inflated by this for the wall test
  pullBackOff: 0.05,    // m, stop this far short of the hit
  recoverRate: 4,       // m/s, distance eases back out after a pull-in
  groundClearance: 0.4, // m, camera stays this far above terrain
  maxLift: 3,           // m, most the camera rises when pinned against a wall
  maxDt: 0.1,           // s, dt clamp
};

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

export function createChaseCamera(camera: THREE.PerspectiveCamera): {
  update(target: Vec3, yaw: number, input: InputFrame, dt: number, colliders: Box[], heightAt: (x: number, z: number) => number): void;
} {
  camera.fov = CHASE.fov;
  camera.updateProjectionMatrix();

  let orbitYaw = 0;
  let pitch = CHASE.pitch;
  let idle = 0;
  let curDist = CHASE.distance;
  let initialized = false;
  const pos = new THREE.Vector3();

  return {
    update(target, yaw, input, dtRaw, colliders, heightAt) {
      const dt = clamp(dtRaw, 0, CHASE.maxDt);

      if (!initialized) {
        orbitYaw = behindYaw(yaw);
        idle = 0;
        initialized = true;
      }

      // Look input rotates the orbit; any look input restarts the idle timer.
      // Turning right lowers yaw (right = (-cos yaw, sin yaw)), so look right = yaw down.
      if (Math.abs(input.lookX) + Math.abs(input.lookY) > 1e-3) {
        orbitYaw = normalizeAngle(orbitYaw - input.lookX * dt);
        pitch = clamp(pitch + input.lookY * dt, CHASE.pitchMin, CHASE.pitchMax);
        idle = 0;
      } else {
        idle += dt;
      }

      // Drift back behind the target's facing while it moves and the player is not looking around.
      const moving = Math.abs(input.moveX) + Math.abs(input.moveY) > CHASE.moveThreshold;
      if (moving && idle >= CHASE.followAfter) {
        const d = angleDelta(orbitYaw, behindYaw(yaw));
        const step = Math.sign(d) * Math.min(Math.abs(d), CHASE.followRate * dt);
        orbitYaw = normalizeAngle(orbitYaw + step);
      }

      // Pivot: target origin, lifted to look height and offset to the camera's right shoulder.
      const fwd = forwardOf(orbitYaw);
      const rt = rightOf(orbitYaw);
      const pivot: V3 = {
        x: target.x + rt.x * CHASE.shoulder,
        y: target.y + CHASE.lookHeight,
        z: target.z + rt.z * CHASE.shoulder,
      };
      // Unit direction from pivot to camera at the current pitch.
      const cp = Math.cos(pitch);
      const dir: V3 = { x: -fwd.x * cp, y: Math.sin(pitch), z: -fwd.z * cp };

      // Wall push-out against the full-length segment.
      const full = CHASE.distance;
      const far: V3 = { x: pivot.x + dir.x * full, y: pivot.y + dir.y * full, z: pivot.z + dir.z * full };
      let hitT: number | null = null;
      for (const box of colliders) {
        const t = segmentBoxHit(pivot, far, box, CHASE.wallPad);
        if (t !== null && (hitT === null || t < hitT)) hitT = t;
      }
      const hitting = hitT !== null;
      let goal = full;
      let lift = 0;
      if (hitT !== null) {
        const hitDist = hitT * full - CHASE.pullBackOff;
        goal = Math.max(CHASE.minDistance, hitDist);
        if (hitDist < CHASE.minDistance) lift = clamp(CHASE.minDistance - hitDist, 0, CHASE.maxLift);
      }

      // Distance: snap in when pulled in, ease back out at recoverRate.
      if (goal < curDist) curDist = goal;
      else curDist = Math.min(goal, curDist + CHASE.recoverRate * dt);

      const want = new THREE.Vector3(
        pivot.x + dir.x * curDist,
        pivot.y + dir.y * curDist + lift,
        pivot.z + dir.z * curDist,
      );
      const floor = heightAt(want.x, want.z) + CHASE.groundClearance;
      if (want.y < floor) want.y = floor;

      if (!initialized || hitting || !pos.lengthSq()) pos.copy(want);
      else pos.lerp(want, 1 - Math.exp(-dt * CHASE.smoothing));
      camera.position.copy(pos);

      camera.lookAt(
        pivot.x + fwd.x * CHASE.lookAhead,
        pivot.y,
        pivot.z + fwd.z * CHASE.lookAhead,
      );
    },
  };
}
