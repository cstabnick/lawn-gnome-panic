// Solid props (CX1, user item L126: "I don't want to walk through objects").
//
// A placed prefab's collider comes from its own geometry: the part of it a walking gnome's body would touch, i.e. every
// triangle between BAND.low and BAND.high above its base, projected onto the ground, rasterised on a small grid, with
// enclosed holes filled (a hut's inside) and open gaps kept (an arch, a gateway, the space between a bench's legs only
// when nothing above them is in the band). The grid is merged into a few rectangles, each with its own top height (a
// plinth's low step and the statue on it). Axis-aligned placements get boxes; turned ones get rows of round colliders.
//
// World build: world.ts calls beginPropSolids() before building and endPropSolids(boxes) after. In between, every
// placement that goes through cull.ts buildStaticCells (and anything a builder hands to notePropSolids) is noted, and
// endPropSolids adds a collider for each solid-looking placement that no builder already covered. Mowable plants
// (flora), see-through and walk-through prefabs (WALK_THROUGH) are skipped. Builders that place props by hand can call
// propColliders() themselves.
import * as THREE from 'three';
import { buildPrefab, getPrefab, type StaticPrefabPlacement } from '@lawn/prefabs';
import type { Box } from '../types';
import { mowableAt } from '../flora/kinds';
import { seedOf } from '../flora/harvest';
import { KEEP_CLEAR, type KeepClear } from './solidClear';

/** Heights (m above the placement's base) of the body band: what a walking gnome (1 m tall) bumps into. */
export const BAND = { low: 0.15, high: 1.0 } as const;

/** Tuning shared with the coverage audit (testing/collisionAudit.ts). */
export const SOLID = {
  /** A footprint rectangle lower than this (m above base) is a step, not a wall: no collider. */
  minTop: 0.5,
  /** A footprint whose longer side is shorter than this (m) is a wire or a stalk: no collider. */
  minSide: 0.12,
  /** Raster cell size bounds (m) and the most cells along one side. */
  cellMin: 0.1, cellMax: 0.5, cellsMax: 120,
  /** Turned placements: largest round collider radius (m) used to fill a rectangle. */
  maxRound: 1.2,
  /** Most collider rectangles one prop gets (a raster footprint is merged down to this). */
  maxRects: 6,
  /** A placement counts as already covered when this fraction of its footprint samples hit an existing collider. */
  coveredAt: 0.5,
  /** A collider this close (m) to a sample point still stops the gnome's body passing through it. */
  reach: 0.25,
} as const;

/**
 * Prefabs that look solid but are walked or driven through on purpose (no collider from endPropSolids). Each line says
 * why. Plants that flora mows (flora/kinds.ts PLANT_KINDS) are skipped without being listed here.
 */
export const WALK_THROUGH: ReadonlyMap<string, string> = new Map<string, string>([
  // Tall grass and reeds: waded through (FX15 waist-high grass, FX11/FX13 reed beds; flora/types.ts: grass is never a
  // collider).
  ['reed-clump', 'reeds are waded through (FX11/FX13)'],
  ['bulrush-clump', 'reeds are waded through (FX11/FX13)'],
  ['marram-grass', 'dune grass is waded through (FX11)'],
  ['grass-tuft', 'tall grass is waded through (FX15)'],
  ['seed-head-grass', 'tall grass is waded through (FX15)'],
  ['giant-grass-blade', 'the Unmown\'s giant blades are pushed aside (FX15)'],
  ['ornamental-grass', 'tall grass is waded through (FX15)'],
  // Weeds, thistles and ferns: soft plants, brushed aside like flora's beds and ferns (L113).
  ['croft-weed-clump', 'weeds are brushed aside (L113)'],
  ['croft-thistle', 'thistles are brushed aside (L113)'],
  ['giant-fern', 'ferns are brushed aside (L113, flora/types.ts)'],
]);

// KEEP_CLEAR (spots no automatic collider may touch: stage marks, cutscene walks, quest spots) lives in solidClear.ts.
export { KEEP_CLEAR, type KeepClear } from './solidClear';

