// The quad broken up (FX14, G5#7): planted diagonal avenues, two shade trees, the reading lawn, a croquet game, a hoop
// game and a bicycle on its side, at QUAD_SPOTS (types.ts). The students round them are life.ts's.
// Everything is a prefab stood through buildPieces (one batch); trees get small trunk colliders, the rest is not solid.
import type * as THREE from 'three';
import { getPrefab } from '@lawn/prefabs';
import { buildPieces, type HomePiece } from '../homes/pieces';
import { heightAt } from '../terrain/terrain';
import { varyHandTree } from '../trees/handPlaced';
import type { Box } from '../types';
import { DEAN_ROUTE, MOW_ROUTE, STUDENT_ROUTES } from './life';
import { CAMPUS, QUAD_SPOTS } from './types';

const Q = CAMPUS.quad;
const QC = CAMPUS.quadCentre;
/** grounds.ts's numbers: the ring path's centre line is 1.5 m inside the quad edge, the plaza is 7 m round the statue. */
const RING_IN = 1.5;
const PLAZA_R = 7;
const HALF_PI = Math.PI / 2;

type Pt = [number, number];
export interface QuadItem {
  piece: HomePiece;
  /** Rough footprint radius, metres (for the placement rules and the tests). */
  r: number;
  kind: 'tree' | 'prop';
  /** Trunk collider half-size, metres (trees only). */
  trunk?: number;
}

const RING = { minX: Q.minX + RING_IN, maxX: Q.maxX - RING_IN, minZ: Q.minZ + RING_IN, maxZ: Q.maxZ - RING_IN };

/** The gravel the quad's items keep off: the ring and the four diagonals (centre lines; the paths are 3 m wide). */
export const QUAD_PATHS: readonly { a: Pt; b: Pt }[] = (() => {
  const out: { a: Pt; b: Pt }[] = [
    { a: [Q.minX, RING.minZ], b: [Q.maxX, RING.minZ] },
    { a: [Q.minX, RING.maxZ], b: [Q.maxX, RING.maxZ] },
    { a: [RING.minX, RING.minZ], b: [RING.minX, RING.maxZ] },
    { a: [RING.maxX, RING.minZ], b: [RING.maxX, RING.maxZ] },
  ];
  for (const c of [[RING.minX, RING.minZ], [RING.maxX, RING.minZ], [RING.minX, RING.maxZ], [RING.maxX, RING.maxZ]] as Pt[]) {
    const l = Math.hypot(c[0] - QC.x, c[1] - QC.z);
    out.push({ a: [QC.x + ((c[0] - QC.x) / l) * (PLAZA_R - 0.5), QC.z + ((c[1] - QC.z) / l) * (PLAZA_R - 0.5)], b: c });
  }
  return out;
})();

/** Every walker's route in the quad as segments (students, groundsman, Dean, the paper-plane pair). */
export const QUAD_WALKS: readonly { a: Pt; b: Pt }[] = (() => {
  const out: { a: Pt; b: Pt }[] = [{ a: [1139, -152], b: [1151, -152] }];
  const lines = [...STUDENT_ROUTES.map((s) => s.route), MOW_ROUTE, DEAN_ROUTE];
  for (const r of lines) for (let k = 0; k + 1 < r.length; k++) out.push({ a: [r[k].x, r[k].z], b: [r[k + 1].x, r[k + 1].z] });
  return out;
})();

// local on purpose: takes Pt pairs, not six numbers
export function distToSegment(x: number, z: number, a: Pt, b: Pt): number {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const l2 = dx * dx + dz * dz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
  return Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz));
}

const GRAVEL_HALF = 1.5;
const HEDGE_ROWS = [Q.minZ + 3.8, Q.maxZ - 3.8];

