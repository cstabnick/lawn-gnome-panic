// Windfall Croft (E16 issue D2): the croft's static scenery. The fence and gate, the farmhouse and barn, the eight beds
// (soil only: the living crops are src/farm/), the stall, seed rack, For Sale board and water butt, the orchard, a
// scarecrow, the oak's soil patch, the dirt tracks, and three vignettes that tell the croft's story without text.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import { buildPieces, planPieces, textPlate, type HomePiece } from '../homes/pieces';
import { buildStaticCells } from '../engine/cull';
import { heightAt } from '../terrain/terrain';
import type { Box } from '../types';
import { BEDS, CROFT } from '../farm/types';
import { varyHandTree } from '../trees/handPlaced';

const HALF_PI = Math.PI / 2;
const FENCE_SEG = 4;
const FENCE_H = 1.1;
const SITE = CROFT.site;
const INSET = 1;
/** The east fence stretch (z) that is sagging when the croft is for sale and neat when it is bought. */
const SAG_Z0 = 520, SAG_Z1 = 528;

/** The orchard's five apple trees along the south wall (W4-21b: each varied in height by its position). */
export function croftTreePieces(): HomePiece[] {
  return [70, 82, 94, 106, 114].map((tx) => varyHandTree('croft', { prefab: 'croft-apple-tree', x: tx, z: 559, yaw: 0, solid: false }));
}

/** A fence run from a to b along x (alongX) or z, at the fixed coordinate `at`, in segments of about 4 m. */
function fenceRun(a: number, b: number, at: number, alongX: boolean): HomePiece[] {
  const n = Math.max(1, Math.round((b - a) / FENCE_SEG));
  const len = (b - a) / n;
  const out: HomePiece[] = [];
  for (let i = 0; i < n; i++) {
    const t = a + (i + 0.5) * len;
    out.push(alongX
      ? { prefab: 'croft-fence', x: t, z: at, yaw: 0, scale: len / FENCE_SEG, solid: false }
      : { prefab: 'croft-fence', x: at, z: t, yaw: HALF_PI, scale: len / FENCE_SEG, solid: false });
  }
  return out;
}

/** One thin collider (0.2 m) for a fence side. */
function wall(boxes: Box[], minX: number, maxX: number, minZ: number, maxZ: number): void {
  boxes.push({ minX, maxX, minZ, maxZ, h: heightAt((minX + maxX) / 2, (minZ + maxZ) / 2) + FENCE_H });
}

/** A flat decal on the ground at (x, z), its own material on the given draw layer. */
function flatPatch(scene: THREE.Scene, name: string, geo: THREE.BufferGeometry, x: number, z: number,
  layer: 'road' | 'area' | 'decal', color: number, lift: number): void {
  const mat = flatLayer(new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }), LAYER[layer]);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -HALF_PI;
  mesh.position.set(x, heightAt(x, z) + lift, z);
  mesh.name = name;
  scene.add(mesh);
}

/** A rectangle x0..x1, z0..z1 as a flat patch. */
function rectPatch(scene: THREE.Scene, name: string, x0: number, x1: number, z0: number, z1: number,
  layer: 'road' | 'area', color: number, lift: number): void {
  flatPatch(scene, name, new THREE.PlaneGeometry(x1 - x0, z1 - z0), (x0 + x1) / 2, (z0 + z1) / 2, layer, color, lift);
}

// ---- Run down before the croft is bought, tidy after (review G6#23) ----------------------------------------------------

let croftOwned = false;
let rundownGroup: THREE.Group | null = null;
let tidyGroup: THREE.Group | null = null;

function applyOwned(): void {
  if (rundownGroup) rundownGroup.visible = !croftOwned;
  if (tidyGroup) tidyGroup.visible = croftOwned;
}

/** Show the croft tidy (bought) or run down (for sale). Safe to call before buildCroft: the state is kept. */
export function setCroftOwned(owned: boolean): void {
  croftOwned = owned;
  applyOwned();
}

/** A culled static batch of the pieces, as one group (nothing is added to the scene; colliders are not made). */
function pieceGroup(pieces: readonly HomePiece[], name: string): THREE.Group {
  const plan = planPieces(pieces);
  if (plan.missing.length) console.warn(`${name}: missing prefabs: ${plan.missing.join(', ')}`);
  if (plan.placements.length) {
    return buildStaticCells(plan.placements, { lights: false, name, cls: 'building' });
  }
  const g = new THREE.Group();
  g.name = name;
  return g;
}