/** The first KEEP_CLEAR spot a box overlaps (round boxes as their square), or null. */
export function keepClearHit(b: Box): KeepClear | null {
  for (const k of KEEP_CLEAR) {
    const dx = Math.max(b.minX - k.x, 0, k.x - b.maxX), dz = Math.max(b.minZ - k.z, 0, k.z - b.maxZ);
    if (dx * dx + dz * dz < k.r * k.r) return k;
  }
  return null;
}

// ---- Footprints -----------------------------------------------------------------------------------------------------

/** One footprint rectangle in the placement's own frame (metres, already scaled), `top` metres above its base. */
export interface FootRect {
  u0: number; u1: number; v0: number; v1: number; top: number;
  /** A disc rather than a rectangle (a trunk, a post, a pot): one round collider inscribed in it. */
  round?: boolean;
}

/** A placement's footprint at one scale: its rectangles (may be empty) and the prefab's full height. */
export interface Footprint { rects: FootRect[]; height: number }

/**
 * Footprint of a triangle soup (x, y, z per vertex, 3 vertices per triangle) in its own frame, for a body standing on
 * `base`. Returns the merged rectangles of the band projection with enclosed holes filled.
 */
export function footprintOfTriangles(tris: ArrayLike<number>, base: number): FootRect[] {
  const lo = base + BAND.low, hi = base + BAND.high;
  // Extent of the band part.
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  const n = Math.floor(tris.length / 9);
  const keep: number[] = [];
  for (let t = 0; t < n; t++) {
    const o = t * 9;
    const y0 = Math.min(tris[o + 1], tris[o + 4], tris[o + 7]), y1 = Math.max(tris[o + 1], tris[o + 4], tris[o + 7]);
    if (y1 < lo || y0 > hi) continue;
    keep.push(t);
    for (let k = 0; k < 3; k++) {
      const x = tris[o + k * 3], z = tris[o + k * 3 + 2];
      if (x < minU) minU = x; if (x > maxU) maxU = x;
      if (z < minV) minV = z; if (z > maxV) maxV = z;
    }
  }
  if (!keep.length) return [];
  const span = Math.max(maxU - minU, maxV - minV);
  const cell = Math.min(SOLID.cellMax, Math.max(SOLID.cellMin, span / SOLID.cellsMax));
  // One cell of margin all round, so the outside flood fill can go round everything.
  const ou = minU - cell, ov = minV - cell;
  const W = Math.ceil((maxU - minU) / cell) + 3, H = Math.ceil((maxV - minV) / cell) + 3;
  const top = new Float32Array(W * H).fill(-Infinity);
  const mark = (u: number, v: number, y: number): void => {
    const i = Math.floor((u - ou) / cell), j = Math.floor((v - ov) / cell);
    if (i < 0 || j < 0 || i >= W || j >= H) return;
    const k = j * W + i;
    if (y > top[k]) top[k] = y;
  };
  const poly: number[] = [], tmp: number[] = [];
  for (const t of keep) {
    const o = t * 9;
    const ymax = Math.max(tris[o + 1], tris[o + 4], tris[o + 7]);
    // Clip the triangle to lo <= y <= hi (Sutherland-Hodgman, two planes), x/y/z triples.
    poly.length = 0;
    for (let k = 0; k < 9; k++) poly.push(tris[o + k]);
    clipY(poly, tmp, lo, 1); clipY(tmp, poly, hi, -1);
    const m = poly.length / 3;
    if (m === 0) continue;
    // Edges, sampled at half a cell.
    for (let a = 0; a < m; a++) {
      const b = (a + 1) % m;
      const ax = poly[a * 3], az = poly[a * 3 + 2], bx = poly[b * 3], bz = poly[b * 3 + 2];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (cell * 0.5)));
      for (let s = 0; s <= steps; s++) mark(ax + ((bx - ax) * s) / steps, az + ((bz - az) * s) / steps, ymax);
    }
    // Inside (flat-ish faces in the band: a table top, a seat).
    if (m >= 3) {
      let pu0 = Infinity, pu1 = -Infinity, pv0 = Infinity, pv1 = -Infinity;
      for (let a = 0; a < m; a++) {
        pu0 = Math.min(pu0, poly[a * 3]); pu1 = Math.max(pu1, poly[a * 3]);
        pv0 = Math.min(pv0, poly[a * 3 + 2]); pv1 = Math.max(pv1, poly[a * 3 + 2]);
      }
      if (pu1 - pu0 > cell && pv1 - pv0 > cell) {
        for (let i = Math.floor((pu0 - ou) / cell); i <= Math.floor((pu1 - ou) / cell); i++) {
          for (let j = Math.floor((pv0 - ov) / cell); j <= Math.floor((pv1 - ov) / cell); j++) {
            const cu = ou + (i + 0.5) * cell, cv = ov + (j + 0.5) * cell;
            if (insidePoly(poly, m, cu, cv)) mark(cu, cv, ymax);
          }
        }
      }
    }
  }
  // Fill enclosed holes: flood the outside from the margin; anything unreached is solid, as tall as the tallest wall.
  const outside = new Uint8Array(W * H);
  const stack: number[] = [];
  for (let i = 0; i < W; i++) { stack.push(i, (H - 1) * W + i); }
  for (let j = 0; j < H; j++) { stack.push(j * W, j * W + W - 1); }
  while (stack.length) {
    const k = stack.pop()!;
    if (outside[k] || top[k] > -Infinity) continue;
    outside[k] = 1;
    const i = k % W, j = (k - i) / W;
    if (i > 0) stack.push(k - 1);
    if (i < W - 1) stack.push(k + 1);
    if (j > 0) stack.push(k - W);
    if (j < H - 1) stack.push(k + W);
  }
  let tallest = -Infinity;
  for (let k = 0; k < W * H; k++) if (top[k] > tallest) tallest = top[k];
  for (let k = 0; k < W * H; k++) if (!outside[k] && top[k] === -Infinity) top[k] = tallest;
  // Merge cells into rectangles of similar top (0.5 m buckets), greedily.
  const bucket = new Int32Array(W * H);
  for (let k = 0; k < W * H; k++) bucket[k] = top[k] === -Infinity ? -1 : Math.round((top[k] - base) / 0.5);
  const used = new Uint8Array(W * H);
  const rects: FootRect[] = [];
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const k0 = j * W + i;
      if (used[k0] || bucket[k0] < 0) continue;
      const b = bucket[k0];
      let i1 = i;
      while (i1 + 1 < W && !used[j * W + i1 + 1] && bucket[j * W + i1 + 1] === b) i1++;
      let j1 = j;
      for (;;) {
        if (j1 + 1 >= H) break;
        let ok = true;
        for (let x = i; x <= i1; x++) { const k = (j1 + 1) * W + x; if (used[k] || bucket[k] !== b) { ok = false; break; } }
        if (!ok) break;
        j1++;
      }
      let hiTop = -Infinity;
      for (let y = j; y <= j1; y++) for (let x = i; x <= i1; x++) { used[y * W + x] = 1; hiTop = Math.max(hiTop, top[y * W + x]); }
      rects.push({ u0: ou + i * cell, u1: ou + (i1 + 1) * cell, v0: ov + j * cell, v1: ov + (j1 + 1) * cell, top: hiTop - base });
    }
  }
  return simplifyRects(rects);
}

