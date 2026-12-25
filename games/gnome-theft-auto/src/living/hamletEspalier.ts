// Espalier End, the Trellisdown hamlet (E31): a genteel estate-gardeners' hamlet where everything is trained, clipped
// and espaliered. Ring of cottages round a small green, a pump, three little stories (the Topiary Contest, the Pear
// Incident, the Feud), a notice board and two residents.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import type { Box } from '../types';
import type { AmbientGnomeDef } from '../npc/ambientGnomes';
import { propColliders } from '../worldBuild/solidProps';
import { heightAt } from '../terrain/terrain';
import { textPlate } from '../homes/pieces';
import { addNoticeSpot } from '../homes/notices';
import { HAMLETS } from './config';
import { placePieces, prefabBounds, type Piece } from './place';

const CX = HAMLETS.find((h) => h.id === 'espalier-end')?.x ?? -1080;
const CZ = HAMLETS.find((h) => h.id === 'espalier-end')?.z ?? -420;
const GREEN_R = 10;
const RING_R = 36;
const HOUSE_COUNT = 12;

// Jitter off the ring, per house: angle (deg), radius (m), yaw (deg). Fixed numbers, so the village is the same every run.
const JIT_A = [-8, 6, 5, -4, 7, -9, 8, -6, 10, -8, 6, -7];
const JIT_R = [4, -5, 5, -6, -4, 6, -5, 4, -6, 5, -4, 6];
const JIT_YAW = [7, -9, 5, -6, 11, -4, -8, 6, -10, 9, -5, 4];
const BEDS = [0xc9b99a, 0xa8b58a, 0xd6b8a0, 0xb7a98c];
const PEAR_LEAF = [0x5a8a3a, 0x6f9a3e, 0x4d7d38];
type Top = readonly [string, number] | null;
/** Each house's two entries at the gate (left, right): different plants, heights and gaps, never a matching pair. */
const TOPIARY: ReadonlyArray<readonly [Top, Top]> = [
  [['euro-topiary-spiral', 1.35], ['euro-topiary-lollipop', 0.8]],
  [['euro-topiary-lollipop', 1.5], null],
  [['boxwood-ball', 1.9], ['euro-topiary-spiral', 0.7]],
  [['euro-topiary-spiral', 0.9], ['boxwood-ball', 1.3]],
  [null, ['euro-topiary-lollipop', 1.25]],
  [['euro-topiary-spiral', 1.6], ['euro-topiary-spiral', 0.75]],
  [['boxwood-ball', 1.0], ['euro-topiary-lollipop', 1.6]],
  [['euro-topiary-lollipop', 0.7], ['boxwood-ball', 2.1]],
  [['euro-topiary-spiral', 1.15], null],
  [['boxwood-ball', 1.5], ['boxwood-ball', 0.8]],
  [['euro-topiary-lollipop', 1.3], ['euro-topiary-spiral', 1.0]],
  [['euro-topiary-spiral', 0.8], ['euro-topiary-lollipop', 1.45]],
];

const CREAMS = [0xf2e6c8, 0xe9dcb8, 0xf5eedb];
const SAGES = [0xb7c9a8, 0xa9bd9a, 0xc4d2b4];
const TRIM = [0x6b7f5e, 0x7a6a50, 0x5d7260];

/** Yaw that turns a piece's front (+z) toward the centre. */
function faceCentre(x: number, z: number): number { return Math.atan2(CX - x, CZ - z); }

/** Lowest ground under the four footprint corners of a house (yaw, scale applied). */
function lowestCorner(id: string, x: number, z: number, yaw: number, s: number): number {
  const b = prefabBounds(id), c = Math.cos(yaw), sn = Math.sin(yaw);
  let lo = Infinity;
  for (const x0 of [b.min.x, b.max.x]) for (const z0 of [b.min.z, b.max.z]) {
    lo = Math.min(lo, heightAt(x + (x0 * c + z0 * sn) * s, z + (-x0 * sn + z0 * c) * s));
  }
  return lo;
}

