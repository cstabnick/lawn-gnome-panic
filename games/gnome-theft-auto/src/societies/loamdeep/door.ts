// The Burrow Door on the surface (E17 issue B7): the grassy mound, the round door, molehills, a post box, signs.
// Static scenery with colliders; the door prompt itself comes from the Loamdeep interior.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import { buildPrefab, getPrefab } from '@lawn/prefabs';
import { buildStaticCells } from '../../engine/cull';
import { textPlate } from '../../homes/pieces';
import { placeRoundBox } from '../../vehicle/collide';
import { placementOf, propColliders, rectColliders } from '../../worldBuild/solidProps';
import { heightAt } from '../../terrain/terrain';
import type { Box } from '../../types';
import { BURROW_DOOR } from '../config';

const E = Math.PI / 2;
const WOOD = 0x8a6a42;
const PAPER = 0xf2e8c8;
const CLOTH = 0xe8d8b0;
const SINK = 0.3;
/** The mound prefab's "moss" colour (packages/prefabs palette), for the earth shoulders that join it to the lawn. */
const MOSS = 0x6f8f3a;
/** Half-width (radians) of the gap left in the earth skirt for the porch. */
const GAP = 0.34;
/** Skirt profile (radius, height above the mound base): fills the egg-shaped dome's pinched foot. */
const SKIRT: readonly (readonly [number, number])[] = [[6.7, -0.9], [6.4, 0.2], [5.95, 1.1], [5.5, 1.9], [5.1, 2.6], [4.2, 3.0], [3.2, 3.0]];
/** The porch cheeks sit just behind the door face (x) and this far either side of the door line (z). */
const CHEEK_X = -995.45;
const CHEEK_Z = 2.3;