const areaOf = (r: FootRect): number => (r.u1 - r.u0) * (r.v1 - r.v0);
const unionOf = (a: FootRect, b: FootRect): FootRect => ({
  u0: Math.min(a.u0, b.u0), u1: Math.max(a.u1, b.u1), v0: Math.min(a.v0, b.v0), v1: Math.max(a.v1, b.v1), top: Math.max(a.top, b.top),
});

/**
 * Few colliders per prop: a raster footprint is many small rectangles. A compact shape (filling most of its bounds)
 * becomes one rectangle, or one disc when it is roundish and square; otherwise neighbouring rectangles are merged while
 * the merge wastes little room, and at most SOLID.maxRects are kept (merging the cheapest pair each time).
 */
export function simplifyRects(input: readonly FootRect[]): FootRect[] {
  if (input.length === 0) return [];
  const tall = input.filter((r) => r.top >= SOLID.minTop);
  const low = input.filter((r) => r.top < SOLID.minTop);
  if (tall.length === 0) return [];
  let all = tall.reduce(unionOf);
  const area = tall.reduce((a, r) => a + areaOf(r), 0);
  const fill = area / areaOf(all);
  const w = all.u1 - all.u0, d = all.v1 - all.v0;
  const square = Math.max(w, d) / Math.min(w, d) < 1.25;
  if (fill >= 0.9 || (fill >= 0.6 && !square)) return [all];
  if (fill >= 0.6 && square) { all = { ...all, round: true }; return [all]; }
  // Merge pairs while the union wastes at most 30% (or, past maxRects, the pair that wastes least).
  const list = tall.map((r) => ({ ...r, a: areaOf(r) }));
  for (;;) {
    let best = -1, bestJ = -1, bestWaste = Infinity;
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const u = unionOf(list[i], list[j]);
        const waste = areaOf(u) - list[i].a - list[j].a;
        if (waste < bestWaste) { bestWaste = waste; best = i; bestJ = j; }
      }
    }
    if (best < 0) break;
    const u = unionOf(list[best], list[bestJ]);
    const ok = bestWaste <= 0.3 * areaOf(u) || list.length > SOLID.maxRects;
    if (!ok) break;
    list[best] = { ...u, a: list[best].a + list[bestJ].a };
    list.splice(bestJ, 1);
  }
  void low;
  return list.map(({ a: _a, ...r }) => r);
}

