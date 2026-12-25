// The weapon in the gnome's right hand, with its attachment pieces placed on the weapon's sockets.
import * as THREE from 'three';
import { buildGear, type GnomeModel } from '@lawn/gnome';
import { buildPrefab } from '@lawn/prefabs';
import type { AttachSlot, ResolvedWeapon } from '../combat/types';

export interface HeldWeapon {
  /** The held weapon root under model.arms.right, or null for fists. */
  object: THREE.Object3D | null;
  /** World position of the weapon's striking end (fists: the right hand), written into out. */
  tip(out: THREE.Vector3): THREE.Vector3;
  /** Remove from the arm, restore the look's own hand item, free what this built. */
  dispose(): void;
}

const UP = new THREE.Vector3(0, 1, 0);
const FIST_TIP_OFFSET_M = 0.32;
const PIECE_MAX_FRACTION = 0.4;
const GRIP_FRACTION = 0.3;
const CHARM_OFFSET_M = 0.04;

/** Fists: no object; the tip is the right hand, 0.32 m down its local -y. */
function fistsHeld(model: GnomeModel): HeldWeapon {
  model.setEquipmentOverride?.('hand', false);
  return {
    object: null,
    tip: (out) => model.arms.right.localToWorld(out.set(0, -FIST_TIP_OFFSET_M, 0)),
    dispose() {},
  };
}

/** The weapon's bounding box in its own (local) space, with the grip at the origin. */
function localBox(weapon: THREE.Object3D): THREE.Box3 {
  weapon.updateMatrixWorld(true);
  const world = new THREE.Box3().setFromObject(weapon);
  const inv = new THREE.Matrix4().copy(weapon.matrixWorld).invert();
  const local = new THREE.Box3();
  const corner = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    corner.set(
      i & 1 ? world.max.x : world.min.x,
      i & 2 ? world.max.y : world.min.y,
      i & 4 ? world.max.z : world.min.z,
    ).applyMatrix4(inv);
    local.expandByPoint(corner);
  }
  return local;
}

/** Long axis, its unit direction toward the head, the head point, and the weapon length. */
function sockets(weapon: THREE.Object3D): { head: THREE.Vector3; dir: THREE.Vector3; length: number } {
  const box = localBox(weapon);
  const size = box.getSize(new THREE.Vector3());
  const axes = ['x', 'y', 'z'] as const;
  let axis: (typeof axes)[number] = 'y';
  if (size.x >= size.y && size.x >= size.z) axis = 'x';
  else if (size.z >= size.y && size.z >= size.x) axis = 'z';
  const length = size[axis];
  if (length <= 0) {
    return { head: new THREE.Vector3(), dir: UP.clone(), length: 0 };
  }
  // The head is the end farther from the origin (the grip).
  const towardMax = Math.abs(box.max[axis]) >= Math.abs(box.min[axis]);
  const dir = new THREE.Vector3();
  dir[axis] = towardMax ? 1 : -1;
  const head = dir.clone().multiplyScalar(Math.abs(towardMax ? box.max[axis] : box.min[axis]));
  return { head, dir, length };
}

/** Builds the held weapon and its attachment pieces, or null when the prefab is missing. */
function buildArmed(model: GnomeModel, w: ResolvedWeapon): HeldWeapon | null {
  let weapon: THREE.Object3D;
  try {
    weapon = buildGear('hand', w.def.prefab as string);
  } catch {
    return null;
  }
  model.arms.right.add(weapon);
  model.setEquipmentOverride?.('hand', true);

  const { head, dir, length } = sockets(weapon);
  const grip = head.clone().multiplyScalar(GRIP_FRACTION);
  const charm = dir.clone().multiplyScalar(-CHARM_OFFSET_M);
  const at: Record<AttachSlot, THREE.Vector3> = { head, grip, charm };

  for (const att of w.attachments) {
    let piece: THREE.Group;
    try {
      piece = buildPrefab(att.prefab);
    } catch {
      continue;
    }
    // Keep pieces small: cap the largest side at a fraction of the weapon's length.
    piece.updateMatrixWorld(true);
    const size = new THREE.Box3().setFromObject(piece).getSize(new THREE.Vector3());
    const largest = Math.max(size.x, size.y, size.z);
    if (length > 0 && largest > PIECE_MAX_FRACTION * length) {
      piece.scale.multiplyScalar((PIECE_MAX_FRACTION * length) / largest);
    }
    piece.position.copy(at[att.slot]);
    if (att.slot === 'head') piece.quaternion.setFromUnitVectors(UP, dir);
    weapon.add(piece);
  }

  return {
    object: weapon,
    tip(out) {
      weapon.updateMatrixWorld(true);
      return weapon.localToWorld(out.copy(head));
    },
    dispose() {
      weapon.removeFromParent();
      model.setEquipmentOverride?.('hand', false);
    },
  };
}

export function mountWeapon(model: GnomeModel, w: ResolvedWeapon | null): HeldWeapon {
  if (!w || !w.def.prefab) return fistsHeld(model);
  return buildArmed(model, w) ?? fistsHeld(model);
}