/** Is a tree trunk of radius r at (x, z) clear of the gravel, the hedges, the walkers, the mow strip and the plaza? */
function treeClear(x: number, z: number, r: number): boolean {
  if (x < Q.minX + 2 || x > Q.maxX - 2 || z < Q.minZ + 2 || z > Q.maxZ - 2) return false;
  if (QUAD_PATHS.some((s) => distToSegment(x, z, s.a, s.b) < GRAVEL_HALF + r + 0.5)) return false;
  if (QUAD_WALKS.some((s) => distToSegment(x, z, s.a, s.b) < 1.5)) return false;
  if (x > Q.minX + 9 && x < Q.maxX - 9 && HEDGE_ROWS.some((hz) => Math.abs(z - hz) < 1.6 + r)) return false;
  const m = QUAD_SPOTS.mowStrip;
  if (x > m.minX - 3 && x < m.maxX + 3 && z > m.minZ - 3 && z < m.maxZ + 3) return false;
  return Math.hypot(x - QC.x, z - QC.z) >= PLAZA_R + 4;
}

/** The two crossing tree-lined walks: trees 5 m either side of each diagonal, one every 12 m. */
function avenueTrees(): QuadItem[] {
  const out: QuadItem[] = [];
  let n = 0;
  for (const c of [[RING.minX, RING.minZ], [RING.maxX, RING.minZ], [RING.minX, RING.maxZ], [RING.maxX, RING.maxZ]] as Pt[]) {
    const len = Math.hypot(c[0] - QC.x, c[1] - QC.z);
    const ux = (c[0] - QC.x) / len, uz = (c[1] - QC.z) / len;
    for (let t = len - 6; t >= PLAZA_R + 4; t -= 12) {
      for (const side of [-1, 1]) {
        const x = QC.x + ux * t - uz * 5 * side, z = QC.z + uz * t + ux * 5 * side;
        n++;
        if (!treeClear(x, z, 0.3)) continue;
        out.push({
          piece: varyHandTree('campus', { prefab: 'euro-plane-tree', x, z, yaw: (n * 2.399) % 6.283, scale: 0.8 + ((n * 7) % 5) * 0.03, solid: false }),
          r: 0.3, kind: 'tree', trunk: 0.3,
        });
      }
    }
  }
  return out;
}

const prop = (piece: HomePiece, r: number): QuadItem => ({ piece, r, kind: 'prop' });

