// The Rutbottom Impound (FX14 B10, G5#33): while quest m42 is not done, six Carburettor rides stand taped up in the pits
// ("Taped up like a parcel"), in two rows of three facing west. The slot at (1018, -609) is where m42's real car spawns:
// it has no collider ever and hides while the quest is on its steal step. After m42 the cars and their tape are gone and
// one strip of beige tape hangs from the starter's tower rail like a winner's scarf.
import * as THREE from 'three';
import { buildPrefab } from '@lawn/prefabs';
import { VEHICLES } from '../config';
import { questDone, questStep } from '../campus/questFlags';
import { textPlate } from '../homes/pieces';
import { heightAt } from '../terrain/terrain';
import type { Box, World } from '../types';
import { STARTER_TOWER } from './spots';

export const IMPOUND_QUEST = 'm42-rutbottom-impound';
/** Rows of three, yaw -PI/2 (facing west); slot 0 is the quest car's spawn (1018, -609). */
export const IMPOUND_SLOTS: readonly { x: number; z: number }[] = [
  { x: 1018, z: -609 }, { x: 1018, z: -614.5 }, { x: 1018, z: -603.5 },
  { x: 1027, z: -609 }, { x: 1027, z: -614.5 }, { x: 1027, z: -603.5 },
];
const YAW = -Math.PI / 2;
const TAPE = 0xd9c9a3;
const TAPE_TEXT = 'IMPOUNDED. DO NOT TOUCH. THIS MEANS YOU.';
const BAND = 0.12, BAND_T = 0.05;

const tapeMat = new THREE.MeshStandardMaterial({ color: TAPE, roughness: 0.7 });

function strip(w: number, h: number, d: number, x: number, y: number, z: number, rotZ = 0): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), tapeMat);
  m.position.set(x, y, z);
  m.rotation.z = rotZ;
  m.castShadow = true;
  return m;
}

/** A lowrider in its own frame (front +z, on the ground) wrapped in beige tape bands, with the tape text on both sides. */
function tapedCar(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'rutbottom-impound-car';
  const car = buildPrefab(VEHICLES.lowrider.prefab, { lights: false, scale: VEHICLES.lowrider.scale });
  g.add(car);
  g.add(tapeWrap(car));
  return g;
}

/** R2-FX08 (G5#33): just the tape bands and text plates for a lowrider, in the car's own frame (m42's quest car wears them until it is driven out). */
export function lowriderTapeWrap(): THREE.Group {
  return tapeWrap(buildPrefab(VEHICLES.lowrider.prefab, { lights: false, scale: VEHICLES.lowrider.scale }));
}

function tapeWrap(car: THREE.Object3D): THREE.Group {
  const g = new THREE.Group();
  g.name = 'rutbottom-impound-tape';
  const b = new THREE.Box3().setFromObject(car);
  const w = b.max.x - b.min.x, h = b.max.y - b.min.y, cx = (b.max.x + b.min.x) / 2;
  const len = b.max.z - b.min.z, cz = (b.max.z + b.min.z) / 2;
  // Bands round the body at three places along it: over the top and down both sides (a hair proud, no shared faces).
  const hx = w / 2 + 0.05;
  for (const f of [-0.3, 0, 0.3]) {
    const z = cz + len * f;
    const top = h + 0.05;
    g.add(strip(w + 0.1 + BAND_T, BAND_T, BAND, cx, top, z));
    g.add(strip(BAND_T, top - 0.1, BAND, cx + hx, top / 2 + 0.05, z + 0.01 * (f > 0 ? 1 : -1)));
    g.add(strip(BAND_T, top - 0.1, BAND, cx - hx, top / 2 + 0.05, z + 0.01 * (f > 0 ? 1 : -1)));
  }
  // One diagonal across each side, tied across the fore and aft bands.
  const diag = Math.atan2(h * 0.7, len * 0.55);
  for (const side of [1, -1]) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(BAND_T, BAND, Math.hypot(len * 0.55, h * 0.7)), tapeMat);
    d.position.set(cx + side * (hx + 0.03), h * 0.5, cz);
    d.rotation.x = diag;
    g.add(d);
    const plate = textPlate(TAPE_TEXT, cx + side * (hx + 0.09), h * 0.45, cz, side > 0 ? Math.PI / 2 : -Math.PI / 2, { w: Math.min(2.4, len * 0.8), h: 0.3, bg: TAPE, fg: 0x7a2418 });
    g.add(plate);
  }
  return g;
}

