// Plays combat clips (combat/anims.ts) on a gnome: an overlay applied right after model.update() each frame.
import type * as THREE from 'three';
import type { AnimPose, AnimClip, ClipId } from '../combat/types';
import { CLIPS, sampleClip, zeroPose } from '../combat/anims';

/** The parts of a @lawn/gnome GnomeModel the player drives (a GnomeModel satisfies it). */
export interface AnimRig {
  arms: { left: THREE.Object3D; right: THREE.Object3D };
  rig: THREE.Object3D;
  /**
   * The model root. lunge and dip go on its position as plain offsets each frame (model.update copies the position
   * in every frame, and it also overwrites rig.position.y, so a tracked delta there would drift). Absent: no lunge/dip.
   */
  object?: THREE.Object3D;
}

export interface AnimPlayer {
  /** Start a clip now (replaces the one playing). speed > 1 plays faster. */
  play(clip: ClipId, opts?: { speed?: number }): void;
  /** Call every frame right AFTER model.update(): advances the clip and writes the pose on top of the walk pose. */
  update(dt: number): void;
  /** The clip playing, or null. */
  playing(): ClipId | null;
  /** 0..1 along the clip playing (0 when none). */
  progress(): number;
  /** Stop and remove any offset this player added. */
  stop(): void;
}

const FADE_IN_S = 0.06;
const FADE_OUT_S = 0.08;

/** Channels written as tracked deltas (the model owns the absolute value; we add and remove our share). */
type DeltaKey = 'rArmZ' | 'lArmZ' | 'twist' | 'lean' | 'roll';
const DELTA_KEYS: readonly DeltaKey[] = ['rArmZ', 'lArmZ', 'twist', 'lean', 'roll'];

export function createAnimPlayer(target: AnimRig): AnimPlayer {
  let clip: AnimClip | null = null;
  let speed = 1;
  let time = 0;
  const pose: AnimPose = zeroPose();
  /** What this player has added to each tracked channel so far (removed again when the clip ends or stops). */
  const applied: Record<DeltaKey, number> = { rArmZ: 0, lArmZ: 0, twist: 0, lean: 0, roll: 0 };
  const want: Record<DeltaKey, number> = { rArmZ: 0, lArmZ: 0, twist: 0, lean: 0, roll: 0 };

  /** Adds v to the channel's object (rotation or position axis, per the channel map). */
  const addTo = (key: DeltaKey, v: number): void => {
    switch (key) {
      case 'rArmZ': target.arms.right.rotation.z += v; break;
      case 'lArmZ': target.arms.left.rotation.z += v; break;
      case 'twist': target.rig.rotation.y += v; break;
      case 'lean': target.rig.rotation.x += v; break;
      case 'roll': target.rig.rotation.z += v; break;
    }
  };

  /** Remove every delta this player added, so the rig is exactly as the model left it. */
  const clearDeltas = (): void => {
    for (const k of DELTA_KEYS) {
      if (applied[k] !== 0) addTo(k, -applied[k]);
      applied[k] = 0;
    }
  };

  return {
    play(id, opts) {
      // Remove the old clip's offsets first; the new clip's weight starts at 0, so there is no jump.
      clearDeltas();
      clip = CLIPS[id] ?? null;
      speed = opts?.speed ?? 1;
      time = 0;
    },
    update(dt) {
      if (!clip) return;
      time += dt * speed;
      const u = time / clip.durationS;
      if (u >= 1) {
        clearDeltas();
        clip = null;
        return;
      }
      const w = Math.max(0, Math.min(1, time / FADE_IN_S, (clip.durationS - time) / FADE_OUT_S));
      sampleClip(clip, u, pose);

      // Absolute arm swing: override the walk swing while the clip plays.
      target.arms.right.rotation.x += (pose.rArmX - target.arms.right.rotation.x) * w;
      target.arms.left.rotation.x += (pose.lArmX - target.arms.left.rotation.x) * w;

      // Tracked deltas: add only the change since last frame.
      want.rArmZ = w * pose.rArmZ; want.lArmZ = w * pose.lArmZ; want.twist = w * pose.twist;
      want.lean = w * pose.lean; want.roll = w * pose.roll;
      for (const k of DELTA_KEYS) {
        addTo(k, want[k] - applied[k]);
        applied[k] = want[k];
      }

      // Plain offsets on the root (the model re-copies its position next frame): step forward along the facing, dip down.
      const o = target.object;
      if (o) {
        const ry = o.rotation.y;
        o.position.x += Math.sin(ry) * w * pose.lunge;
        o.position.z += Math.cos(ry) * w * pose.lunge;
        o.position.y += w * pose.dip;
      }
    },
    playing: () => (clip ? clip.id : null),
    progress: () => (clip ? Math.min(1, time / clip.durationS) : 0),
    stop() {
      clearDeltas();
      clip = null;
      time = 0;
    },
  };
}
