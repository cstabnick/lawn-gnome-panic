// The entry pose (getting into a vehicle), solved from the world instead of played from a table:
//  - the arm nearest the door reaches for its handle (pitch from the handle's height, sideways swing from where it is),
//  - the other arm reaches for the rim,
//  - a moving vehicle pulls the body along (it leans into the motion while reaching and climbing),
//  - through the climb the body tucks forward, and once seated the body follows the seat-weight spring (signals.lean).
// Plays through animator.playLayer, so it blends in and out like a keyframe row. Pure: no three.js.
import { lerp, type Signals } from '@lawn/procedural';
import type { AnimPose } from '../types';
import { clampArmZ } from '../armClear';
import { BODY } from './climb';
import { createProceduralLayer, toSignals, type ProceduralLayer, type WorldSignals } from './layer';

/** Shoulder height of the gnome model (m), see armClear.ts. */
const SHOULDER_Y = 0.62;
/** Forward lean (rad) a vehicle at ENTER_FULL_SPEED pulls the body into while the gnome reaches or climbs. */
export const ENTER_SPEED_LEAN = 0.2;
/** The vehicle speed (m/s) at which the speed lean is full. */
export const ENTER_FULL_SPEED = 12;
/** Extra forward tuck (rad) at the top of the climb. */
const CLIMB_TUCK = 0.3;
/** Hand height range (rad of arm pitch): -1.57 is straight forward, -2.6 reaches high, -0.6 low. */
const ARM_PITCH_MIN = -2.6;
const ARM_PITCH_MAX = -0.6;
/** Largest sideways swing of the reaching arm (rad). */
const ARM_SWING = 1.0;

const clamp = (n: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, n));

/** Which arm the door is on, for a target in the gnome's frame (x = its left). */
export function nearArm(target: { x: number }): 'armL' | 'armR' {
  return target.x >= 0 ? 'armL' : 'armR';
}

/** The entry pose for a game-side world: converts at the seam (toSignals), then solves. For tests and tools. */
export const solveEnter = (w: WorldSignals): AnimPose => solveEnterSignals(toSignals(w));

const num = (v: number | number[] | undefined): number => (typeof v === 'number' ? v : 0);

/** The crawl: the body pitched this far (rad) about the feet when fully down, lowered this much (m), and the stride of a hand or knee (m of travel per cycle). */
export const CRAWL = { pitch: 1.25, lift: 0.13, stride: 0.56, swing: 0.35, knee: -0.45, kneeSwing: 0.3 } as const;

/**
 * The pose on hands and knees (W5-5), `c` in 0..1 how far down the body is: the body pitched forward about the feet, the arms
 * pointing straight down to the surface and the legs trailing with the knees on it, the hands and knees stepping across each
 * other as `gait` (radians, one cycle per CRAWL.stride of travel) goes round. At 0 it is the upright rest pose.
 */
export function crawlPose(c: number, gait: number): AnimPose {
  const pitch = CRAWL.pitch * c;
  const g = Math.sin(gait) * c;
  return {
    body: [pitch, 0, 0],
    // An arm turned back by the body's pitch points straight down in the world; the swing alternates the hands.
    armL: [-pitch - CRAWL.swing * g, 0, 0.1 * c],
    armR: [-pitch + CRAWL.swing * g, 0, -0.1 * c],
    // The knees come forward under the hips, the opposite knee to each hand.
    legL: [CRAWL.knee * c + CRAWL.kneeSwing * g, 0, 0.05 * c],
    legR: [CRAWL.knee * c - CRAWL.kneeSwing * g, 0, -0.05 * c],
    lift: CRAWL.lift * c,
  };
}

const PARTS5 = ['body', 'armL', 'armR', 'legL', 'legR'] as const;

/** `base` with the crawl laid over it at weight `c`: the limbs and body blend part by part, so the sit-up is the crawl easing into the climb. */
function withCrawl(base: AnimPose, s: Signals, c: number): AnimPose {
  const down = crawlPose(c, num(s.gait));
  const out: AnimPose = { ...base };
  for (const part of PARTS5) {
    const a = base[part] ?? [0, 0, 0], b = down[part] ?? [0, 0, 0];
    out[part] = [a[0] + (b[0] - a[0]) * c, a[1] + (b[1] - a[1]) * c, a[2] + (b[2] - a[2]) * c];
  }
  out.lift = (base.lift ?? 0) + (down.lift ?? 0);
  return out;
}

