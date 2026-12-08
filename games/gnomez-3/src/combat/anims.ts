// Procedural keyframe clips for attacks and hit reactions, and a pure sampler. View code applies the pose to a gnome.
import type { AnimClip, AnimPose, ClipId } from './types';
import { CLIP_IDS } from './types';

// STUB (foundation): replaced by the anims issue. Every clip is a short forward arm swing.
const stub = (id: ClipId): AnimClip => ({
  id, durationS: 0.4, hitAt: 0.5, keys: [{ t: 0, rArmX: 0 }, { t: 0.5, rArmX: -1.6 }, { t: 1, rArmX: 0 }], trail: [0.3, 0.6],
});
export const CLIPS: Record<ClipId, AnimClip> = Object.fromEntries(CLIP_IDS.map((id) => [id, stub(id)])) as Record<ClipId, AnimClip>;

export function zeroPose(): AnimPose {
  return { rArmX: 0, rArmZ: 0, lArmX: 0, lArmZ: 0, twist: 0, lean: 0, roll: 0, lunge: 0, dip: 0 };
}

/** The pose at u (0..1) along the clip, written into out (a fresh pose when omitted). */
export function sampleClip(clip: AnimClip, u: number, out: AnimPose = zeroPose()): AnimPose {
  void clip; void u;
  return out;
}

/** Duration and hit moment of a clip (the fighter times its blows with this). */
export function clipTiming(id: ClipId): { durationS: number; hitAt: number } {
  const c = CLIPS[id];
  return { durationS: c.durationS, hitAt: c.hitAt };
}