/** Clip polygon `src` (x, y, z triples) to y >= c (dir 1) or y <= c (dir -1) into `dst`. */
function clipY(src: number[], dst: number[], c: number, dir: 1 | -1): void {
  dst.length = 0;
  const m = src.length / 3;
  for (let a = 0; a < m; a++) {
    const b = (a + 1) % m;
    const ya = src[a * 3 + 1], yb = src[b * 3 + 1];
    const ina = (ya - c) * dir >= 0, inb = (yb - c) * dir >= 0;
    if (ina) dst.push(src[a * 3], ya, src[a * 3 + 2]);
    if (ina !== inb) {
      const t = (c - ya) / (yb - ya);
      dst.push(src[a * 3] + (src[b * 3] - src[a * 3]) * t, c, src[a * 3 + 2] + (src[b * 3 + 2] - src[a * 3 + 2]) * t);
    }
  }
}

function insidePoly(p: number[], m: number, x: number, z: number): boolean {
  let inside = false;
  for (let a = 0, b = m - 1; a < m; b = a++) {
    const ax = p[a * 3], az = p[a * 3 + 2], bx = p[b * 3], bz = p[b * 3 + 2];
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

/** A prefab's triangles at scale 1 (prefab-local, origin on the ground). */
function prefabTriangles(id: string): { tris: Float32Array; height: number } | null {
  const def = getPrefab(id);
  if (!def || def.mount === 'wall') return null;
  const root = buildPrefab(def, { lights: false, shadows: false });
  root.updateMatrixWorld(true);
  const out: number[] = [];
  let height = 0;
  const v = new THREE.Vector3();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.visible) return;
    const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material;
    if (mat && mat.transparent && (mat as THREE.MeshBasicMaterial).opacity < 0.6) return; // glass panes, glows
    const pos = mesh.geometry.getAttribute('position');
    if (!pos) return;
    const idx = mesh.geometry.getIndex();
    const count = idx ? idx.count : pos.count;
    for (let i = 0; i < count; i++) {
      v.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(mesh.matrixWorld);
      out.push(v.x, v.y, v.z);
      if (v.y > height) height = v.y;
    }
  });
  return out.length ? { tris: new Float32Array(out), height } : null;
}

const footprints = new Map<string, Footprint | null>();
const SCALE_STEP = 0.1;

/**
 * A prefab's footprint at a scale (cached per id and 0.1 scale step). Rectangles in metres in the placement's own frame
 * (x, z before its yaw), tops in metres above its origin. Null for an unknown or wall-mounted prefab.
 */
