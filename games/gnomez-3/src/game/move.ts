// Weighted on-foot movement (pure). GTA-like free movement relative to the camera, with the heft of a gnome
// carrying a load: slow to get going, wide turns at speed, planted stops, uphill drag, a lean into a vault.
import { MOVE } from '../config';
import { angleDelta, forwardOf, normalizeAngle, rightOf } from '../view/cameraMath';
import type { InputFrame, PlayerState } from './types';

/** Feel constants that are not in MOVE. */
export const FEEL = {
  deadzone: 0.08,          // stick magnitude below which there is no desire
  walkRange: 0.55,         // stick magnitude below which the gnome walks
  sprintMinStick: 0.5,     // sprint needs at least this much stick
  crouchMul: 0.6,          // crouch speed as a share of walk
  walkMinScale: 0.35,
  loadMulMin: 0.62,        // speed multiplier at MOVE.loadKgMax
  slopeProbeM: 0.6,
  slopeSteepMul: 0.3,      // uphill multiplier at slope >= 1
  alignMin: 0.2,
  alignCutoffRad: (100 * Math.PI) / 180,
  stumbleSpeedShare: 0.85, // of sprint * loadMul
  stumbleErrRad: 2.4,
  stumbleS: 0.7,
  stumbleSpeedMul: 0.4,
  vaultMinSpeed: 1.5,
  vaultDurationS: 0.55,
  vaultRiseM: 0.55,
  vaultMinForward: 2.6,
  turnStandstillSpeed: 0.3,
  maxDt: 0.1,
} as const;

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

const KNOCK_MAX = 10;
const KNOCK_DECAY = 8;
const KNOCK_STOP = 0.05;

/** Shoves the on-foot player by (vx, vz) m/s; the total knock speed is clamped to 10 m/s and decays in stepMove. */
export function knockPlayer(p: PlayerState, vx: number, vz: number): void {
  let kx = (p.knockX ?? 0) + vx, kz = (p.knockZ ?? 0) + vz;
  const sp = Math.hypot(kx, kz);
  if (sp > KNOCK_MAX) { const k = KNOCK_MAX / sp; kx *= k; kz *= k; }
  p.knockX = kx;
  p.knockZ = kz;
}

/**
 * Advances `p` by `dt` seconds. `camYaw` is the camera heading (forward = (sin camYaw, 0, cos camYaw)); the stick
 * (moveX right, moveY forward) is camera-relative. Defaults to `p.yaw` (stick relative to the gnome).
 */
