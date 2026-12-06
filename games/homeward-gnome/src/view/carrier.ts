// The carrier: the player's gnome, its hod and its carry walk (docs/roadmaps/homeward-gnome/E1-areas.md V10).
import * as THREE from 'three';
import { anchorMatrix, buildGear, createGnomeModel, getMyGnome, type GnomeModel } from '@lawn/gnome';
import { buildHeld } from '@lawn/prefabs';
import type { Pose } from '@lawn/procedural';
import { CARRIER_LOOK } from '../config';
import { createCarryWalk, type Part } from '../walk/layer';
import { toSignals } from '../walk/signals';
import { clampArmZ } from '../walk/armClear';
import type { GroundType, CarrierState } from '../types';
import type { CarrierView, ViewCtx } from './types';

// The hod is set down this far to the gnome's right (metres).
const HOD_DROP = 0.5;
const warned = new Set<string>();

/** Builds an optional prefab; null (and one console note) while the prefab does not exist yet. */
function tryBuild(label: string, build: () => THREE.Object3D): THREE.Object3D | null {
  try {
    return build();
  } catch {
    if (!warned.has(label)) {
      warned.add(label);
      console.info(`[carrier] prefab "${label}" is not in the catalog yet; drawing nothing for it`);
    }
    return null;
  }
}

export function createCarrierView(v: ViewCtx): CarrierView {
  const model = createGnomeModel(getMyGnome()?.look ?? CARRIER_LOOK, { overrideEquipment: ['back'] });
  v.scene.add(model.object);
  const hands = new THREE.Object3D();
  hands.position.set(0, 0.45, 0.25);
  model.rig.add(hands);
  const walk = createCarryWalk();

  // The zip trolley, held in the right hand while riding a zip line.
  const trolley = tryBuild('zip-trolley', () => buildHeld('zip-trolley'));
  if (trolley) {
    anchorMatrix('hand').decompose(trolley.position, trolley.quaternion, trolley.scale);
    model.arms.right.add(trolley);
    trolley.visible = false;
  }
  let handOn = false;
  const setHand = (on: boolean): void => {
    if (on === handOn) return;
    handOn = on;
    model.setEquipmentOverride?.('hand', on);
  };

  const view: CarrierView = {
    root: model.object,
    model,
    hod: null,
    hands,
    walk,
    update(dt) {
      const c = v.sim.carrier;
      if (c.oilcloth !== hodCovered) rebuildHod(c);
      syncHod(c);

      const signals = toSignals(v.sim, v.terrain);
      const pose = walk.layer.update(dt, signals);
      model.update({
        position: new THREE.Vector3(c.pos[0], c.pos[1], c.pos[2]),
        velocity: new THREE.Vector3(),
        facing: c.facing,
        grounded: true,
        jumpsUsed: 0,
        sitting: false,
      }, dt);
      applyCarryPose(model, pose);
      model.object.position.set(c.pos[0], c.pos[1], c.pos[2]);

      const zip = c.mode === 'zip';
      if (trolley) trolley.visible = zip;
      setHand(zip || c.hod.hands !== null);

      const landed = walk.state.landed ?? 0;
      if (landed === 1 || landed === 2) {
        v.bus.emit('footstep', {
          foot: landed === 1 ? 0 : 1,
          ground: signals.terrain as GroundType,
          load: signals.load,
          speed: signals.speed,
          x: c.pos[0], y: c.pos[1], z: c.pos[2],
        });
      }
    },
  };

  // The hod: rebuilt when the oilcloth cover changes; parked on the ground while hodOn is false.
  let hodCovered: boolean | null = null;
  let hodLocal: { p: THREE.Vector3; q: THREE.Quaternion } | null = null;

  function rebuildHod(c: CarrierState): void {
    view.hod?.removeFromParent();
    const hod = tryBuild('carrier-hod', () => buildGear('back', 'carrier-hod', { mode: c.oilcloth ? 'covered' : 'bare' }));
    hodCovered = c.oilcloth;
    view.hod = hod;
    hodLocal = null;
    if (hod) {
      model.rig.add(hod);
      hodLocal = { p: hod.position.clone(), q: hod.quaternion.clone() };
    }
  }

  function syncHod(c: CarrierState): void {
    const hod = view.hod;
    if (!hod) return;
    if (!c.hodOn) {
      // Beside the gnome, on the ground, to its right.
      const f = c.facing;
      const x = c.pos[0] - Math.cos(f) * HOD_DROP;
      const z = c.pos[2] + Math.sin(f) * HOD_DROP;
      if (hod.parent !== v.scene) {
        hod.removeFromParent();
        v.scene.add(hod);
      }
      hod.position.set(x, v.terrain.heightAt(x, z), z);
      hod.rotation.set(0, f, 0);
    } else if (hod.parent !== model.rig && hodLocal) {
      hod.removeFromParent();
      model.rig.add(hod);
      hod.position.copy(hodLocal.p);
      hod.quaternion.copy(hodLocal.q);
    }
  }
  rebuildHod(v.sim.carrier);

  return view;
}

/** The §8 pose binding. The carry walk writes the pose; this puts it on the model (the party slice reuses it). */
export function applyCarryPose(model: GnomeModel, pose: Pose<Part>): void {
  const { legL, legR, armL, armR, body } = pose;
  if (legL && model.legs) model.legs.left.rotation.set(legL[0], legL[1], legL[2]);
  if (legR && model.legs) model.legs.right.rotation.set(legR[0], legR[1], legR[2]);
  if (armL) model.arms.left.rotation.set(armL[0], armL[1], clampArmZ(true, armL[0], armL[1], armL[2]));
  if (armR) model.arms.right.rotation.set(armR[0], armR[1], clampArmZ(false, armR[0], armR[1], armR[2]));
  if (body) model.rig.rotation.set(body[0], body[1], body[2]);
  if (pose.lift) model.rig.position.y += pose.lift;
}