export function prefabFootprint(id: string, scale = 1): Footprint | null {
  const sq = Math.max(SCALE_STEP, Math.round(scale / SCALE_STEP) * SCALE_STEP);
  const key = `${id}@${sq.toFixed(1)}`;
  if (footprints.has(key)) return footprints.get(key)!;
  const t = prefabTriangles(id);
  let fp: Footprint | null = null;
  if (t) {
    const s = new Float32Array(t.tris.length);
    for (let i = 0; i < s.length; i++) s[i] = t.tris[i] * sq;
    fp = { rects: footprintOfTriangles(s, 0), height: t.height * sq };
  }
  footprints.set(key, fp);
  return fp;
}

/** The rectangles of a footprint that stop a walker (tall enough, not a wire). */
export function solidRects(fp: Footprint): FootRect[] {
  const r = fp.rects.filter((q) => q.top >= SOLID.minTop);
  if (!r.length) return r;
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const q of r) { u0 = Math.min(u0, q.u0); u1 = Math.max(u1, q.u1); v0 = Math.min(v0, q.v0); v1 = Math.max(v1, q.v1); }
  return Math.max(u1 - u0, v1 - v0) < SOLID.minSide ? [] : r;
}

/** True when a placement of `id` at `scale` should stop a walker (not mowable, not WALK_THROUGH, a solid footprint). */
export function looksSolid(id: string, scale = 1): boolean {
  if (WALK_THROUGH.has(id)) return false;
  const fp = prefabFootprint(id, scale);
  if (!fp) return false;
  if (mowableAt(id, fp.height)) return false;
  return solidRects(fp).length > 0;
}

// ---- Colliders ------------------------------------------------------------------------------------------------------

/** Frame -> world for a placement at (x, z) turned by yaw (forward = (sin yaw, cos yaw)). */
function toWorld(x: number, z: number, yaw: number, u: number, v: number): [number, number] {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [x + u * c + v * s, z - u * s + v * c];
}

/**
 * Colliders for footprint rectangles placed at (x, y, z) turned by yaw. A quarter-turned placement gets boxes; any other
 * angle gets each rectangle filled with round colliders (boxes are axis-aligned).
 */
export function rectColliders(rects: readonly FootRect[], x: number, y: number, z: number, yaw: number): Box[] {
  const out: Box[] = [];
  const q = yaw / (Math.PI / 2);
  const aligned = Math.abs(q - Math.round(q)) < 0.035; // within 3 degrees of a quarter turn
  for (const r of rects) {
    const h = y + r.top;
    if (r.round) {
      const [cx, cz] = toWorld(x, z, yaw, (r.u0 + r.u1) / 2, (r.v0 + r.v1) / 2);
      const rad = Math.min(r.u1 - r.u0, r.v1 - r.v0) / 2;
      out.push({ minX: cx - rad, maxX: cx + rad, minZ: cz - rad, maxZ: cz + rad, h, shape: 'round' });
      continue;
    }
    if (aligned) {
      const a = toWorld(x, z, yaw, r.u0, r.v0), b = toWorld(x, z, yaw, r.u1, r.v1);
      out.push({ minX: Math.min(a[0], b[0]), maxX: Math.max(a[0], b[0]), minZ: Math.min(a[1], b[1]), maxZ: Math.max(a[1], b[1]), h });
      continue;
    }
    const w = r.u1 - r.u0, d = r.v1 - r.v0;
    const rad = Math.max(0.06, Math.min(SOLID.maxRound, Math.min(w, d) / 2));
    const step = rad * 1.4;
    const nu = Math.max(1, Math.ceil((w - 2 * rad) / step) + 1), nv = Math.max(1, Math.ceil((d - 2 * rad) / step) + 1);
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const u = nu === 1 ? (r.u0 + r.u1) / 2 : r.u0 + rad + ((w - 2 * rad) * i) / (nu - 1);
        const v = nv === 1 ? (r.v0 + r.v1) / 2 : r.v0 + rad + ((d - 2 * rad) * j) / (nv - 1);
        const [cx, cz] = toWorld(x, z, yaw, u, v);
        out.push({ minX: cx - rad, maxX: cx + rad, minZ: cz - rad, maxZ: cz + rad, h, shape: 'round' });
      }
    }
  }
  return out;
}