/** World offset of a local (lx, lz) on a piece at (x, z) turned by yaw. */
function local(x: number, z: number, yaw: number, lx: number, lz: number): [number, number] {
  return [x + lx * Math.cos(yaw) + lz * Math.sin(yaw), z - lx * Math.sin(yaw) + lz * Math.cos(yaw)];
}

/** The pure plan: the houses first (so they claim their ground), then the dressing and the stories. */
export function planEspalierEnd(): Piece[] {
  const out: Piece[] = [];
  // Houses: twelve, jittered off the ring round the green (Judge Quince deducts points for symmetry), fronts turned a few
  // degrees off the centre, in creams and sages.
  for (let i = 0; i < HOUSE_COUNT; i++) {
    const a = (10 + i * 30 + JIT_A[i]) * Math.PI / 180, r = RING_R + JIT_R[i];
    const x = CX + r * Math.sin(a), z = CZ + r * Math.cos(a);
    const yaw = faceCentre(x, z) + JIT_YAW[i] * Math.PI / 180;
    const thatched = i % 3 === 1;
    const id = thatched ? 'thatched-cottage' : 'gnome-cottage';
    const scale = (thatched ? 1.1 : 1.25) * (1 + ((i * 7) % 5 - 2) * 0.02);
    const tint = (i % 2 ? SAGES : CREAMS)[i % 3];
    out.push({ id, x, z, yaw, scale, tint, trim: TRIM[i % 3], y: lowestCorner(id, x, z, yaw, scale), solid: true });
  }
  // Each house: a flower bed, its own lopsided topiary entry at the gate, a pear tree, a washing line behind, a water butt.
  for (let i = 0; i < HOUSE_COUNT; i++) {
    const h = out[i], yaw = h.yaw ?? 0;
    const [gx, gz] = local(h.x, h.z, yaw, (i % 3 - 1) * 0.5, 6.3);
    out.push({ id: 'flower-bed', x: gx, z: gz, yaw: yaw + (i % 4 - 1.5) * 0.08, scale: 0.65 + (i % 5) * 0.06, tint: BEDS[i % BEDS.length] });
    const [t1, t2] = TOPIARY[i];
    if (t1) { const [tx, tz] = local(h.x, h.z, yaw, 2.2 + (i % 3) * 0.5, 5.2 + (i % 2) * 0.7); out.push({ id: t1[0], x: tx, z: tz, scale: t1[1] }); }
    if (t2) { const [ux, uz] = local(h.x, h.z, yaw, -2.9 + (i % 4) * 0.4, 5.9 - (i % 3) * 0.5); out.push({ id: t2[0], x: ux, z: uz, scale: t2[1] }); }
    const [wx, wz] = local(h.x, h.z, yaw, 0, -6.2);
    out.push({ id: 'euro-washing-line', x: wx, z: wz, yaw: yaw + Math.PI });
    const [bx, bz] = local(h.x, h.z, yaw, 4.4, 0.5);
    out.push({ id: 'euro-water-butt', x: bx, z: bz, yaw });
    if (i % 2 === 0) {
      const [ex, ez] = local(h.x, h.z, yaw, -4.6, -1);
      out.push({ id: 'euro-espalier-pear', x: ex, z: ez, yaw: yaw + Math.PI / 2 });
    }
    if (i % 4 === 1) {
      const [rx, rz] = local(h.x, h.z, yaw, 0, 9);
      out.push({ id: 'euro-rose-arch', x: rx, z: rz, yaw });
    }
    // A free-standing pear in every garden, on alternating sides, and pears that have already left it.
    const side = i % 2 ? -1 : 1;
    const [px, pz] = local(h.x, h.z, yaw, side * (7 + (i % 3) * 0.6), 2.5 + (i % 4) * 0.8);
    out.push({ id: 'pear-tree', x: px, z: pz, scale: 0.9 + (i % 3) * 0.1, tint: PEAR_LEAF[i % 3] });
    for (let k = 0; k < 2; k++) {
      const [fx, fz] = local(px, pz, yaw, 1.1 + k * 0.7, 0.8 - k * 1.1);
      out.push({ id: 'fallen-pear', x: fx, z: fz, yaw: i + k * 2, scale: 1.2 });
    }
  }

  // The centre: pump, benches round it, a picnic table, the phone box and the notice board.
  out.push({ id: 'village-pump', x: CX, z: CZ, yaw: 0, solid: true });
  for (const [dx, dz] of [[4.5, 0], [-4.5, 0], [0, 4.5]] as const) {
    out.push({ id: 'bench', x: CX + dx, z: CZ + dz, yaw: faceCentre(CX + dx, CZ + dz) + Math.PI });
  }
  out.push({ id: 'hamlet-picnic-table', x: CX - 6.5, z: CZ - 6.5, yaw: 0.6 });
  out.push({ id: 'hamlet-phone-box', x: CX + 8, z: CZ + 10, yaw: faceCentre(CX + 8, CZ + 10), solid: true });
  out.push({ id: 'rules-board', x: CX + 12, z: CZ - 6, yaw: faceCentre(CX + 12, CZ - 6), solid: true });
  out.push({ id: 'litter-bin', x: CX + 6, z: CZ - 4, yaw: 0 });
  out.push({ id: 'mailbox', x: CX - 8, z: CZ + 9, yaw: faceCentre(CX - 8, CZ + 9) });
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3 + 0.3;
    out.push({ id: 'euro-geranium-pot', x: CX + 8.5 * Math.sin(a), z: CZ + 8.5 * Math.cos(a) });
  }

  // By the road: the bus shelter, signs, the shrine, a milestone.
  out.push({ id: 'bus-shelter', x: -1050, z: -478, yaw: Math.PI, solid: true });
  out.push({ id: 'wayside-shrine', x: -1100, z: -480, yaw: Math.PI, solid: true });
  out.push({ id: 'milestone', x: -1005, z: -484, yaw: Math.PI });
  out.push({ id: 'hamlet-sign', x: -1020, z: -488, yaw: Math.PI, solid: true });
  out.push({ id: 'hamlet-sign', x: -1140, z: -488, yaw: Math.PI, solid: true });
  out.push({ id: 'mailbox', x: -1046, z: -474, yaw: Math.PI });

  // The pear stand by the pump, with a pear-shaped honesty box beside it.
  out.push({ id: 'pear-stand', x: CX + 1.6, z: CZ - 4.4, yaw: 0.12, solid: true });
  out.push({ id: 'pear-honesty-box', x: CX + 3.9, z: CZ - 3.6, yaw: -0.5 });

  // The long hedge along the road side: many pieces, each a little higher, lower or off the line, with a gap by the bus
  // shelter, a rose-arch gate, and the Pear Incident's gap where the pears got out.
  for (let i = 0, x = -1152; x < -992; i++, x += 4.4) {
    const skip = (x > -1062 && x < -1038) || (x > -1036 && x < -1014) || (x > -1103 && x < -1091);
    if (skip) continue;
    const wob = Math.sin(i * 1.9) * 0.5 + Math.sin(i * 0.7) * 0.3;
    out.push({ id: 'hedgerow', x, z: -469 + wob, yaw: Math.sin(i * 2.3) * 0.07, scale: 0.85 + ((i * 5) % 7) * 0.02, solid: true });
  }
  out.push({ id: 'euro-rose-arch', x: -1097, z: -469, yaw: 0 });

  // Pears in transit at the road edge: rolled out of the gap, one in the gutter, and a barrow of them.
  const roll: ReadonlyArray<readonly [number, number]> = [
    [-1034, -489], [-1029, -490.5], [-1038, -491.5], [-1026, -488], [-1062, -490], [-1111, -490.5], [-1124, -489], [-1147, -491],
    [-1005, -490], [-1018, -493.5],
  ];
  roll.forEach(([x, z], i) => out.push({ id: 'fallen-pear', x, z, yaw: i * 1.3, scale: 1.2 }));
  out.push({ id: 'wheelbarrow', x: -1080, z: -488, yaw: 0.5, scale: 2 });
  for (let k = 0; k < 6; k++) out.push({ id: 'fallen-pear', x: -1080 + Math.cos(0.5) * ((k % 3) - 1) * 0.28 + Math.sin(0.5) * (Math.floor(k / 3) - 0.3) * 0.3, z: -488 - Math.sin(0.5) * ((k % 3) - 1) * 0.28 + Math.cos(0.5) * (Math.floor(k / 3) - 0.3) * 0.3, lift: 0.7, yaw: k * 1.1, scale: 1.2 });

  // Plot edges: a drystone wall run to the south, a hedgerow run to the west.
  for (let i = 0; i < 6; i++) out.push({ id: 'drystone-wall', x: CX - 10 + i * 3.4, z: CZ + 60, yaw: 0, solid: true });
  for (let i = 0; i < 5; i++) out.push({ id: 'hedgerow', x: CX - 55, z: CZ - 10 + i * 4.4, yaw: Math.PI / 2, solid: true });
  for (let i = 0; i < 4; i++) out.push({ id: 'drystone-wall', x: CX + 58, z: CZ - 14 + i * 3.4, yaw: Math.PI / 2, solid: true });

  // Vignette 1, the Topiary Contest: four clipped entries on plinths with rosette pots, the winner a hedge clipped into a
  // ride-on mower, and a half-clipped fifth with the ladder and shears abandoned beside it.
  const contest: ReadonlyArray<readonly [string, number]> = [
    ['euro-topiary-spiral', 1], ['euro-topiary-lollipop', 1], ['boxwood-ball', 1], ['ride-on-mower', 0.5],
  ];
  contest.forEach(([id, s], i) => {
    // Not a row: each entry stands a little off the last, as if the owners argued about the spacing.
    const x = CX - 9 + i * 3.6 + [0, -0.6, 0.5, 0.2][i], z = CZ + 16 + [0.7, -0.9, 0.5, -0.3][i];
    out.push({ id: 'dayg-story-statue-plinth', x, z, yaw: [0.2, -0.15, 0.3, -0.25][i], tint: [0xc9b99a, 0xb5a88a, 0xd1c3a4, 0xa99d82][i], solid: id === 'ride-on-mower' }); // a plant on a solid plinth would be skipped by placePieces
    out.push({ id, x, z, lift: 1.31, scale: s, tint: id === 'ride-on-mower' ? 0x3d7a3a : undefined, trim: id === 'ride-on-mower' ? 0x2d5a2c : undefined, yaw: id === 'ride-on-mower' ? Math.PI / 2 : 0 });
    out.push({ id: 'euro-geranium-pot', x: x + 0.1, z: z + 1.2, tint: i === 3 ? 0xd4af37 : 0xc0392b });
  });
  out.push({ id: 'gba-trophy', x: CX + 5.4, z: CZ + 17.3, yaw: Math.PI });
  out.push({ id: 'boxwood-ball', x: CX + 7, z: CZ + 16, scale: 1.2 });
  out.push({ id: 'hedge-shears', x: CX + 7.1, z: CZ + 16.2, lift: 1.2, yaw: 0.8 });
  out.push({ id: 'ladder', x: CX + 8.2, z: CZ + 16, yaw: Math.PI / 2 });

  // Vignette 2, the Pear Incident: a ladder against an espalier wall, a toppled basket, pears rolled down the slope into
  // the road verge.
  const WX = -1033, WZ = -462;
  for (let i = 0; i < 4; i++) out.push({ id: 'euro-espalier-pear', x: WX + i * 2.8, z: WZ, yaw: Math.PI, solid: true });
  out.push({ id: 'ladder', x: WX + 3.2, z: WZ - 0.45, yaw: Math.PI });
  out.push({ id: 'chore-basket', x: WX + 1.2, z: WZ - 2.2, yaw: 2.4 });
  for (let i = 0; i < 9; i++) {
    out.push({ id: 'fallen-pear', x: WX + 1.3 + Math.sin(i * 1.7) * (0.4 + i * 0.12), z: WZ - 2.8 - i * 2.4, yaw: i * 0.9, scale: 1.4 });
  }

  // Vignette 3, the Feud: two neighbouring gardens, a box hedge between them clipped to two different heights, a tape on top.
  // It runs radially between No. 3 and No. 4 (houses 2 and 3), a low run on one side and a tall run on the other.
  const feudA = (10 + 2 * 30 + JIT_A[2] + 10 + 3 * 30 + JIT_A[3]) / 2 * Math.PI / 180;
  const fyaw = feudA - Math.PI / 2, ux = Math.sin(feudA), uz = Math.cos(feudA), tx = Math.cos(feudA), tz = -Math.sin(feudA);
  for (let k = 0; k < 4; k++) {
    const r = 29 + k * 2.2;
    out.push({ id: 'euro-box-hedge', x: CX + ux * r - tx * 0.75, z: CZ + uz * r - tz * 0.75, yaw: fyaw, scale: 0.9, solid: true });
  }
  for (let k = 0; k < 3; k++) {
    const r = 28.5 + k * 3.5;
    out.push({ id: 'euro-box-hedge', x: CX + ux * r + tx * 0.85, z: CZ + uz * r + tz * 0.85, yaw: fyaw, scale: 1.5, solid: true });
  }
  out.push({ id: 'dayg-story-quarantine-tape', x: CX + ux * 31.2 - tx * 0.75, z: CZ + uz * 31.2 - tz * 0.75, lift: 0.74, yaw: fyaw, scale: 0.6 });
  out.push({ id: 'flower-bed', x: CX + ux * 33 - tx * 3.2, z: CZ + uz * 33 - tz * 3.2, yaw: fyaw, scale: 0.7 });
  out.push({ id: 'flower-bed', x: CX + ux * 33 + tx * 3.4, z: CZ + uz * 33 + tz * 3.4, yaw: fyaw, scale: 0.7 });
  return out;
}

