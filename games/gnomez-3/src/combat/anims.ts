// Procedural keyframe clips for attacks and hit reactions, and a pure sampler. View code applies the pose to a gnome.
//
// Rig conventions (packages/gnome/src/model.ts makeArm): each arm is a pivot at the shoulder and the arm hangs down
// its local -y. The gnome faces +z; the left arm sits at +x, the right arm at -x.
//   rotation.x : 0 hangs down, negative swings forward and up (-PI/2 straight ahead, about -2.8 overhead), positive back.
//   rotation.z : Rz(a) sends the hanging hand to x = sin(a). So POSITIVE z lifts the LEFT arm out to the side and
//                NEGATIVE z lifts the RIGHT arm out to the side. For the right arm, a positive z crosses it over the body.
//   rig twist  : rotation.y, positive turns the front toward +x (the gnome's left).
// Feel recipe for every attack: anticipation (a slow wind-up the opposite way), a fast strike with the keys packed
// close together around hitAt (smoothstep between close keys is a snap), follow-through, a short hold, recovery.
import type { AnimClip, AnimKey, AnimPose, ClipId } from './types';
import { CLIP_IDS } from './types';

const CHANNELS = ['rArmX', 'rArmZ', 'lArmX', 'lArmZ', 'twist', 'lean', 'roll', 'lunge', 'dip'] as const;

export function zeroPose(): AnimPose {
  return { rArmX: 0, rArmZ: 0, lArmX: 0, lArmZ: 0, twist: 0, lean: 0, roll: 0, lunge: 0, dip: 0 };
}

/** The pose at u (0..1) along the clip, written into out (a fresh pose when omitted). */
export function sampleClip(clip: AnimClip, u: number, out: AnimPose = zeroPose()): AnimPose {
  const x = u < 0 ? 0 : u > 1 ? 1 : u;
  const keys = clip.keys;
  for (const ch of CHANNELS) {
    // Walk the keys that define this channel; an implicit 0 sits at t 0 and t 1 when no key is there.
    let pt = 0, pv = 0; // previous anchor (implicit rest at t 0)
    let result: number | null = null;
    for (let i = 0; i < keys.length; i++) {
      const v = keys[i][ch];
      if (v === undefined) continue;
      const t = keys[i].t;
      if (x <= t) {
        if (t <= pt) { result = v; } else { const f = (x - pt) / (t - pt); result = pv + (v - pv) * f * f * (3 - 2 * f); }
        break;
      }
      pt = t; pv = v;
    }
    if (result === null) {
      // After the last defining key: ease to the implicit 0 at t 1 (or hold if the key is at t 1).
      if (pt >= 1) result = pv;
      else { const f = (x - pt) / (1 - pt); result = pv + (0 - pv) * f * f * (3 - 2 * f); }
    }
    out[ch] = result;
  }
  return out;
}

const k = (t: number, o: Omit<AnimKey, 't'> = {}): AnimKey => ({ t, ...o });
const R = k(1); // the rest key at the end: every channel eases to 0