/** A placement's heading, and whether it leans more than 20 degrees (from `rot` when set, else upright at `yaw`). */
export function orientOf(p: StaticPrefabPlacement): { yaw: number; tipped: boolean } {
  if (!p.rot) return { yaw: p.yaw ?? 0, tipped: false };
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rot[0], p.rot[1], p.rot[2], 'XYZ'));
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
  return { yaw: new THREE.Euler().setFromQuaternion(q, 'YXZ').y, tipped: up.y < Math.cos(0.35) };
}

/** The colliders a static placement should have (empty when it is not solid-looking). */
export function propColliders(p: StaticPrefabPlacement): Box[] {
  const s = p.scale ?? 1;
  if (!looksSolid(p.id, s)) return [];
  const o = orientOf(p);
  if (o.tipped) return []; // tipped over: lying, not standing
  const fp = prefabFootprint(p.id, s)!;
  const yaw = o.yaw;
  // A rectangle that fills the whole body band is as tall as the prop (a monument, a crate stack): no gnome stands on a
  // 1 m "top" halfway up a statue.
  const rects = solidRects(fp).map((r) => (r.top >= BAND.high - 1e-6 ? { ...r, top: Math.max(r.top, fp.height) } : r));
  return rectColliders(rects, p.x, p.y ?? 0, p.z, yaw);
}

/**
 * The static placement of a built prefab group (buildPrefab / instantiate: userData.prefab is its id), from its world
 * transform. Null when it is not a prefab root. Lets a builder that places prefab groups by hand note them too:
 * notePropSolids([placementOf(g)!]) or boxes.push(...propColliders(placementOf(g)!)).
 */
export function placementOf(obj: THREE.Object3D): StaticPrefabPlacement | null {
  const id = obj.userData.prefab as string | undefined;
  if (!id) return null;
  obj.updateWorldMatrix(true, false);
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  obj.matrixWorld.decompose(p, q, sc);
  // Tilted when its up axis leans (any yaw alone keeps it upright; an XYZ Euler of a half turn reads x = z = pi).
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
  const yaw = new THREE.Euler().setFromQuaternion(q, 'YXZ').y;
  if (up.y > 0.9995) return { id, x: p.x, y: p.y, z: p.z, yaw, scale: sc.y };
  const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
  return { id, x: p.x, y: p.y, z: p.z, rot: [e.x, e.y, e.z], scale: sc.y };
}

/** Sample points of footprint rectangles placed at (x, z, yaw): a 3 x 3 grid per rectangle (inset 15%). */
export function footprintSamples(rects: readonly FootRect[], x: number, z: number, yaw: number): [number, number][] {
  const out: [number, number][] = [];
  for (const r of rects) {
    for (const a of [0.15, 0.5, 0.85]) for (const b of [0.15, 0.5, 0.85]) {
      out.push(toWorld(x, z, yaw, r.u0 + (r.u1 - r.u0) * a, r.v0 + (r.v1 - r.v0) * b));
    }
  }
  return out;
}

// ---- Coverage index -------------------------------------------------------------------------------------------------