/** Every item the quad gets (pure: no scene, no terrain). */
export function quadItems(): QuadItem[] {
  const items = avenueTrees();
  const S = QUAD_SPOTS;
  const RUG_Y = 0.07; // on top of a rug (field top 0.04 + the rug's own lift 0.03)

  // Two big shade trees, a rug under the west one (clear of the Dean's walk at z -202), a bench under the east one.
  for (const [x, z, yaw] of [[S.shadeWest.x, S.shadeWest.z - 2.2, 1.3], [S.shadeEast.x, S.shadeEast.z, 4.1]] as [number, number, number][]) {
    items.push({ piece: varyHandTree('campus', { prefab: 'giant-oak', x, z, yaw, scale: 3.2, solid: false }), r: 1, kind: 'tree', trunk: 1 });
  }
  items.push(prop({ prefab: 'rug', x: S.shadeWest.x, z: S.shadeWest.z + 2.8, yaw: 0.15, tint: 0x3d7a5a, y: 0.03, solid: false }, 1.3));
  items.push(prop({ prefab: 'book-pile', x: S.shadeWest.x - 1.1, z: S.shadeWest.z + 3.0, yaw: 0.8, y: RUG_Y, solid: false }, 0.4));
  items.push(prop({ prefab: 'park-bench', x: S.shadeEast.x - 5.2, z: S.shadeEast.z - 1.2, yaw: HALF_PI, solid: false }, 1));
  items.push(prop({ prefab: 'red-book', x: S.shadeEast.x - 3.2, z: S.shadeEast.z - 4.4, yaw: 1.1, solid: false }, 0.3));

  // The reading lawn: three rugs at three angles, books, a mug and satchels.
  const R = S.reading;
  for (const [dx, dz, yaw, tint] of [[-1.8, -0.6, 0.25, 0x3a6ea5], [3.4, 2.2, -0.55, 0x9c3a3a], [-0.4, -4.2, 1.2, 0xd4af37]] as [number, number, number, number][]) {
    items.push(prop({ prefab: 'rug', x: R.x + dx, z: R.z + dz, yaw, tint, y: 0.03, solid: false }, 1.3));
  }
  for (const [dx, dz, yaw, id] of [
    [-4.2, -3.3, 0.4, 'book-pile'], [5.5, -1.4, 2.0, 'book-pile'], [1.2, -6.2, 5.0, 'book-pile'],
    [0.1, 1.0, 0.7, 'red-book'], [1.6, -1.4, 2.4, 'red-book'], [-2.9, 1.5, 4.0, 'red-book'],
  ] as [number, number, number, string][]) {
    const onRug = id === 'red-book';
    items.push(prop({ prefab: id, x: R.x + dx, z: R.z + dz, yaw, y: onRug ? RUG_Y : undefined, solid: false }, 0.4));
  }
  items.push(prop({ prefab: 'cocoa-mug', x: R.x - 0.1, z: R.z - 2.4, yaw: 0.5, scale: 1.5, y: RUG_Y, solid: false }, 0.2));
  items.push(prop({ prefab: 'rough-satchel', x: R.x - 5.2, z: R.z - 0.4, yaw: 1.0, scale: 1.5, solid: false }, 0.4));
  items.push(prop({ prefab: 'quiz-satchel', x: R.x + 5.9, z: R.z + 1.6, yaw: -0.7, scale: 1.5, solid: false }, 0.4));

  // Croquet: a 12 x 8 m court, six hoops and a centre peg, two mallets, four balls (one stranded far off).
  const C = S.croquet;
  const at = (dx: number, dz: number): { x: number; z: number } => ({ x: C.x + dx, z: C.z + dz });
  for (const [dx, dz, yaw] of [
    [-3.5, -2.3, 0], [3.5, -2.3, 0], [-3.5, 2.3, 0], [3.5, 2.3, 0], [0, -1.7, HALF_PI], [0, 1.7, HALF_PI],
  ] as [number, number, number][]) {
    items.push(prop({ prefab: 'croquet-hoop', ...at(dx, dz), yaw, scale: 1.6, solid: false }, 0.5));
  }
  items.push(prop({ prefab: 'croquet-peg', ...at(0, 0), yaw: 0, scale: 1.6, solid: false }, 0.3));
  items.push(prop({ prefab: 'croquet-mallet', ...at(-1.6, 1.3), yaw: 0.4, scale: 1.4, solid: false }, 0.7));
  items.push(prop({ prefab: 'croquet-mallet', ...at(2.2, -1.0), yaw: 2.7, scale: 1.4, solid: false }, 0.7));
  for (const [dx, dz, tint] of [[-2.2, -0.7, 0xc0392b], [1.0, 0.8, 0x1a1a1a], [3.2, -0.4, 0xe5c317], [8.5, 7.5, 0x2a5fc0]] as [number, number, number][]) {
    items.push(prop({ prefab: 'croquet-ball', ...at(dx, dz), yaw: 0, scale: 1.6, tint, solid: false }, 0.2));
  }

  // The hoop game: one standing between the two players, one rolled off six metres away.
  const H = S.hoops;
  items.push(prop({ prefab: 'rolling-hoop', x: H.x + 0.6, z: H.z - 0.6, yaw: 0.4, solid: false }, 0.7));
  items.push(prop({ prefab: 'rolling-hoop', x: H.x + 4.4, z: H.z - 4.4, yaw: -1.2, solid: false }, 0.7));

  // A bicycle on its side.
  items.push(prop({ prefab: 'fallen-bicycle', x: S.bicycle.x, z: S.bicycle.z, yaw: S.bicycle.yaw, solid: false }, 1));
  return items;
}

/** Static quad dressing (push colliders into boxes). */
export function buildCampusQuad(scene: THREE.Scene, boxes: Box[]): void {
  const items = quadItems().filter((i) => getPrefab(i.piece.prefab));
  boxes.push(...buildPieces(scene, items.map((i) => i.piece), 'campus-quad'));
  for (const i of items) {
    if (i.trunk === undefined) continue;
    const { x, z } = i.piece;
    boxes.push({ minX: x - i.trunk, maxX: x + i.trunk, minZ: z - i.trunk, maxZ: z + i.trunk, h: heightAt(x, z) + 3 });
  }
}