export function stepMove(
  p: PlayerState,
  input: InputFrame,
  dt: number,
  ground: { heightAt(x: number, z: number): number; slopeAt(x: number, z: number): number },
  camYaw: number = p.yaw,
): void {
  dt = clamp(Number.isFinite(dt) ? dt : 0, 0, FEEL.maxDt);

  // 1. Stick -> desired direction.
  const m = Math.min(1, Math.hypot(input.moveX, input.moveY));
  const desire = m >= FEEL.deadzone;
  let desiredYaw = p.yaw;
  if (desire) {
    const f = forwardOf(camYaw);
    const r = rightOf(camYaw);
    const dx = f.x * input.moveY + r.x * input.moveX;
    const dz = f.z * input.moveY + r.z * input.moveX;
    if (dx !== 0 || dz !== 0) desiredYaw = Math.atan2(dx, dz);
  }
  const headingErr = desire ? angleDelta(p.yaw, desiredYaw) : 0;
  const absErr = Math.abs(headingErr);

  // 2. Stance and base speed.
  let base: number;
  if (input.crouch) {
    p.stance = 'crouch';
    base = FEEL.crouchMul * MOVE.walk;
  } else if (input.sprint && m > FEEL.sprintMinStick) {
    p.stance = 'sprint';
    base = MOVE.sprint;
  } else if (m < FEEL.walkRange) {
    p.stance = 'walk';
    base = MOVE.walk;
  } else {
    p.stance = 'jog';
    base = MOVE.jog;
  }
  if (m < FEEL.walkRange && p.stance !== 'sprint') base *= Math.max(FEEL.walkMinScale, m / FEEL.walkRange);
  base *= p.speedMul ?? 1;

  // 3. Load.
  const loadT = clamp((p.loadKg - MOVE.loadKgFree) / (MOVE.loadKgMax - MOVE.loadKgFree), 0, 1);
  const loadMul = lerp(1, FEEL.loadMulMin, loadT);

  // 4. Slope along the current facing.
  const fwd = forwardOf(p.yaw);
  const probe = FEEL.slopeProbeM;
  const s = (ground.heightAt(p.pos.x + fwd.x * probe, p.pos.z + fwd.z * probe) - ground.heightAt(p.pos.x, p.pos.z)) / probe;
  let slopeMul = 1;
  if (s > 0) {
    slopeMul = s < 0.5 ? lerp(1, MOVE.slopeUpMul, s / 0.5) : lerp(MOVE.slopeUpMul, FEEL.slopeSteepMul, clamp((s - 0.5) / 0.5, 0, 1));
  } else if (s < 0) {
    slopeMul = lerp(1, MOVE.slopeDownMul, clamp(-s / 0.5, 0, 1));
  }

  // 7a. Stumble trigger: a near-reverse at full sprint.
  if (p.stumbleT <= 0) {
    p.stumbleT = 0;
    if (desire && p.speed > FEEL.stumbleSpeedShare * MOVE.sprint * loadMul && absErr > FEEL.stumbleErrRad) {
      p.stumbleT = FEEL.stumbleS;
      p.speed *= FEEL.stumbleSpeedMul;
    }
  }
  const stumbling = p.stumbleT > 0;

  // 8a. Vault start.
  if (input.jumpVault && p.vaultT === 0 && p.speed >= FEEL.vaultMinSpeed && !input.crouch) p.vaultT = 0.001;
  const vaulting = p.vaultT > 0;

  // 5. Turning, limited by the current speed.
  const speedT = clamp((p.speed - MOVE.walk) / (MOVE.sprint - MOVE.walk), 0, 1);
  let rate = p.speed < FEEL.turnStandstillSpeed ? MOVE.turnRateLow : lerp(MOVE.turnRateLow, MOVE.turnRateHigh, speedT);
  if (vaulting) rate = Math.min(rate, MOVE.turnRateHigh);
  if (stumbling) rate *= 0.5;
  let turned = 0;
  if (desire && dt > 0) {
    turned = clamp(headingErr, -rate * dt, rate * dt);
    p.yaw = normalizeAngle(p.yaw + turned);
  }
  p.turnRate = dt > 0 ? turned / dt : 0;

  // 6. Speed along the facing.
  if (desire) {
    const alignMul = absErr < FEEL.alignCutoffRad ? clamp(Math.cos(absErr), FEEL.alignMin, 1) : FEEL.alignMin;
    let target = base * loadMul * slopeMul * alignMul;
    if (stumbling) target = Math.min(target, MOVE.walk);
    if (p.speed < target) {
      const accelS = lerp(MOVE.accelWalkS, MOVE.accelSprintS, clamp((target - MOVE.walk) / (MOVE.sprint - MOVE.walk), 0, 1)) / loadMul;
      p.speed = Math.min(target, p.speed + (target / accelS) * dt);
    } else {
      p.speed = Math.max(target, p.speed - (Math.max(p.speed, MOVE.jog) / (MOVE.stopS * 2)) * dt);
    }
  } else {
    p.speed = Math.max(0, p.speed - (Math.max(p.speed, MOVE.jog) / MOVE.stopS) * dt);
  }

  // 7b / 8b. Timers.
  if (stumbling) p.stumbleT = Math.max(0, p.stumbleT - dt);
  let vaultOffset = 0;
  if (vaulting) {
    if (p.speed < FEEL.vaultMinForward) p.speed = FEEL.vaultMinForward;
    p.vaultT += dt / FEEL.vaultDurationS;
    if (p.vaultT >= 1) p.vaultT = 0;
    else vaultOffset = FEEL.vaultRiseM * Math.sin(Math.PI * p.vaultT);
  }

  // 9. Integrate.
  p.vel.x = Math.sin(p.yaw) * p.speed;
  p.vel.z = Math.cos(p.yaw) * p.speed;
  p.vel.y = 0;
  p.pos.x += p.vel.x * dt;
  p.pos.z += p.vel.z * dt;
  if (p.knockX !== undefined && p.knockZ !== undefined && (p.knockX !== 0 || p.knockZ !== 0)) {
    p.pos.x += p.knockX * dt;
    p.pos.z += p.knockZ * dt;
    const f = Math.exp(-KNOCK_DECAY * dt);
    p.knockX *= f;
    p.knockZ *= f;
    if (Math.hypot(p.knockX, p.knockZ) < KNOCK_STOP) { p.knockX = 0; p.knockZ = 0; }
  }
  p.pos.y = ground.heightAt(p.pos.x, p.pos.z) + vaultOffset;
}
