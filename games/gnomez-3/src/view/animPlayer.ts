// Plays combat clips (combat/anims.ts) on a gnome: an overlay applied right after model.update() each frame.
import type * as THREE from 'three';
import type { ClipId } from '../combat/types';

/** The parts of a @lawn/gnome GnomeModel the player drives (a GnomeModel satisfies it). */
export interface AnimRig {
  arms: { left: THREE.Object3D; right: THREE.Object3D };
  rig: THREE.Object3D;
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

// STUB (foundation): replaced by the anim-player issue.
export function createAnimPlayer(target: AnimRig): AnimPlayer {
  void target;
  return { play() {}, update() {}, playing: () => null, progress: () => 0, stop() {} };
}