/** World position and yaw for a text plate on a board: `lz` in front of the piece along its front. */
function plateOn(x: number, z: number, yaw: number, ly: number, lz: number): [number, number, number] {
  const [px, pz] = local(x, z, yaw, 0, lz);
  return [px, ly, pz];
}

function build(scene: THREE.Scene, boxes: Box[]): void {
  const plan = planEspalierEnd();
  const placed = placePieces(scene, boxes, plan, 'espalier-end');
  // A washing line (its two posts) and a rose arch (its two posts; the gap is walked through) are solid where they stand,
  // even when a neighbour's collider half covers them (the automatic pass leaves those out).
  for (const p of placed) {
    if (p.id !== 'euro-washing-line' && p.id !== 'euro-rose-arch') continue;
    boxes.push(...propColliders({ id: p.id, x: p.x, y: heightAt(p.x, p.z), z: p.z, yaw: p.yaw ?? 0, scale: p.scale ?? 1 }));
  }

  // The green: a disc laid over the ground, lifted and on a draw layer so it never flickers.
  const geo = new THREE.CircleGeometry(GREEN_R, 28);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, heightAt(CX + pos.getX(i), CZ + pos.getZ(i)) + 0.05);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0x7fa65a, roughness: 1 });
  flatLayer(mat, LAYER.area);
  const green = new THREE.Mesh(geo, mat);
  green.position.set(CX, 0, CZ);
  green.name = 'espalier-green';
  scene.add(green);

  const hasSign = (p: Piece) => placed.includes(p);
  // Name signs, one each side of where the road enters, facing the traffic.
  for (const p of plan) {
    if (p.id !== 'hamlet-sign' || !hasSign(p)) continue;
    const yaw = p.yaw ?? 0, y = heightAt(p.x, p.z);
    const [x, , z] = plateOn(p.x, p.z, yaw, 0, 0.09);
    const t = textPlate('ESPALIER END\nTwinned with nowhere, by request', x, y + 1.45, z, yaw, { w: 1.7, h: 0.6, bg: 0xf4efe0, fg: 0x2f4a2a });
    scene.add(t);
  }
  const shelter = plan.find((p) => p.id === 'bus-shelter');
  if (shelter && hasSign(shelter)) {
    const yaw = (shelter.yaw ?? 0) + Math.PI, y = heightAt(shelter.x, shelter.z);
    const [x, , z] = plateOn(shelter.x, shelter.z, shelter.yaw ?? 0, 0, -0.95);
    scene.add(textPlate('TIMETABLE\nBuses: in principle.\nNext bus: see previous bus.', x, y + 1.5, z, yaw, { w: 1.1, h: 0.7, bg: 0xfff4c2, fg: 0x2b2116 }));
  }
  const stand = plan.find((p) => p.id === 'pear-stand');
  if (stand && hasSign(stand)) {
    const yaw = stand.yaw ?? 0, y = heightAt(stand.x, stand.z);
    const [x, , z] = plateOn(stand.x, stand.z, yaw, 0, 0.47);
    scene.add(textPlate('PEARS · PAY THE PEAR', x, y + 0.62, z, yaw, { w: 1.7, h: 0.34, bg: 0xf4efe0, fg: 0x3a4a1a }));
  }
  const board = plan.find((p) => p.id === 'rules-board');
  if (board && hasSign(board)) {
    const yaw = board.yaw ?? 0, y = heightAt(board.x, board.z);
    const [x, , z] = plateOn(board.x, board.z, yaw, 0, 0.09);
    scene.add(textPlate(
      'NOTICES\nTOPIARY CONTEST\nLOST: ONE PEAR\nHEDGE MEDIATION TUESDAY',
      x, y + 1.45, z, yaw, { w: 1.3, h: 0.82, bg: 0xe8dcc0, fg: 0x2b2116 },
    ));
    // The full notices, one per press, from the board's facing side.
    const sx = board.x + Math.sin(yaw) * 1.3, sz = board.z + Math.cos(yaw) * 1.3;
    addNoticeSpot({ x: sx, z: sz, y: heightAt(sx, sz) }, [
      'TOPIARY CONTEST: entries must not resemble the judges.',
      'LOST: one pear. Answers to nothing.',
      'The hedge between No. 3 and No. 4 is 1.2 m. It is ALSO 1.4 m. Mediation is ongoing.',
    ]);
  }
}

