// The carrier: the player's gnome, its hod and its carry walk. Stub until V10 (docs/roadmaps/homeward-gnome/E1-areas.md).
import * as THREE from 'three';
import { createGnomeModel, getMyGnome, type GnomeModel } from '@lawn/gnome';
import type { Pose } from '@lawn/procedural';
import { CARRIER_LOOK } from '../config';
import { createCarryWalk, type Part } from '../walk/layer';
import type { CarrierView, ViewCtx } from './types';

export function createCarrierView(v: ViewCtx): CarrierView {
  const model = createGnomeModel(getMyGnome()?.look ?? CARRIER_LOOK);
  v.scene.add(model.object);
  const hands = new THREE.Object3D();
  hands.position.set(0, 0.45, 0.25);
  model.rig.add(hands);
  const walk = createCarryWalk();
  return {
    root: model.object,
    model,
    hod: null,
    hands,
    walk,
    update(dt) {
      const c = v.sim.carrier;
      model.update({
        position: new THREE.Vector3(...c.pos),
        velocity: new THREE.Vector3(),
        facing: c.facing,
        grounded: true,
        jumpsUsed: 0,
      }, dt);
    },
  };
}

/** The §8 pose binding. Stub: the carry walk does not drive the model yet (V10). */
export function applyCarryPose(model: GnomeModel, pose: Pose<Part>): void {}