/** A spatial index over boxes for "is there already a collider here" queries (8 m cells). */
export class BoxIndex {
  private cells = new Map<number, Box[]>();
  private static C = 8;
  constructor(boxes: readonly Box[] = []) { for (const b of boxes) this.add(b); }
  add(b: Box): void {
    const C = BoxIndex.C, r = SOLID.reach;
    for (let i = Math.floor((b.minX - r) / C); i <= Math.floor((b.maxX + r) / C); i++) {
      for (let j = Math.floor((b.minZ - r) / C); j <= Math.floor((b.maxZ + r) / C); j++) {
        const k = i * 100003 + j;
        const l = this.cells.get(k);
        if (l) l.push(b); else this.cells.set(k, [b]);
      }
    }
  }
  /** True when a box taller than `minH` is within SOLID.reach of (x, z). */
  blocks(x: number, z: number, minH: number): boolean {
    const C = BoxIndex.C;
    const l = this.cells.get(Math.floor(x / C) * 100003 + Math.floor(z / C));
    if (!l) return false;
    for (const b of l) {
      if (b.h <= minH) continue;
      if (b.shape === 'round') {
        const r = Math.min(b.maxX - b.minX, b.maxZ - b.minZ) / 2;
        if (Math.hypot(x - (b.minX + b.maxX) / 2, z - (b.minZ + b.maxZ) / 2) - r <= SOLID.reach) return true;
      } else {
        const dx = Math.max(b.minX - x, 0, x - b.maxX), dz = Math.max(b.minZ - z, 0, z - b.maxZ);
        if (dx * dx + dz * dz <= SOLID.reach * SOLID.reach) return true;
      }
    }
    return false;
  }
  /** True when a point box (a plant centre added with min = max) lies inside box `b` (round boxes as circles), +5 cm. */
  anyInside(b: Box): boolean {
    const C = BoxIndex.C;
    for (let i = Math.floor((b.minX - 0.05) / C); i <= Math.floor((b.maxX + 0.05) / C); i++) {
      for (let j = Math.floor((b.minZ - 0.05) / C); j <= Math.floor((b.maxZ + 0.05) / C); j++) {
        for (const q of this.cells.get(i * 100003 + j) ?? []) {
          const x = q.minX, z = q.minZ;
          if (b.shape === 'round') {
            const r = Math.min(b.maxX - b.minX, b.maxZ - b.minZ) / 2 + 0.05;
            if (Math.hypot(x - (b.minX + b.maxX) / 2, z - (b.minZ + b.maxZ) / 2) <= r) return true;
          } else if (x >= b.minX - 0.05 && x <= b.maxX + 0.05 && z >= b.minZ - 0.05 && z <= b.maxZ + 0.05) return true;
        }
      }
    }
    return false;
  }
  /** Fraction of the points a box taller than `minH` blocks. */
  coverage(pts: readonly [number, number][], minH: number): number {
    if (!pts.length) return 1;
    let hit = 0;
    for (const [x, z] of pts) if (this.blocks(x, z, minH)) hit++;
    return hit / pts.length;
  }
}

// ---- The world-build pass -------------------------------------------------------------------------------------------

let noted: StaticPrefabPlacement[] | null = null;

/** Start noting placements (world.ts, before building). */
export function beginPropSolids(): void {
  noted = [];
}

/** Note placements that should be solid if they look it (cull.ts buildStaticCells calls this; builders may too). */
export function notePropSolids(placements: readonly StaticPrefabPlacement[]): void {
  if (noted) for (const p of placements) noted.push(p);
}

/**
 * Stop noting and add a collider for every noted solid-looking placement that the builders left uncovered. Returns how
 * many placements got one.
 */
export function endPropSolids(boxes: Box[]): number {
  const list = noted ?? [];
  noted = null;
  const idx = new BoxIndex(boxes);
  // Mowable plants (flora): no new collider may stand on one (flora/world.test.ts THE GUARD), e.g. a box ball in a trough.
  const plants = new BoxIndex();
  for (const p of list) {
    const seed = seedOf(p);
    if (seed) plants.add({ minX: seed.cx, maxX: seed.cx, minZ: seed.cz, maxZ: seed.cz, h: Infinity });
  }
  let added = 0;
  for (const p of list) {
    const bs = propColliders(p);
    if (!bs.length) continue;
    const fp = prefabFootprint(p.id, p.scale ?? 1)!;
    const yaw = orientOf(p).yaw;
    const pts = footprintSamples(solidRects(fp), p.x, p.z, yaw);
    if (idx.coverage(pts, (p.y ?? 0) + 0.35) >= SOLID.coveredAt) continue;
    let any = false;
    for (const b of bs) {
      if (plants.anyInside(b) || keepClearHit(b)) continue;
      boxes.push(b); idx.add(b); any = true;
    }
    if (any) added++;
  }
  return added;
}