interface Def { dur: number; hit: number; keys: AnimKey[]; trail?: [number, number] }
const D: Record<ClipId, Def> = {
  // --- fists ---
  jab: { dur: 0.28, hit: 0.45, trail: [0.34, 0.56], keys: [
    k(0), k(0.22, { rArmX: 0.55, lArmX: -0.5, twist: -0.18, lean: -0.1, lunge: -0.04 }),
    k(0.45, { rArmX: -1.62, lArmX: -0.75, twist: 0.22, lean: 0.2, lunge: 0.14 }),
    k(0.6, { rArmX: -1.5, lArmX: -0.7, twist: 0.18, lean: 0.16, lunge: 0.12 }), R] },
  hook: { dur: 0.36, hit: 0.5, trail: [0.38, 0.6], keys: [
    k(0), k(0.28, { rArmX: -0.75, rArmZ: -1.35, lArmX: -0.7, twist: -0.55, lean: 0.05, roll: -0.18, lunge: -0.04 }),
    k(0.5, { rArmX: -1.5, rArmZ: -0.45, lArmX: -0.4, twist: 0.7, lean: 0.25, roll: 0.22, lunge: 0.16 }),
    k(0.66, { rArmX: -1.4, rArmZ: -0.3, twist: 0.65, lean: 0.22, roll: 0.2, lunge: 0.14 }), R] },
  uppercut: { dur: 0.45, hit: 0.55, trail: [0.42, 0.68], keys: [
    k(0), k(0.28, { rArmX: 0.35, lArmX: -0.8, twist: -0.25, lean: 0.3, dip: -0.25, lunge: -0.05 }),
    k(0.55, { rArmX: -2.6, lArmX: -0.4, twist: 0.3, lean: -0.15, dip: 0.14, lunge: 0.14 }),
    k(0.7, { rArmX: -2.45, lArmX: -0.3, twist: 0.25, lean: -0.1, dip: 0.04, lunge: 0.1 }), R] },
  haymaker: { dur: 0.7, hit: 0.62, trail: [0.5, 0.78], keys: [
    k(0), k(0.2, { rArmX: -0.9, rArmZ: -0.7, lArmX: -0.6, twist: -0.5, lean: -0.1, roll: 0.15, lunge: -0.1 }),
    k(0.42, { rArmX: -1.25, rArmZ: -1.15, lArmX: -0.9, lArmZ: 0.3, twist: -0.95, lean: -0.25, roll: 0.32, dip: -0.08, lunge: -0.16 }),
    k(0.5, { lunge: 0.12, dip: -0.14 }),
    k(0.62, { rArmX: -1.6, rArmZ: -0.55, lArmX: -0.3, lArmZ: 0.5, twist: 0.95, lean: 0.55, roll: -0.3, dip: -0.16, lunge: 0.45 }),
    k(0.8, { rArmX: -1.35, rArmZ: -0.3, twist: 1.05, lean: 0.4, roll: -0.35, dip: -0.1, lunge: 0.4 }), R] },
  // --- one-handed tools ---
  chop: { dur: 0.42, hit: 0.5, trail: [0.38, 0.6], keys: [
    k(0), k(0.26, { rArmX: -2.65, rArmZ: -0.2, lArmX: -0.6, twist: -0.25, lean: -0.3, dip: 0.04 }),
    k(0.5, { rArmX: -1.1, rArmZ: 0.15, lArmX: -0.5, twist: 0.4, lean: 0.5, dip: -0.08, lunge: 0.16 }),
    k(0.66, { rArmX: -0.95, rArmZ: 0.15, twist: 0.35, lean: 0.45, dip: -0.06, lunge: 0.14 }), R] },
  backhand: { dur: 0.4, hit: 0.48, trail: [0.36, 0.58], keys: [
    k(0), k(0.26, { rArmX: -1.15, rArmZ: 0.95, lArmX: -0.4, twist: 0.6, lean: 0.05, roll: 0.15, lunge: -0.04 }),
    k(0.48, { rArmX: -1.35, rArmZ: -1.3, lArmZ: 0.5, twist: -0.75, lean: 0.2, roll: -0.22, lunge: 0.12 }),
    k(0.66, { rArmX: -1.2, rArmZ: -1.2, lArmZ: 0.4, twist: -0.7, lean: 0.15, roll: -0.18, lunge: 0.1 }), R] },
  overhead: { dur: 0.55, hit: 0.58, trail: [0.46, 0.68], keys: [
    k(0), k(0.32, { rArmX: -3.05, lArmX: -3.0, rArmZ: -0.12, lArmZ: 0.12, lean: -0.9, dip: 0.05, lunge: -0.08 }),
    k(0.58, { rArmX: -0.9, lArmX: -1.0, lean: 0.8, dip: -0.15, lunge: 0.22 }),
    k(0.74, { rArmX: -0.75, lArmX: -0.85, lean: 0.7, dip: -0.12, lunge: 0.2 }), R] },
  'spin-slash': { dur: 0.7, hit: 0.55, trail: [0.36, 0.72], keys: [
    k(0), k(0.3, { rArmX: -1.2, rArmZ: -1.5, lArmZ: 1.0, twist: -1.3, lean: 0.1, roll: -0.3, dip: -0.2 }),
    k(0.55, { rArmX: -1.3, rArmZ: -1.45, lArmZ: 1.1, twist: 1.3, lean: 0.15, roll: 0.4, dip: -0.15, lunge: 0.1 }),
    k(0.78, { rArmX: -0.8, rArmZ: -0.9, lArmZ: 0.6, twist: 0.55, roll: 0.15, dip: -0.05 }), R] },
  // --- long tools ---
  thrust: { dur: 0.38, hit: 0.5, trail: [0.4, 0.62], keys: [
    k(0), k(0.26, { rArmX: 0.45, lArmX: -0.4, twist: -0.22, lean: -0.2, lunge: -0.12 }),
    k(0.5, { rArmX: -1.55, lArmX: -0.95, twist: 0.15, lean: 0.35, lunge: 0.35 }),
    k(0.66, { rArmX: -1.5, lArmX: -0.9, twist: 0.12, lean: 0.3, lunge: 0.32 }), R] },
  'double-thrust': { dur: 0.5, hit: 0.72, trail: [0.2, 0.84], keys: [
    k(0), k(0.1, { rArmX: 0.35, lArmX: -0.4, twist: -0.18, lean: -0.15, lunge: -0.08 }),
    k(0.28, { rArmX: -1.5, lArmX: -0.9, twist: 0.12, lean: 0.25, lunge: 0.2 }),
    k(0.46, { rArmX: 0.1, lArmX: -0.5, twist: -0.12, lean: 0.0, lunge: 0.02 }),
    k(0.72, { rArmX: -1.62, lArmX: -1.0, twist: 0.2, lean: 0.4, lunge: 0.4 }),
    k(0.86, { rArmX: -1.5, lArmX: -0.9, twist: 0.15, lean: 0.34, lunge: 0.36 }), R] },
  sweep: { dur: 0.6, hit: 0.55, trail: [0.3, 0.7], keys: [
    k(0), k(0.26, { rArmX: -0.75, rArmZ: 0.85, lArmX: -0.5, lArmZ: 0.7, twist: 0.9, lean: 0.4, roll: 0.3, dip: -0.25, lunge: -0.05 }),
    k(0.55, { rArmX: -0.8, rArmZ: -1.25, lArmX: -0.5, lArmZ: 0.9, twist: -0.95, lean: 0.45, roll: -0.3, dip: -0.28, lunge: 0.15 }),
    k(0.76, { rArmX: -0.6, rArmZ: -0.8, twist: -0.5, lean: 0.3, roll: -0.15, dip: -0.15 }), R] },
  // --- heavy tools ---
  slam: { dur: 0.7, hit: 0.62, trail: [0.5, 0.74], keys: [
    k(0), k(0.2, { rArmX: -2.0, lArmX: -2.0, lean: -0.25, dip: -0.08 }),
    k(0.38, { rArmX: -3.05, lArmX: -3.0, rArmZ: -0.1, lArmZ: 0.1, lean: -0.55, dip: 0.22, lunge: -0.06 }),
    k(0.62, { rArmX: -1.0, lArmX: -1.05, lean: 0.9, dip: -0.35, lunge: 0.22 }),
    k(0.82, { rArmX: -0.9, lArmX: -0.95, lean: 0.8, dip: -0.3, lunge: 0.2 }), R] },
  flurry: { dur: 0.7, hit: 0.75, trail: [0.08, 0.9], keys: [
    k(0), k(0.08, { rArmX: 0.3, lArmX: -0.4, twist: -0.25, lean: 0.05 }),
    k(0.2, { rArmX: -1.45, lArmX: -0.4, twist: 0.3, lean: 0.12, lunge: 0.06 }),
    k(0.32, { rArmX: -0.2, lArmX: 0.3, twist: 0.1, lean: 0.05 }),
    k(0.45, { rArmX: -0.3, lArmX: -1.45, twist: -0.3, lean: 0.12, lunge: 0.1 }),
    k(0.58, { rArmX: 0.3, lArmX: -0.2, twist: -0.2, lean: 0.1, lunge: 0.08 }),
    k(0.75, { rArmX: -1.65, lArmX: -0.5, twist: 0.4, lean: 0.35, dip: -0.1, lunge: 0.3 }),
    k(0.88, { rArmX: -1.4, lArmX: -0.4, twist: 0.35, lean: 0.3, dip: -0.08, lunge: 0.26 }), R] },
  'leap-slam': { dur: 0.95, hit: 0.7, trail: [0.58, 0.8], keys: [
    k(0), k(0.2, { rArmX: -0.5, lArmX: -0.5, lean: 0.32, dip: -0.25, lunge: -0.04 }),
    k(0.42, { rArmX: -2.9, lArmX: -2.9, lean: -0.4, dip: 0.2, lunge: 0.12 }),
    k(0.55, { rArmX: -3.1, lArmX: -3.05, rArmZ: -0.1, lArmZ: 0.1, lean: -0.45, dip: 0.28, lunge: 0.22 }),
    k(0.7, { rArmX: -0.9, lArmX: -0.95, lean: 0.95, dip: -0.35, lunge: 0.35 }),
    k(0.84, { rArmX: -0.8, lArmX: -0.85, lean: 0.8, dip: -0.3, lunge: 0.32 }), R] },
  // --- reactions (hitAt 0, no trail) ---
  'react-flinch': { dur: 0.3, hit: 0, keys: [
    k(0), k(0.18, { rArmX: -0.65, lArmX: -0.55, rArmZ: -0.25, lArmZ: 0.25, lean: -0.38, lunge: -0.12, roll: 0.1, twist: -0.1 }),
    k(0.45, { rArmX: -0.4, lArmX: -0.3, lean: -0.2, lunge: -0.08, roll: 0.05 }), R] },
  'react-stagger': { dur: 0.55, hit: 0, keys: [
    k(0), k(0.14, { rArmX: -1.2, lArmX: -0.9, rArmZ: -0.8, lArmZ: 0.9, lean: -0.55, roll: 0.3, lunge: -0.18, twist: -0.3 }),
    k(0.34, { rArmX: -0.2, lArmX: -1.4, rArmZ: -1.0, lArmZ: 0.5, lean: -0.7, roll: 0.42, lunge: -0.32, twist: 0.2, dip: -0.08 }),
    k(0.6, { rArmX: -0.5, lArmX: -0.4, rArmZ: -0.4, lArmZ: 0.4, lean: -0.3, roll: 0.15, lunge: -0.2, twist: 0.1, dip: -0.04 }), R] },
  'react-knockdown': { dur: 1.1, hit: 0, keys: [
    k(0), k(0.14, { rArmX: -2.5, lArmX: -2.3, rArmZ: -0.5, lArmZ: 0.5, lean: -1.0, lunge: -0.3, roll: 0.25, dip: -0.2 }),
    k(0.24, { rArmX: -2.7, lArmX: -2.6, rArmZ: -0.7, lArmZ: 0.7, lean: -1.2, lunge: -0.42, roll: 0.3, dip: -0.3 }),
    k(0.68, { rArmX: -2.6, lArmX: -2.5, rArmZ: -0.6, lArmZ: 0.6, lean: -1.18, lunge: -0.42, roll: 0.3, dip: -0.3 }),
    k(0.86, { rArmX: -1.0, lArmX: -0.9, lean: -0.55, lunge: -0.2, roll: 0.12, dip: -0.14 }), R] },
  // --- the Hatless attacking ---
  'zombie-lunge': { dur: 0.5, hit: 0.55, trail: [0.4, 0.66], keys: [
    k(0), k(0.28, { rArmX: -0.9, lArmX: -0.9, rArmZ: -0.3, lArmZ: 0.3, lean: -0.22, lunge: -0.1 }),
    k(0.55, { rArmX: -1.5, lArmX: -1.5, rArmZ: -0.12, lArmZ: 0.12, lean: 0.7, lunge: 0.35 }),
    k(0.72, { rArmX: -1.4, lArmX: -1.4, lean: 0.55, lunge: 0.3 }), R] },
  'zombie-swipe': { dur: 0.45, hit: 0.5, trail: [0.36, 0.62], keys: [
    k(0), k(0.25, { rArmX: -1.7, rArmZ: -1.0, lArmX: -0.9, twist: -0.5, lean: 0.05, lunge: -0.04 }),
    k(0.5, { rArmX: -1.2, rArmZ: 0.75, lArmX: -1.0, twist: 0.6, lean: 0.3, lunge: 0.12 }),
    k(0.68, { rArmX: -1.0, rArmZ: 0.6, lArmX: -0.8, twist: 0.5, lean: 0.24, lunge: 0.1 }), R] },
};

export const CLIPS: Record<ClipId, AnimClip> = Object.fromEntries(CLIP_IDS.map((id) => {
  const d = D[id];
  const clip: AnimClip = { id, durationS: d.dur, hitAt: d.hit, keys: d.keys };
  if (d.trail) clip.trail = d.trail;
  return [id, clip];
})) as Record<ClipId, AnimClip>;

/** Duration and hit moment of a clip (the fighter times its blows with this). */
export function clipTiming(id: ClipId): { durationS: number; hitAt: number } {
  const c = CLIPS[id];
  return { durationS: c.durationS, hitAt: c.hitAt };
}