/** A beige tape strip hanging from the starter's tower rail (local frame of the tower: front +z, rail at y 7.3). */
function scarf(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'rutbottom-impound-scarf';
  g.position.set(STARTER_TOWER.x, heightAt(STARTER_TOWER.x, STARTER_TOWER.z), STARTER_TOWER.z);
  g.rotation.y = STARTER_TOWER.yaw;
  const links = 7, seg = 0.42;
  let y = 7.36, x = 0.7;
  const z = 1.72;
  for (let i = 0; i < links; i++) {
    const sway = Math.sin(i * 0.9) * 0.12;
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.34, seg, 0.03), tapeMat);
    m.position.set(x, y - seg / 2, z + (i % 2) * 0.012);
    m.rotation.z = sway;
    m.castShadow = true;
    g.add(m);
    y -= seg * 0.96;
    x += Math.sin(sway) * -seg * 0.9;
  }
  // Over the rail (its top at y 7.35, z 1.45) and down the outside, clear of the deck's front edge at z 1.6.
  const over = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.4), tapeMat);
  over.position.set(0.7, 7.39, 1.55);
  g.add(over);
  return g;
}

export interface Impound {
  update(dt: number): void;
  /** How many taped cars are standing right now (tests). */
  carsShown(): number;
  scarfShown(): boolean;
}

export function createImpound(scene: THREE.Scene, world: World): Impound {
  const proto = tapedCar();
  const cars: THREE.Group[] = IMPOUND_SLOTS.map((s, i) => {
    const g = i === 0 ? proto : proto.clone(true);
    g.position.set(s.x, heightAt(s.x, s.z), s.z);
    g.rotation.y = YAW;
    scene.add(g);
    return g;
  });
  const flag = scarf();
  scene.add(flag);

  // Colliders ride along while a car is shown; the quest slot never has one.
  const dims = new THREE.Box3().setFromObject(cars[0]);
  const hw = Math.max((dims.max.x - dims.min.x) / 2, 1), hd = Math.max((dims.max.z - dims.min.z) / 2, 0.8);
  const boxes: (Box | null)[] = IMPOUND_SLOTS.map((s, i) => i === 0 ? null : {
    minX: s.x - hw, maxX: s.x + hw, minZ: s.z - hd, maxZ: s.z + hd, h: heightAt(s.x, s.z) + (dims.max.y - dims.min.y),
  });
  const solid: boolean[] = IMPOUND_SLOTS.map(() => false);

  let shown = 0, scarfOn = false, clock = 1;
  const refresh = (): void => {
    const done = questDone(IMPOUND_QUEST);
    const step = questStep(IMPOUND_QUEST);
    shown = 0;
    cars.forEach((g, i) => {
      const on = !done && !(i === 0 && step !== null && step >= 1);
      g.visible = on;
      if (on) shown++;
      const b = boxes[i];
      if (!b) return;
      if (on && !solid[i]) { world.boxes.push(b); solid[i] = true; }
      else if (!on && solid[i]) {
        const at = world.boxes.indexOf(b);
        if (at >= 0) world.boxes.splice(at, 1);
        solid[i] = false;
      }
    });
    scarfOn = done;
    flag.visible = done;
  };
  refresh();

  return {
    update(dt) {
      clock -= dt;
      if (clock > 0) return;
      clock = 1;
      refresh();
    },
    carsShown: () => shown,
    scarfShown: () => scarfOn,
  };
}