/** Builds Espalier End. Pushes its colliders into `boxes`. Runs once from living/build.ts during the world build (also in tests: no DOM). */
export function buildEspalierEnd(scene: THREE.Scene, boxes: Box[]): void {
  build(scene, boxes);
}

/** The people of Espalier End (ambient gnomes with a speech bubble). living/runtime.ts shows them. */
export function espalierPeople(): AmbientGnomeDef[] {
  return [
    {
      id: 'espalier-judge', name: 'Judge Quince', x: CX - 3.5, z: CZ + 19.5, yaw: Math.PI, idle: 'think',
      look: { hat: 0x3f5a3a, shirt: 0xf2e6c8, pants: 0x4b4b3c, skin: 0xe8b99a, boots: 0x3a2a1a, beard: 0xe8e8e0, glasses: true },
      bubble: 'Points off for symmetry. Symmetry is for the HOA.',
    },
    {
      id: 'espalier-picker', name: 'Pip Pearsley', x: -1031.8, z: -464.3, yaw: 0.6, idle: 'scratch-head',
      look: { hat: 0xc9a227, shirt: 0x8a9a5b, pants: 0x5b4a32, skin: 0xd9a37e, boots: 0x4a3222, beard: null, glasses: false },
      bubble: 'Nine pears, one basket, and a hill with opinions.',
    },
  ];
}