/** Builds the Burrow Door inside BURROW_DOOR.site; pushes colliders into `boxes`. Called once by world.ts (via index.ts). */
export function buildBurrowDoor(scene: THREE.Scene, boxes: Box[]): void {
  const group = new THREE.Group();
  group.name = 'burrow-door-signs';
  const statics: { id: string; x: number; y: number; z: number; yaw?: number; scale?: number }[] = [];
  const ground = (x: number, z: number): number => heightAt(x, z);

  const plate = (text: string, x: number, y: number, z: number, yaw: number, w: number, h: number, bg = PAPER): THREE.Mesh => {
    const m = textPlate(text, x, y, z, yaw, { w, h, bg });
    group.add(m);
    return m;
  };
  /** A thin wooden post from the ground up to `top` metres. */
  const post = (x: number, z: number, top: number): void => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, top, 0.1),
      new THREE.MeshLambertMaterial({ color: WOOD }),
    );
    m.position.set(x, ground(x, z) + top / 2, z);
    group.add(m);
  };
  /** A sign on a post, the plate standing 0.08 m in front of it (the way yaw faces: E = east). */
  const sign = (text: string, x: number, z: number, yaw: number, y: number, w: number, h: number, bg = PAPER): THREE.Mesh => {
    post(x, z, y + h / 2);
    // Solid: the stake, and along the plate when it hangs low enough for a gnome to walk into.
    if (y - h / 2 >= 0.95) placeRoundBox(boxes, x, z, 0.1, ground(x, z) + y + h / 2);
    else boxes.push(...rectColliders([{ u0: -w / 2, u1: w / 2, v0: -0.06, v1: 0.06, top: y + h / 2 }], x, ground(x, z), z, yaw));
    return plate(text, x + Math.sin(yaw) * 0.08, ground(x, z) + y, z + Math.cos(yaw) * 0.08, yaw, w, h, bg);
  };
  /** A flat decal on the ground (its own material, a draw layer, lifted clear of the grass). */
  const flatDecal = (geo: THREE.BufferGeometry, color: number, layer: number, x: number, z: number, yaw: number): void => {
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, flatLayer(new THREE.MeshBasicMaterial({ color }), layer));
    m.position.set(x, ground(x, z) + 0.03, z);
    m.rotation.y = yaw;
    group.add(m);
  };
  /** Places a prefab standing on the ground (feet at the ground, sunk by `sink`). Returns it, or undefined if missing. */
  const standing = (id: string, x: number, z: number, yaw: number, sink = 0): THREE.Group | undefined => {
    if (!getPrefab(id)) return undefined;
    const obj = buildPrefab(id, { lights: false });
    obj.rotation.y = yaw;
    obj.position.set(x, ground(x, z) - sink, z);
    scene.add(obj);
    return obj;
  };

  const { mound, door, nubbin, molehills } = BURROW_DOOR;
  const { x: mx, z: mz } = mound;

  // ---- The mound: flat door face on +x (east), sunk a little so it does not float on the slope. ------------------
  standing('burrow-mound', mx, mz, E, SINK);
  // Collider: a 8 x 8 m box round the mound centre. The door spot (x -993.5) stays outside it.
  boxes.push({ minX: mx - 4, maxX: mx + 4, minZ: mz - 4, maxZ: mz + 4, h: ground(mx, mz) + 2.4 });
  // The earth skirt round its foot (radius up to 6.7, more than 1 m high inside 6), open at the door side (east, angle 0):
  // a ring of round colliders, and one on each earth cheek of the porch. The doorway between them stays 2.3 m wide.
  for (let a = 0.8; a < Math.PI * 2 - 0.79; a += 0.55) {
    const rx = mx + Math.cos(a) * 5.0, rz = mz + Math.sin(a) * 5.0;
    placeRoundBox(boxes, rx, rz, 1.6, ground(rx, rz) + 1.2);
  }
  for (const side of [-1, 1]) {
    const cz = mz + side * CHEEK_Z;
    boxes.push({ minX: CHEEK_X - 1.1, maxX: CHEEK_X + 0.9, minZ: cz - 1.15, maxZ: cz + 1.15, h: ground(CHEEK_X, cz) + 1.8 }); // the lump is 1.15 deep
  }

  // ---- The round door in the flat face, bottom at ground level, no collider. -----------------------------------------
  statics.push({ id: 'burrow-door-round', x: -994.6, y: ground(-994.6, mz), z: mz, yaw: E });

  // ---- Set INTO the hill: an earth skirt round the mound's pinched base (open at the door), earth cheeks either ------
  // side of the porch and a sod brow over it, so the porch box's side faces and top never show.
  const base = ground(mx, mz) - SINK;
  const earth = new THREE.MeshLambertMaterial({ color: MOSS, side: THREE.DoubleSide });
  const skirtProfile = SKIRT.map(([r, y]) => new THREE.Vector2(r, y));
  // Lathe angle 0 is +z; the porch looks along +x (angle PI/2), so leave a gap centred there.
  const skirt = new THREE.Mesh(new THREE.LatheGeometry(skirtProfile, 28, E + GAP, Math.PI * 2 - GAP * 2), earth);
  skirt.position.set(mx, base, mz);
  group.add(skirt);
  const lump = (x: number, y: number, z: number, rx: number, ry: number, rz: number, half = false): void => {
    const g = new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, half ? Math.PI / 2 : Math.PI);
    const m = new THREE.Mesh(g, earth);
    m.scale.set(rx, ry, rz);
    m.position.set(x, y, z);
    group.add(m);
  };
  for (const side of [-1, 1]) lump(CHEEK_X, base - 0.3, mz + side * CHEEK_Z, 1.9, 2.3, 1.15);
  lump(-995.0, base + 2.05, mz, 1.0, 0.75, 1.7, true); // the brow over the door
  // The mound dome (an egg: equator at 2.6 m, 5.2 m tall): y of its upper surface at distance d from the centre.
  const domeY = (d: number): number => base + 2.6 + 2.6 * Math.sqrt(Math.max(0, 1 - (d / 5.42) ** 2)) - 0.12;

  // ---- A prefab placed at any height with a tilt (roots, tufts on the dome). ----------------------------------------
  const placed = (id: string, x: number, y: number, z: number, yaw: number, scale: number, tiltX = 0, tiltZ = 0): void => {
    if (!getPrefab(id)) return;
    const obj = buildPrefab(id, { lights: false });
    obj.rotation.order = 'YXZ';
    obj.rotation.set(tiltX, yaw, tiltZ);
    obj.scale.setScalar(scale);
    obj.position.set(x, y, z);
    scene.add(obj);
  };
  const rnd = (i: number): number => {
    const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453;
    return s - Math.floor(s);
  };

  // Stones at the foot of the door frame and low up its sides (not over the top: there they read as rubble).
  const doorY = ground(-994.6, mz);
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1;
    const a = side * (2.3 - (i % 4) * 0.28); // radians from straight up: the lower half of each side
    const zz = mz + Math.sin(a) * 1.2;
    const yy = doorY + 0.95 + Math.cos(a) * 1.12;
    const s = 1.1 + rnd(i) * 0.8;
    placed('stone-chunk', -994.42 + rnd(i + 20) * 0.1, Math.max(doorY - 0.06, yy) - 0.05, zz, rnd(i + 40) * 6.28, s, rnd(i + 60) * 0.5, rnd(i + 80) * 0.5);
  }
  // Pale roots curling out of the mound beside and above the door.
  const roots: [number, number, number, number, number, number][] = [
    // [z offset, y above door base, scale, tiltX, tiltZ, yaw]
    [-1.55, 0.2, 2.6, 0.5, -0.35, 0.4], [1.6, 0.1, 2.9, -0.5, -0.4, 2.4], [-0.9, 2.15, 2.0, 2.6, 0.6, 1.1],
    [0.7, 2.2, 2.3, 2.5, -0.5, 4.0], [2.1, 0.9, 2.2, -0.9, 0.3, 5.1],
  ];
  for (const [dz, dy, sc, tx, tz, yw] of roots) placed('root-bundle', -994.7, doorY + dy, mz + dz, yw, sc, tx, tz);

  // Tufts and flowers on the dome and round its foot, so the join blends into the lawn.
  const dressing = ['grass-tuft', 'wildflower-patch', 'fern-clump', 'grass-tuft'];
  const scales: Record<string, number> = { 'grass-tuft': 2.2, 'wildflower-patch': 0.85, 'fern-clump': 1.8 };
  for (let i = 0; i < 14; i++) {
    const a = rnd(i + 100) * Math.PI * 2;
    const d = 0.8 + rnd(i + 120) * 3.9;
    const id = dressing[i % dressing.length];
    placed(id, mx + Math.cos(a) * d, domeY(d), mz + Math.sin(a) * d, rnd(i + 140) * 6.28, scales[id] * (0.8 + rnd(i + 160) * 0.5));
  }
  for (let i = 0; i < 14; i++) {
    const a = 0.55 + (i / 14) * (Math.PI * 2 - 1.1) + (rnd(i + 200) - 0.5) * 0.3; // skip the door side (a near 0)
    const d = 5.7 + rnd(i + 220) * 1.3;
    const x = mx + Math.cos(a) * d, z = mz + Math.sin(a) * d;
    const id = dressing[(i + 1) % dressing.length];
    placed(id, x, ground(x, z) - 0.03, z, rnd(i + 240) * 6.28, scales[id] * (0.8 + rnd(i + 260) * 0.5));
  }

  // ---- A tiny mole-height letterbox and a boot scraper by the step. --------------------------------------------------
  const lbX = -994.0, lbZ = 298.3;
  placed('mailbox', lbX, ground(lbX, lbZ), lbZ, E, 0.45);
  boxes.push({ minX: lbX - 0.08, maxX: lbX + 0.08, minZ: lbZ - 0.08, maxZ: lbZ + 0.08, h: ground(lbX, lbZ) + 0.36 });
  plate('LETTERS\n(SMALL)', lbX + 0.12, ground(lbX, lbZ) + 0.17, lbZ, E, 0.3, 0.14);
  statics.push({ id: 'stepping-stone', x: -992.5, y: ground(-992.5, 301.3) + 0.01, z: 301.3, yaw: 0.3, scale: 2.2 });
  statics.push({ id: 'rolled-doormat-pack', x: -992.1, y: ground(-992.1, 301.5), z: 301.5, yaw: 0.9, scale: 1.4 });
  sign('SCRAPE BOOTS.\nMOLES: SCRAPE PAWS.\nGNOMES: SCRAPE BOTH,\nTO BE SAFE.', -991.6, 301.9, E, 0.55, 1.05, 0.55);

  // ---- Molehills round the mound (no colliders). --------------------------------------------------------------------
  for (const [x, z] of molehills) statics.push({ id: 'mole-hill', x, y: ground(x, z), z });
  // A wandering trail of molehills off toward Hedgeworth Links ("the mole by the ninth green"); no colliders.
  for (let i = 0; i < 11; i++) {
    const x = -1004 - i * 0.25 + (i % 2 ? 1.9 : -1.9) + (rnd(i + 300) - 0.5) * 1.2;
    const z = 316 + i * 8.6 + (rnd(i + 320) - 0.5) * 1.5;
    statics.push({ id: 'mole-hill', x, y: ground(x, z) - 0.03, z, yaw: rnd(i + 340) * 6.28, scale: 0.85 + rnd(i + 360) * 0.5 });
  }

  // ---- A doormat in front of the door (the rug prefab, scaled to 1.2 x 0.8 m) and its plate. -----------------------
  const matX = -992.9;
  if (getPrefab('rug')) statics.push({ id: 'rug', x: matX, y: ground(matX, mz) + 0.03, z: mz, yaw: E, scale: 0.55 });
  else flatDecal(new THREE.PlaneGeometry(1.2, 0.8), 0x7a4a2a, LAYER.marking, matX, mz, E);
  sign('WIPE YOUR PAWS\n(if it pleases you)', -991.2, 298.6, E, 0.7, 0.8, 0.4);

  // ---- The post box: a mailbox on its own post, with a plate on its front. ---------------------------------------------
  const boxX = -994, boxZ = 296.5;
  const mailbox = standing('mailbox', boxX, boxZ, E);
  if (mailbox) {
    const b = new THREE.Box3().setFromObject(mailbox);
    boxes.push({ minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z, h: b.max.y });
  }
  plate('LOAMDEEP POST\nletters for moles\nno spades', boxX + 0.2, ground(boxX, boxZ) + 0.45, boxZ, E, 0.7, 0.3);

  // ---- The lamp on a short post beside the door. --------------------------------------------------------------------
  const lampX = -993.8, lampZ = 302.2;
  if (getPrefab('mole-lamp-lit')) statics.push({ id: 'mole-lamp-lit', x: lampX, y: ground(lampX, lampZ), z: lampZ, yaw: E });
  post(lampX, lampZ, 1.1);
  placeRoundBox(boxes, lampX, lampZ, 0.1, ground(lampX, lampZ) + 1.1);

  // ---- Signs facing east to the road. ------------------------------------------------------------------------------
  sign('THE BURROW DOOR\nLoamdeep, below\nVisitors: knock low', -989.5, 295.5, E, 1.4, 1.3, 0.8);
  // The gnome sign is crooked, with the mole plate tidily right under it.
  const warn = sign('WARNING: MOLES.\nROOT-EATERS.\nKEEP SPADES HANDY.\n(HOA Pest Notice 12)', -987.5, 310.4, E, 1.5, 1.3, 0.9, 0xfff2a8);
  warn.rotation.z = 0.06;
  plate('We eat grubs.\nThe grubs eat the roots.\nKind regards.', -987.5 + 0.08, ground(-987.5, 310.4) + 0.8, 310.4, E, 0.7, 0.36, 0xfffdf5);

  // ---- Vignette 1: a gnome's spade stuck in a molehill, with a polite note tied to the handle. ---------------------
  const spadeX = -1006, spadeZ = 309;
  const spade = standing('ranch-spade', spadeX, spadeZ, 0.4);
  if (spade) {
    spade.rotation.z = 0.2;
    spade.rotation.order = 'YXZ';
    const sp = placementOf(spade);
    if (sp) boxes.push(...propColliders(sp));
  }
  plate('Is this yours?\nWe found it in our ceiling.', spadeX + 0.2, ground(spadeX, spadeZ) + 1.0, spadeZ, E, 0.7, 0.36);

  // ---- Vignette 2: a little picnic for one on a cloth by the mound, facing the sunset. ---------------------------------
  const clothX = -996.5, clothZ = 306.5;
  flatDecal(new THREE.PlaneGeometry(1.4, 1.0), CLOTH, LAYER.marking, clothX, clothZ, -E);
  if (getPrefab('espresso-cup')) statics.push({ id: 'espresso-cup', x: clothX - 0.5, y: ground(clothX, clothZ) + 0.03, z: clothZ - 0.2 });
  if (getPrefab('grub-bread')) statics.push({ id: 'grub-bread', x: clothX - 0.15, y: ground(clothX, clothZ) + 0.03, z: clothZ + 0.2 });
  // A pair of tiny spectacles folded beside it: no prefab yet, so none is placed (see the B7 report).

  scene.add(group);
  const batch = buildStaticCells(statics, { name: 'burrow-door' });
  scene.add(batch);
}