/** The entry pose for plain signals (`target` is [x, y, z], `seated` is 0 or 1; `crawl` and `gait` lay the crawl over it). The layer calls it every frame. */
export function solveEnterSignals(s: Signals): AnimPose {
  const base = solveBase(s);
  const c = clamp(num(s.crawl), 0, 1);
  return c > 0.01 && num(s.seated) <= 0 ? withCrawl(base, s, c) : base;
}

function solveBase(s: Signals): AnimPose {
  const limbs = climbLimbs(s);
  if (limbs) return limbs;
  const reach = clamp(num(s.reach), 0, 1);
  const climb = clamp(num(s.climb), 0, 1);
  const speedK = clamp(Math.abs(num(s.speed)) / ENTER_FULL_SPEED, 0, 1);
  const active = Math.max(reach, climb);
  // The body leans into the motion of the vehicle it is catching up with, tucks through the climb, then follows the seat.
  const body = num(s.lean) + ENTER_SPEED_LEAN * speedK * active + CLIMB_TUCK * climb;
  const pose: AnimPose = { body: [body, 0, 0] };
  if (num(s.seated) > 0) return pose;

  const stretch = -(1.5 * reach + 1.6 * climb);
  pose.armL = [stretch, 0, 0];
  pose.armR = [stretch, 0, 0];
  const t = Array.isArray(s.target) && s.target.length >= 3 ? s.target : null;
  if (t && reach > 0) {
    const [tx, ty, tz] = t;
    const flat = Math.hypot(tx, tz);
    const pitch = clamp(-(Math.PI / 2 + Math.atan2(ty - SHOULDER_Y, Math.max(flat, 0.05))), ARM_PITCH_MIN, ARM_PITCH_MAX);
    const swing = clamp(Math.atan2(tx, Math.max(tz, 0.05)), -ARM_SWING, ARM_SWING);
    const part = nearArm({ x: tx });
    // The reach toward the handle gives way to the overhead stretch as the climb takes over.
    pose[part] = [lerp(pitch * reach, stretch, climb), 0, swing * reach * (1 - climb)];
  }
  return pose;
}

const vec = (v: number | number[] | undefined): [number, number, number] | null =>
  Array.isArray(v) && v.length >= 3 ? [v[0], v[1], v[2]] : null;

/** Rotation (x pitch, z swing) that points a rigid limb hanging from its pivot at `to`. Euler XYZ: z is applied first, then x. */
export function limbAngles(pivot: readonly [number, number, number], to: readonly [number, number, number]): { rx: number; rz: number } {
  const dx = to[0] - pivot[0], dy = to[1] - pivot[1], dz = to[2] - pivot[2];
  const len = Math.hypot(dx, dy, dz) || 1;
  return { rx: Math.atan2(-dz, -dy), rz: Math.asin(clamp(dx / len, -0.95, 0.95)) };
}

/** Where the free end of a limb of length `len` lands for rotation (rx, rz), relative to its pivot (the inverse of limbAngles). */
export function limbTip(rx: number, rz: number, len: number): [number, number, number] {
  const cz = Math.cos(rz);
  return [len * Math.sin(rz), -len * cz * Math.cos(rx), -len * cz * Math.sin(rx)];
}

/** The arms as the reach phase poses them (the near arm on the door handle `target`, the other stretched out front). */
function reachArms(s: Signals, side: number): Record<'armL' | 'armR', [number, number, number]> {
  const out: Record<'armL' | 'armR', [number, number, number]> = { armL: [-1.5, 0, 0], armR: [-1.5, 0, 0] };
  const t = vec(s.target);
  if (!t) return out;
  const flat = Math.hypot(t[0], t[2]);
  const pitch = clamp(-(Math.PI / 2 + Math.atan2(t[1] - SHOULDER_Y, Math.max(flat, 0.05))), ARM_PITCH_MIN, ARM_PITCH_MAX);
  out[side > 0 ? 'armL' : 'armR'] = [pitch, 0, clamp(Math.atan2(t[0], Math.max(t[2], 0.05)), -ARM_SWING, ARM_SWING)];
  return out;
}

/** Forward lean (rad) of the body at the middle of the climb. */
const CLIMB_LEAN = 0.15;