/** A small deterministic 0..1 hash, so the weeds stand in the same places every run. */
function rnd(i: number, k: number): number {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

/** Weeds in every bed, long grass round the fence and the field, a sagging gate and a smashed pane. */
function rundownPieces(): HomePiece[] {
  const out: HomePiece[] = [];
  // Weeds in the beds: nine clumps and a thistle or two in each.
  for (const b of BEDS) {
    for (let i = 0; i < 9; i++) {
      const k = b.index * 31 + i;
      out.push({ prefab: 'croft-weed-clump', x: b.x + (rnd(k, 1) - 0.5) * (b.w - 0.4), z: b.z + (rnd(k, 2) - 0.5) * (b.d - 0.6),
        yaw: rnd(k, 3) * 6.28, scale: 0.9 + rnd(k, 4) * 0.7, solid: false });
    }
    for (let i = 0; i < 1 + (b.index % 2); i++) {
      const k = b.index * 17 + i + 500;
      out.push({ prefab: 'croft-thistle', x: b.x + (rnd(k, 1) - 0.5) * (b.w - 0.6), z: b.z + (rnd(k, 2) - 0.5) * (b.d - 0.8),
        yaw: rnd(k, 3) * 6.28, scale: 0.9 + rnd(k, 4) * 0.4, solid: false });
    }
  }
  // Long grass: along the inside of the fence and scattered through the field, off the beds, tracks, yard and orchard.
  const clear = (x: number, z: number): boolean => {
    for (const b of BEDS) if (Math.abs(x - b.x) < b.w / 2 + 1 && Math.abs(z - b.z) < b.d / 2 + 1) return false;
    if (x > 60 && x < 113 && z > 533.2 && z < 537) return false; // gate track
    if (x > 110 && x < 114 && z > 511 && z < 537) return false; // house track
    if (x > 110 && x < 123 && z > 511 && z < 516) return false; // door track
    if (x > 114 && x < 123 && z > 544 && z < 560) return false; // farmyard
    if (x > 120 && x < 136 && z > 504 && z < 522) return false; // farmhouse
    if (x > 120 && x < 136 && z > 544 && z < 562) return false; // barn
    if (x > 62 && x < 72 && z > 520 && z < 545) return false; // stall, rack and board by the gate
    if (z > 552 && z < 566) return false; // orchard
    return true;
  };
  let n = 0;
  for (let i = 0; i < 400 && n < 110; i++) {
    const edge = i % 2 === 0;
    const x = edge ? 62 + rnd(i, 7) * 76 : 64 + rnd(i, 5) * 74;
    const z = edge ? (rnd(i, 8) < 0.5 ? 506.2 + rnd(i, 9) * 2.4 : 561.5 + rnd(i, 9) * 1.4) : 506 + rnd(i, 6) * 48;
    if (!clear(x, z)) continue;
    out.push({ prefab: 'seed-head-grass', x, z, yaw: rnd(i, 10) * 6.28, scale: 1.3 + rnd(i, 11) * 0.8, solid: false });
    n++;
  }
  // The east fence's middle run has sagged: the panels sink into the grass, the middle one lowest and leaning.
  const sagX = SITE.maxX - INSET;
  fenceRun(SAG_Z0, SAG_Z1, sagX, false).forEach((p, i) => {
    out.push({ ...p, y: i === 0 ? -0.1 : -0.3, yaw: p.yaw + (i === 0 ? 0.1 : -0.08), solid: false });
  });
  // Nettles by the barn's east end (the croft's shed is the barn): clumps of weed standing thick against the fence.
  for (let i = 0; i < 6; i++) {
    out.push({ prefab: 'croft-weed-clump', x: 135.8 + rnd(i, 31) * 2.6, z: 546.5 + rnd(i, 32) * 11, yaw: rnd(i, 33) * 6.28,
      scale: 1.2 + rnd(i, 34) * 0.5, solid: false });
  }
  // The gate: the north leaf sagging to the grass, the south leaf a stub, and a tuft growing through the gap.
  out.push({ prefab: 'croft-gate-sagging', x: 61, z: 531, yaw: -HALF_PI, scale: 0.9, solid: false });
  out.push({ prefab: 'croft-gate-sagging', x: 61, z: 539, yaw: HALF_PI, scale: 0.45, solid: false });
  out.push({ prefab: 'seed-head-grass', x: 61.3, z: 533.6, yaw: 1, scale: 1.4, solid: false });
  // The farmhouse's left window (local x -4 on the +z face, 5.04 out): world x = 128 - 5.04, z = 513 - 4.
  out.push({ prefab: 'croft-broken-pane', x: 128 - 5.04, z: 509, yaw: -HALF_PI, solid: false });
  return out;
}

/** What the owner does with the place: a mended pane and a level gate. */
function tidyPieces(): HomePiece[] {
  return [
    { prefab: 'croft-gate-neat', x: 61, z: 531, yaw: -HALF_PI, scale: 0.9, solid: false },
    { prefab: 'croft-mended-pane', x: 128 - 5.04, z: 509, yaw: -HALF_PI, solid: false },
    ...fenceRun(SAG_Z0, SAG_Z1, SITE.maxX - INSET, false),
  ];
}

export function buildCroft(scene: THREE.Scene, boxes: Box[]): void {
  const { x: gx, z: gz } = CROFT.gate;
  const pieces: HomePiece[] = [];

  // Fence: a 1 m inset rectangle, with the 8 m gate gap in the west side (z 531..539).
  const x0 = SITE.minX + INSET, x1 = SITE.maxX - INSET, z0 = SITE.minZ + INSET, z1 = SITE.maxZ - INSET;
  pieces.push(...fenceRun(x0, x1, z0, true));
  // South side: picket fence at the corners, a low dry-stone wall along the orchard (x 66..116) with windfalls over it.
  const wallX0 = 66, wallX1 = 116;
  pieces.push(...fenceRun(x0, wallX0, z1, true), ...fenceRun(wallX1, x1, z1, true));
  const nWall = Math.round((wallX1 - wallX0) / 2.94);
  for (let i = 0; i < nWall; i++) {
    const len = (wallX1 - wallX0) / nWall;
    pieces.push({ prefab: 'drystone-wall', x: wallX0 + (i + 0.5) * len, z: z1, yaw: 0, scale: len / 3.06, solid: false });
  }
  // The east fence's middle stretch is the run-down sagging run (rundownPieces) or a neat run (tidyPieces), not here.
  pieces.push(...fenceRun(z0, SAG_Z0, x1, false), ...fenceRun(SAG_Z1, z1, x1, false));
  pieces.push(...fenceRun(z0, gz - 4, x0, false), ...fenceRun(gz + 4, z1, x0, false));
  wall(boxes, x0, x1, z0 - 0.1, z0 + 0.1);
  wall(boxes, x0, x1, z1 - 0.1, z1 + 0.1);
  wall(boxes, x1 - 0.1, x1 + 0.1, z0, z1);
  wall(boxes, x0 - 0.1, x0 + 0.1, z0, gz - 4);
  wall(boxes, x0 - 0.1, x0 + 0.1, gz + 4, z1);

  // Gate sign on a post just outside the gap (north of it), facing the road.
  const signX = 60.3, signZ = gz - 5.5;
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.3, 0.1),
    new THREE.MeshLambertMaterial({ color: 0x5a4330 }));
  post.position.set(signX, heightAt(signX, signZ) + 0.65, signZ);
  post.name = 'croft-gate-post';
  scene.add(post);
  scene.add(textPlate('WINDFALL CROFT', signX - 0.15, heightAt(signX, signZ) + 1.3, signZ, -HALF_PI,
    { w: 1.4, h: 0.35, bg: 0x5f7d4a, fg: 0xf3e9cf }));

  // Buildings (explicit colliders: the rotated footprints, see the issue).
  pieces.push({ prefab: 'croft-farmhouse', x: CROFT.farmhouse.x, z: CROFT.farmhouse.z, yaw: -HALF_PI, solid: false });
  pieces.push({ prefab: 'croft-barn', x: CROFT.barn.x, z: CROFT.barn.z, yaw: -HALF_PI, solid: false });
  boxes.push({ minX: 123, maxX: 133, minZ: 506, maxZ: 520, h: heightAt(128, 513) + 7 });
  boxes.push({ minX: 122, maxX: 134, minZ: 546, maxZ: 560, h: heightAt(128, 553) + 8 });

  // Beds: soil only, walked onto to plant, so no colliders.
  for (const b of BEDS) pieces.push({ prefab: 'croft-bed', x: b.x, z: b.z, yaw: 0, solid: false });

  // The stall, seed rack, For Sale board and water butt (small colliders from their prefabs).
  pieces.push({ prefab: 'croft-stall', x: CROFT.stall.x, z: CROFT.stall.z, yaw: -HALF_PI });
  pieces.push({ prefab: 'croft-seed-rack', x: CROFT.seedRack.x, z: CROFT.seedRack.z, yaw: -HALF_PI });
  pieces.push({ prefab: 'croft-for-sale', x: CROFT.forSale.x, z: CROFT.forSale.z, yaw: -HALF_PI });
  pieces.push({ prefab: 'croft-water-butt', x: CROFT.waterButt.x, z: CROFT.waterButt.z, yaw: 0 });

  // Orchard along the south wall: five trees with trunk colliders, windfalls over the wall and a few inside.
  const treeZ = 559;
  for (const tree of croftTreePieces()) {
    const tx = tree.x;
    pieces.push(tree);
    boxes.push({ minX: tx - 0.4, maxX: tx + 0.4, minZ: treeZ - 0.4, maxZ: treeZ + 0.4, h: heightAt(tx, treeZ) + 3 });
  }
  for (let i = 0; i < 9; i++) {
    const x = 68 + i * 5.4 + (i % 2) * 0.8;
    const z = i % 3 === 0 ? 561 : 566 + ((i * 7) % 5) * 0.8;
    pieces.push({ prefab: 'crab-apple', x, z, yaw: i * 1.3, solid: false });
  }

  // More windfalls, on both sides of the wall: in the orchard grass, and outside it rolling away in the verge.
  for (let i = 0; i < 14; i++) {
    const x = 67 + i * 3.5 + rnd(i, 21) * 1.5;
    const inside = i % 3 !== 0;
    const z = inside ? 562 + rnd(i, 22) * 1.3 : 565.3 + rnd(i, 23) * 3.2;
    pieces.push({ prefab: 'crab-apple', x, z, yaw: i * 2.1, solid: false });
  }

  // Scarecrow in the field, facing west, in its Levelright hard hat.
  pieces.push({ prefab: 'croft-scarecrow', x: 78, z: 540, yaw: -HALF_PI });

  // Vignette 1 (110, 512): "The last owner left". A hand cart with a trunk, a lamp and a birdcage (a feeder stands in
  // for the cage) and a hat left on the handle.
  pieces.push({ prefab: 'wooden-cart', x: 110, z: 511, yaw: 0.4, solid: false });
  pieces.push({ prefab: 'wooden-chest', x: 109.6, z: 510.4, yaw: 0.2, solid: false });
  pieces.push({ prefab: 'lamp', x: 111.6, z: 512.8, yaw: 0, solid: false });
  pieces.push({ prefab: 'bird-feeder', x: 108.2, z: 513.2, yaw: 0, solid: false });
  pieces.push({ prefab: 'croft-straw-hat', x: 107.2, z: 510.6, yaw: 0, solid: false });

  // Vignette 2 (80, 510): "The bargain is the weeds". A wheelbarrow of pulled weeds, a fork stuck in the ground and a
  // ring of weeds left standing round it. The weeds are small tufts with no colliders.
  pieces.push({ prefab: 'wheelbarrow', x: 80, z: 510, yaw: 0.3, solid: false });
  pieces.push({ prefab: 'hand-fork', x: 81.8, z: 511.6, yaw: 0.6, solid: false });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    pieces.push({ prefab: 'grass-tuft', x: 80 + Math.cos(a) * 2.4, z: 510 + Math.sin(a) * 2.4, yaw: a, solid: false });
  }

  // Vignette 3 (135, 534): "The apples stayed". Three crates by the farmhouse's south-east corner, all full of apples,
  // and a price board leaning on them.
  pieces.push({ prefab: 'crate', x: 134.2, z: 532.4, yaw: 0, solid: false });
  pieces.push({ prefab: 'crate', x: 135.8, z: 532.4, yaw: 0.1, solid: false });
  pieces.push({ prefab: 'crate', x: 135, z: 533.9, yaw: -0.1, solid: false });
  for (let i = 0; i < 6; i++) {
    pieces.push({ prefab: 'crab-apple', x: 134 + (i % 3) * 0.9, z: 531.8 + Math.floor(i / 3) * 0.6, yaw: i, solid: false, y: 0.8 });
  }

  boxes.push(...buildPieces(scene, pieces, 'croft'));

  rundownGroup = pieceGroup(rundownPieces(), 'croft-rundown');
  tidyGroup = pieceGroup(tidyPieces(), 'croft-tidy');
  scene.add(rundownGroup, tidyGroup);
  applyOwned();

  scene.add(textPlate('APPLES FREE. PLEASE.', 136.4, heightAt(136.4, 533.6) + 0.7, 533.6, -HALF_PI,
    { w: 0.6, h: 0.3, bg: 0xf3e9cf, fg: 0x3b2a1a }));

  // Ground: the oak's soil patch, the dirt tracks (gate to beds and to the farmhouse door), the farmyard in front of
  // the barn.
  const oak = CROFT.oak;
  flatPatch(scene, 'croft-oak-soil', new THREE.CircleGeometry(1.2, 24), oak.x, oak.z, 'decal', 0x4a3a28, 0.03);
  rectPatch(scene, 'croft-track-gate', gx, 112, 534.2, 535.8, 'road', 0x8a6e4b, 0.04);
  rectPatch(scene, 'croft-track-house', 111, 112.6, 512.5, 535.8, 'road', 0x8a6e4b, 0.04);
  rectPatch(scene, 'croft-track-door', 112, 121.5, 512.5, 514.1, 'road', 0x8a6e4b, 0.04);
  rectPatch(scene, 'croft-farmyard', 116, 121.5, 546, 558, 'area', 0x9c9385, 0.03);
}
