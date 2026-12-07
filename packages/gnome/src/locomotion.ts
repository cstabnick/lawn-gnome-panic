// Weighted locomotion for a full gnome model: stride, weight shift, foot planting, lean.
//
// How it layers on `model.update`: every frame call `model.update(pose, dt)` FIRST with a grounded, walking pose
// (velocity from the speed), then `locomotion.update(frame, dt)`. model.update sets position, facing, the base walk
// cycle and rig.position.y; locomotion then overwrites the leg and arm swing with a speed-scaled, load-weighted gait
// and ADDS to the rig: rotation x/z as tracked deltas (so anything else on rig.rotation survives, like model.ts's own
// sway), rig.position.x (hip sway, owned here) and rig.position.y (foot-planting offset and weight bob; it relies on
// model.update re-assigning y each grounded frame). Airborne, seated or dead models should not be passed through it.
import type { GnomeModel } from './types';

export interface LocomotionFrame {
  /** Metres per second along the facing direction (>= 0). */
  speed: number;
  /** Carried weight 0..1 (0 = nothing, 1 = max load). */
  load01: number;
  /** Ground slope along the facing direction, rise over run (positive = uphill). */
  slope: number;
  /** Turn rate in rad/s (signed). */
  turnRate: number;
  /** Ground height under the model's origin, if known (for foot planting). */
  groundY?: number;
}

export interface Locomotion {
  update(frame: LocomotionFrame, dt: number): void;
  /** Start a stumble (trip) animation. */
  stumble(): void;
  readonly stumbling: boolean;
}

export const STUMBLE_SECONDS = 0.7;
const SPRINT_SPEED = 5.5;
const FOOT_DROP = 0.32; // pivot to boot sole, from model.ts
const MAX_PLANT = 0.15;
const MAX_SWING = 0.8;
const DEG = Math.PI / 180;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const smooth = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

export function createLocomotion(
  model: GnomeModel,
  opts?: { strideM?: number; heightAt?: (x: number, z: number) => number },
): Locomotion & { readonly phase: number } {
  const strideM = Math.max(0.1, opts?.strideM ?? 0.7);
  const heightAt = opts?.heightAt;

  let phase = 0; // radians; sin(phase) drives the legs, one cycle = two steps
  let amp = 0; // smoothed swing amplitude 0..1
  let lean = 0; // smoothed lean (radians, + = forward)
  let appliedPitch = 0;
  let appliedRoll = 0;
  let roll = 0;
  let stumbleT = -1;

  return {
    get phase() {
      return phase;
    },
    get stumbling() {
      return stumbleT >= 0;
    },
    stumble() {
      if (stumbleT < 0) stumbleT = 0;
    },
    update(frame, dt) {
      const speed = Math.max(0, frame.speed);
      const load = clamp(frame.load01, 0, 1);
      const rig = model.rig;
      const legL = model.legs?.left;
      const legR = model.legs?.right;
      const armL = model.arms?.left;
      const armR = model.arms?.right;
      const stopped = speed < 0.2;
      const speed01 = Math.min(1, speed / SPRINT_SPEED);

      // Phase: one step per strideM metres, a cycle is two steps. Stopped: ease to the nearest double-support pose (legs level, sin = 0).
      if (!stopped) {
        phase += (dt * speed * Math.PI) / strideM;
      } else {
        const target = Math.round(phase / Math.PI) * Math.PI;
        phase += (target - phase) * smooth(8, dt); // ~0.25 s to settle
      }
      amp += ((stopped ? 0 : Math.min(1, 0.35 + speed01)) - amp) * smooth(stopped ? 8 : 10, dt);
      const swing = Math.sin(phase) * amp * MAX_SWING * (1 - 0.2 * load);
      const sin2 = Math.cos(phase * 2);

      // Legs and arms (arms swing less when loaded: the pack holds them).
      let aL = 0;
      let aR = 0;
      if (legL) legL.rotation.x = aL = swing;
      if (legR) legR.rotation.x = aR = -swing;
      const armAmt = swing * 0.8 * (1 - 0.5 * load);
      let stumbleBell = 0;
      let stumblePitch = 0;
      if (stumbleT >= 0) {
        stumbleT += dt;
        if (stumbleT >= STUMBLE_SECONDS) stumbleT = -1;
        else {
          const u = stumbleT / STUMBLE_SECONDS;
          stumbleBell = Math.sin(Math.PI * u);
          stumblePitch = 25 * DEG * stumbleBell;
        }
      }
      if (armL) armL.rotation.x = -armAmt - 2.2 * stumbleBell;
      if (armR) armR.rotation.x = armAmt - 2.2 * stumbleBell;
      if (stumbleBell > 0) {
        if (legL) legL.rotation.x = aL = aL + 0.5 * stumbleBell;
        if (legR) legR.rotation.x = aR = aR - 0.3 * stumbleBell;
      }

      // Lean: forward with speed, pack weight pulls the torso, uphill forward / steep downhill backward.
      const leanTarget =
        12 * DEG * speed01 + 10 * DEG * load + clamp(frame.slope * 0.6, -0.25, 0.25) * (stopped ? 0.4 : 1);
      lean += (leanTarget - lean) * smooth(8, dt);
      const rollTarget = -clamp(frame.turnRate * speed * 0.012, -0.15, 0.15); // + turn (left) rolls toward +x = -rotation.z
      roll += (rollTarget - roll) * smooth(8, dt);

      const pitch = lean + stumblePitch;
      rig.rotation.x += pitch - appliedPitch;
      rig.rotation.z += roll - appliedRoll;
      appliedPitch = pitch;
      appliedRoll = roll;

      // Weight shift: hips sway sideways once per stride, body dips twice per stride, both stronger with load.
      rig.position.x = Math.sin(phase) * (0.015 + 0.02 * load) * amp;
      let y = -sin2 * (0.012 + 0.025 * load) * amp;

      // Foot planting: lift of a swinging foot relative to rest, and (with terrain) the floor under it.
      const lift = (a: number): number => FOOT_DROP * (1 - Math.cos(a));
      const obj = model.object;
      const base = frame.groundY ?? obj.position.y;
      const delta = (a: number, side: number): number => {
        if (!heightAt) return 0;
        const yaw = obj.rotation.y;
        const f = Math.sin(a) * FOOT_DROP;
        const x = obj.position.x + Math.sin(yaw) * f + Math.cos(yaw) * 0.1 * side;
        const z = obj.position.z + Math.cos(yaw) * f - Math.sin(yaw) * 0.1 * side;
        return heightAt(x, z) - base;
      };
      const clearL = lift(aL) - delta(aL, 1);
      const clearR = lift(aR) - delta(aR, -1);
      y -= clamp(Math.min(clearL, clearR), -MAX_PLANT, MAX_PLANT);
      rig.position.y += y;
    },
  };
}