/** A point in the rig's own frame: the body is pitched forward by `lean` about the model's origin, so undo that. */
export function inRig(p: readonly [number, number, number], lean: number): [number, number, number] {
  const c = Math.cos(lean), s = Math.sin(lean);
  return [p[0], p[1] * c + p[2] * s, -p[1] * s + p[2] * c];
}

/** The body's forward lean through a climb (rad), from the climb signal (a hump: 0 at both ends), the seat spring and the vehicle's speed. */
export function climbLean(s: Signals): number {
  return num(s.lean) + CLIMB_LEAN * clamp(num(s.climb), 0, 1) +ENTER_SPEED_LEAN * clamp(Math.abs(num(s.speed)) / ENTER_FULL_SPEED, 0, 1);
}

/**
 * The limb-by-limb climb (climb.ts): each limb is pointed at its target (a hand on the handhold, a foot on a step), the near
 * arm and leg lead. Targets are in the gnome's frame from the model's origin, so a vehicle that moves carries them along.
 * A hand that has not reached yet blends from hanging. Null when the signals carry no climb targets.
 */
function climbLimbs(s: Signals): AnimPose | null {
  const hand = vec(s.hand), hand2 = vec(s.hand2), lead = vec(s.lead), trail = vec(s.trail);
  if (!hand || !hand2 || !lead || !trail) return null;
  const side = num(s.side) >= 0 ? 1 : -1;
  const lean = climbLean(s);
  const pose: AnimPose = { body: [lean, 0, 0] };
  // Before a hand has reached its grip it is where the reach left it (the near arm on the handle, the other out front).
  const from = reachArms(s, side);
  const arm = (left: boolean, target: [number, number, number], w: number): [number, number, number] => {
    const a = limbAngles([left ? BODY.armX : -BODY.armX, BODY.shoulder, 0], inRig(target, lean));
    const b = from[left ? 'armL' : 'armR'];
    const rx = lerp(b[0], a.rx, w);
    return [rx, 0, clampArmZ(left, rx, 0, lerp(b[2], a.rz, w))];
  };
  const leg = (left: boolean, target: [number, number, number]): [number, number, number] => {
    const a = limbAngles([left ? BODY.legX : -BODY.legX, BODY.hip, 0], inRig(target, lean));
    return [a.rx, 0, a.rz];
  };
  pose[side > 0 ? 'armL' : 'armR'] = arm(side > 0, hand, clamp(num(s.handW), 0, 1));
  pose[side > 0 ? 'armR' : 'armL'] = arm(side < 0, hand2, clamp(num(s.hand2W), 0, 1));
  pose[side > 0 ? 'legL' : 'legR'] = leg(side > 0, lead);
  pose[side > 0 ? 'legR' : 'legL'] = leg(side < 0, trail);
  return pose;
}

/** Seconds to drop to the knees and to sit back up. */
const CRAWL_DOWN_SECONDS = 0.35, CRAWL_UP_SECONDS = 0.5;

const BASE_PARTS = ['armL', 'armR', 'body'] as const;
const CLIMB_PARTS = ['armL', 'armR', 'legL', 'legR', 'body'] as const;

/** One entry layer per gnome. The legs join the layer only while the gnome climbs, so a seated gnome keeps its sitting legs. */
export function createEnterLayer(): ProceduralLayer {
  let legs = false;
  const layer = createProceduralLayer({
    id: 'enter',
    parts: CLIMB_PARTS,
    solve: (state, dt, s) => {
      // The posture eases (a drop to the knees in 0.35 s, a sit-up in 0.5 s) and the gait turns with the distance crawled.
      const want = clamp(num(s.crawl), 0, 1);
      const cur = state.crawl ?? 0;
      state.crawl = cur + clamp(want - cur, -dt / CRAWL_UP_SECONDS, dt / CRAWL_DOWN_SECONDS);
      state.gait = (state.gait ?? 0) + (Math.abs(num(s.crawlSpeed)) * dt * 2 * Math.PI) / CRAWL.stride;
      return solveEnterSignals({ ...s, crawl: state.crawl, gait: state.gait });
    },
  });
  return {
    id: layer.id,
    rest: layer.rest,
    get parts() { return legs ? CLIMB_PARTS : BASE_PARTS; },
    update(dt, signals) {
      const pose = layer.update(dt, signals);
      legs = pose.legL !== undefined;
      return pose;
    },
  };
}
