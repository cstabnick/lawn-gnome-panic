// The weapon in the gnome's right hand, with its attachment pieces placed on the weapon's sockets.
import type * as THREE from 'three';
import type { GnomeModel } from '@lawn/gnome';
import type { ResolvedWeapon } from '../combat/types';

export interface HeldWeapon {
  /** The held weapon root under model.arms.right, or null for fists. */
  object: THREE.Object3D | null;
  /** World position of the weapon's striking end (fists: the right hand), written into out. */
  tip(out: THREE.Vector3): THREE.Vector3;
  /** Remove from the arm, restore the look's own hand item, free what this built. */
  dispose(): void;
}

// STUB (foundation): replaced by the anim-player issue.
export function mountWeapon(model: GnomeModel, w: ResolvedWeapon | null): HeldWeapon {
  void w;
  return { object: null, tip: (out) => model.arms.right.getWorldPosition(out), dispose() {} };
}
