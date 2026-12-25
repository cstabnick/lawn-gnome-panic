// Test-only: the collision coverage audit (CX1, user item L126: "I don't want to walk through objects").
//
// collectSolids() lists every placed thing in the built world that looks solid: every prefab placement (static batches,
// single prefab groups, instanced prefabs) and every hand-built mesh (merged meshes are split into their connected
// islands). Its footprint is what a walking gnome's body would touch (solidProps.ts footprintOfTriangles: the geometry
// between 0.15 and 1 m above its base, projected, holes filled, gaps kept). coverageOf() samples that footprint and asks
// whether a collider in world.boxes stops a walker there. collisionCoverage.test.ts runs it over the whole world and
// fails on anything uncovered that is not allowed through (solidProps.ts WALK_THROUGH, testing/collisionAllow.ts).
import * as THREE from 'three';
import type { StaticPrefabPlacement } from '@lawn/prefabs';
import { groundAt, waterAt } from '../terrain/terrain';
import { regionAt } from '../worldBuild/levels';
import { INTERIOR_MIN_X } from '../worldBuild/sites';
import { mowableAt } from '../flora/kinds';
import { seedOf } from '../flora/harvest';
import {
  BoxIndex, footprintOfTriangles, footprintSamples, prefabFootprint, solidRects, SOLID, WALK_THROUGH, type FootRect,
} from '../worldBuild/solidProps';

/** Thresholds (metres; a gnome is 1 tall, its body radius 0.4). */
export const AUDIT = {
  /** Base starting this far above the floor: overhead (a canopy, a sign arm, a hanging rope); walk under it. */
  overhead: 1.0,
  /** A box blocks a walker when its top is this far above the floor (player.ts: feet + 0.35). */
  stepOver: 0.35,
  /** Footprints wider than this (m) in both directions are ground-like (plazas, decks, terrain): skipped. */
  maxBase: 80,
  /** Merged meshes with more vertices than this are terrain-like: skipped. */
  maxVerts: 400_000,
} as const;

/** Where a solid came from. */
export type SolidKind = 'prefab' | 'mesh';

/** One solid-looking placed thing. */
export interface Solid {
  kind: SolidKind;
  /** Prefab id, or the mesh's own name (may be ''). */
  id: string;
  /** The static batch / top-level scene group it belongs to (its name), for finding the source file. */
  owner: string;
  /** Name path from the scene root ('/'-joined; '#k' = island k of a merged mesh); prefabs in a batch: the batch name. */
  path: string;
  /** Centre and size of the solid part of its footprint (world, axis-aligned). */
  cx: number; cz: number; w: number; d: number;
  /** World y of its base and top. */
  y0: number; y1: number;
  /** Walk floor next to it (terrain, decks; not boxes). */
  floor: number;
  /** Sample points over its solid footprint (world x, z). */
  samples: [number, number][];
  region: string;
  /** A mowable plant stands inside its footprint (a box ball in a trough): no collider may cover it (flora THE GUARD). */
  holdsPlant?: boolean;
}

export interface Skipped { reason: string; owner: string; id: string; x: number; z: number }

function attached(o: THREE.Object3D, scene: THREE.Object3D): boolean {
  for (let a: THREE.Object3D | null = o; a; a = a.parent) {
    if (!a.visible) return false;
    if (a === scene) return true;
  }
  return false;
}

function topName(o: THREE.Object3D, scene: THREE.Object3D): string {
  let a = o;
  while (a.parent && a.parent !== scene) a = a.parent;
  return a.name || a.type;
}

function namePath(o: THREE.Object3D, scene: THREE.Object3D): string {
  const out: string[] = [];
  for (let a: THREE.Object3D | null = o; a && a !== scene; a = a.parent) out.push(a.name || '');
  return out.reverse().join('/');
}

/** The walk floor at (x, z) for a thing whose bottom is at y0: the land or a deck, never a box. */
function floorAt(x: number, z: number, y0: number): number {
  if (interiorMode) return 0; // an interior built in its own local frame: the floor is y = 0
  if (x >= INTERIOR_MIN_X) return y0;
  return groundAt(x, z, y0 + 0.3);
}

/** World extent of samples. */
function extent(pts: readonly [number, number][]): { cx: number; cz: number; w: number; d: number } {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const [x, z] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  return { cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: (x1 - x0) / 0.7, d: (z1 - z0) / 0.7 };
}

/** Shared filters (overhead, water, size); fills floor and region. Returns null (and notes why) when it is not a solid. */
function finish(s: Solid, skipped: Skipped[]): Solid | null {
  const skip = (reason: string): null => { skipped.push({ reason, owner: s.owner, id: s.id, x: s.cx, z: s.cz }); return null; };
  s.floor = floorAt(s.cx, s.cz, s.y0);
  s.region = interiorMode ? interiorMode : s.cx >= INTERIOR_MIN_X ? 'interiors' : regionAt(s.cx, s.cz);
  if (s.y0 > s.floor + AUDIT.overhead) return skip('overhead');
  if (s.y1 < s.floor + 0.5) return skip('sunken');
  if (Math.min(s.w, s.d) > AUDIT.maxBase) return skip('ground-like');
  const w = !interiorMode && s.cx < INTERIOR_MIN_X ? waterAt(s.cx, s.cz) : null;
  if (w && w.surface > s.floor + 0.6) return skip('in-water');
  return s;
}

/** Split a merged geometry into connected islands (shared vertex indices, or the same position). Island id per vertex. */
function islands(geo: THREE.BufferGeometry): { id: Int32Array; count: number } {
  const pos = geo.getAttribute('position');
  const n = pos.count;
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i++) parent[i] = i;
  const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  const union = (a: number, b: number): void => { const ra = find(a), rb = find(b); if (ra !== rb) parent[ra] = rb; };
  const index = geo.getIndex();
  const tris = index ? index.count : n;
  for (let t = 0; t + 2 < tris; t += 3) {
    const a = index ? index.getX(t) : t, b = index ? index.getX(t + 1) : t + 1, c = index ? index.getX(t + 2) : t + 2;
    union(a, b); union(b, c);
  }
  const weld = new Map<string, number>();
  for (let i = 0; i < n; i++) {
    const k = `${Math.round(pos.getX(i) * 200)},${Math.round(pos.getY(i) * 200)},${Math.round(pos.getZ(i) * 200)}`;
    const j = weld.get(k);
    if (j === undefined) weld.set(k, i); else union(i, j);
  }
  const id = new Int32Array(n);
  const ids = new Map<number, number>();
  for (let i = 0; i < n; i++) {
    const r = find(i);
    let k = ids.get(r);
    if (k === undefined) { k = ids.size; ids.set(r, k); }
    id[i] = k;
  }
  return { id, count: ids.size };
}

/**
 * A sheet draped over the ground (a road or path ribbon, a decal strip, an ice disc): nearly all of its area faces up
 * and it is thin everywhere, so its height range is only the slope it lies on. Walked on, never a wall.
 */
function drapedSheet(tris: Float32Array, n: number): boolean {
  let up = 0, all = 0;
  for (let t = 0; t < n; t++) {
    const o = t * 9;
    const ax = tris[o + 3] - tris[o], ay = tris[o + 4] - tris[o + 1], az = tris[o + 5] - tris[o + 2];
    const bx = tris[o + 6] - tris[o], by = tris[o + 7] - tris[o + 1], bz = tris[o + 8] - tris[o + 2];
    const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
    const a = Math.hypot(cx, cy, cz);
    all += a;
    if (Math.abs(cy) > 0.8 * a) up += a;
  }
  return all > 0 && up / all > 0.92;
}

/** Owners never audited as meshes: the ground itself. */
const GROUND_OWNERS = new Set(['terrain-chunks']);

/** Solids from one hand-built mesh (instanced: one per instance; merged: one per island). */
function meshSolids(mesh: THREE.Mesh, scene: THREE.Object3D, out: Solid[], skipped: Skipped[]): void {
  const geo = mesh.geometry;
  const pos = geo.getAttribute('position');
  if (!pos || pos.count === 0) return;
  const owner = topName(mesh, scene), path = namePath(mesh, scene);
  if (GROUND_OWNERS.has(owner)) return;
  const mat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.Material | undefined;
  if (mat && (mat.transparent && (mat as THREE.MeshBasicMaterial).opacity < 0.6)) {
    skipped.push({ reason: 'see-through', owner, id: mesh.name, x: mesh.position.x, z: mesh.position.z });
    return;
  }
  if (pos.count > AUDIT.maxVerts) {
    skipped.push({ reason: 'terrain-like', owner, id: mesh.name, x: 0, z: 0 });
    return;
  }
  const inst = mesh as THREE.InstancedMesh;
  const mats: THREE.Matrix4[] = [];
  if (inst.isInstancedMesh) {
    for (let i = 0; i < inst.count; i++) {
      const im = new THREE.Matrix4();
      inst.getMatrixAt(i, im);
      mats.push(im.premultiply(mesh.matrixWorld));
    }
  } else mats.push(mesh.matrixWorld);

  const isl = !inst.isInstancedMesh && pos.count > 24 ? islands(geo) : { id: new Int32Array(pos.count), count: 1 };
  const index = geo.getIndex();
  const triCount = Math.floor((index ? index.count : pos.count) / 3);
  // Triangles grouped by island.
  const triIsland = new Int32Array(triCount);
  const perIsland = new Int32Array(isl.count);
  for (let t = 0; t < triCount; t++) {
    const k = isl.id[index ? index.getX(t * 3) : t * 3];
    triIsland[t] = k; perIsland[k]++;
  }
  const world = new Float32Array(pos.count * 3);
  const v = new THREE.Vector3();
  for (const m of mats) {
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m);
      world[i * 3] = v.x; world[i * 3 + 1] = v.y; world[i * 3 + 2] = v.z;
    }
    const soups = Array.from({ length: isl.count }, (_, k) => ({ tris: new Float32Array(perIsland[k] * 9), n: 0, y0: Infinity, y1: -Infinity }));
    for (let t = 0; t < triCount; t++) {
      const s = soups[triIsland[t]];
      for (let c = 0; c < 3; c++) {
        const vi = index ? index.getX(t * 3 + c) : t * 3 + c;
        const y = world[vi * 3 + 1];
        s.tris[s.n++] = world[vi * 3]; s.tris[s.n++] = y; s.tris[s.n++] = world[vi * 3 + 2];
        if (y < s.y0) s.y0 = y; if (y > s.y1) s.y1 = y;
      }
    }
    for (let k = 0; k < isl.count; k++) {
      const s = soups[k];
      if (s.n === 0 || s.y1 - s.y0 < 0.5) continue;
      if (drapedSheet(s.tris, s.n / 9)) { skipped.push({ reason: 'draped', owner, id: mesh.name, x: s.tris[0], z: s.tris[2] }); continue; }
      // Quick size reject before rasterising: islands spread wider than maxBase both ways are ground.
      const rects = footprintOfTriangles(s.tris, s.y0);
      const solid = solidOnly(rects);
      if (!solid.length) continue;
      const samples = footprintSamples(solid, 0, 0, 0);
      const e = extent(samples);
      const sol = finish({
        kind: 'mesh', id: mesh.name, owner, path: isl.count > 1 ? `${path}#${k}` : path,
        ...e, y0: s.y0, y1: s.y1, floor: 0, samples, region: '',
      }, skipped);
      if (sol) out.push(sol);
    }
  }
}

/** solidRects for raw rectangles (tops above the base). */
function solidOnly(rects: FootRect[]): FootRect[] {
  return solidRects({ rects, height: 0 });
}

/** One captured static batch: its placements and the group the batch builder returned. */
export interface CapturedBatch { name: string; items: readonly StaticPrefabPlacement[]; group: THREE.Object3D | null }

export interface Collected { solids: Solid[]; skipped: Skipped[] }

/**
 * Every solid-looking thing in the built scene. `batches` are the static prefab batches captured while the world was
 * built (their placements; the batch meshes themselves are merged and are not walked).
 */
export function collectSolids(scene: THREE.Scene, batches: readonly CapturedBatch[], opts: CollectOptions = {}): Collected {
  interiorMode = opts.interior ?? null;
  try {
    return collect(scene, batches);
  } finally {
    interiorMode = null;
  }
}

/** Options for collectSolids. */
export interface CollectOptions {
  /**
   * Audit one interior built by its kit in local coordinates (interiors/kit.ts createKit + def.build): the floor is
   * y = 0, the room shell (userData.shell) is skipped, and every solid's region is this name (e.g. the interior id).
   */
  interior?: string;
}

let interiorMode: string | null = null;

function collect(scene: THREE.Object3D, batches: readonly CapturedBatch[]): Collected {
  scene.updateMatrixWorld(true);
  const solids: Solid[] = [];
  const skipped: Skipped[] = [];
  const pv = new THREE.Vector3(), qv = new THREE.Quaternion(), sv = new THREE.Vector3();
  const consider = (id: string, owner: string, path: string, m: THREE.Matrix4): void => {
    m.decompose(pv, qv, sv);
    const s = sv.y;
    const x = pv.x, y = pv.y, z = pv.z;
    const skip = (reason: string): void => { skipped.push({ reason, owner, id, x, z }); };
    if (WALK_THROUGH.has(id)) return skip('walk-through');
    const fp = prefabFootprint(id, s);
    if (!fp) return skip('no-template');
    if (mowableAt(id, fp.height)) return skip('mowable');
    const e = new THREE.Euler().setFromQuaternion(qv, 'YXZ');
    if (Math.abs(e.x) > 0.35 || Math.abs(e.z) > 0.35) return skip('tipped');
    const rects = solidRects(fp);
    if (!rects.length) return skip('not-solid');
    const samples = footprintSamples(rects, x, z, e.y);
    const sol = finish({
      kind: 'prefab', id, owner, path, ...extent(samples), y0: y, y1: y + fp.height, floor: 0, samples, region: '',
    }, skipped);
    if (sol) solids.push(sol);
  };

  // 1. Static batches: their placements, through the batch group's own transform.
  const e = new THREE.Euler(), q = new THREE.Quaternion(), p3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  for (const b of batches) {
    if (!b.group || !attached(b.group, scene)) continue;
    const owner = topName(b.group, scene);
    for (const p of b.items) {
      const sc = p.scale ?? 1;
      if (p.rot) e.set(p.rot[0], p.rot[1], p.rot[2], 'XYZ'); else e.set(0, p.yaw ?? 0, 0, 'XYZ');
      q.setFromEuler(e);
      const m = new THREE.Matrix4().compose(p3.set(p.x, p.y ?? 0, p.z), q, s3.set(sc, sc, sc)).premultiply(b.group.matrixWorld);
      consider(p.id, owner, b.name, m);
    }
  }

  // 2. The rest of the scene: single prefab groups, instanced prefabs, hand-built meshes.
  const walk = (o: THREE.Object3D): void => {
    if (!o.visible) return;
    if (o.userData.prefabBatch || o.userData.cullCells) return; // static batch: done above
    const id = o.userData.prefab as string | undefined;
    if (id) {
      const owner = topName(o, scene);
      const instanced = o.children.filter((c) => (c as THREE.InstancedMesh).isInstancedMesh) as THREE.InstancedMesh[];
      if (instanced.length) {
        const first = instanced[0];
        for (let i = 0; i < first.count; i++) {
          const im = new THREE.Matrix4();
          first.getMatrixAt(i, im);
          consider(id, owner, namePath(o, scene), im.premultiply(first.matrixWorld));
        }
      } else {
        consider(id, owner, namePath(o, scene), o.matrixWorld.clone());
      }
      return; // a prefab's own meshes are its template
    }
    if (interiorMode && o.userData.shell) return; // the room's floor, walls and ceiling (the kit's own wall colliders)
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) meshSolids(mesh, scene, solids, skipped);
    for (const c of o.children) walk(c);
  };
  for (const c of scene.children) walk(c);

  // Mowable plants inside a footprint (only from static batches: flora harvests nothing else).
  const plants = new BoxIndex();
  for (const b of batches) for (const p of b.items) {
    const seed = seedOf(p);
    if (seed) plants.add({ minX: seed.cx, maxX: seed.cx, minZ: seed.cz, maxZ: seed.cz, h: Infinity });
  }
  for (const s of solids) {
    if (Math.max(s.w, s.d) < 4 && plants.anyInside({ minX: s.cx - s.w / 2, maxX: s.cx + s.w / 2, minZ: s.cz - s.d / 2, maxZ: s.cz + s.d / 2, h: 0 })) s.holdsPlant = true;
  }
  return { solids, skipped };
}

/** Fraction (0..1) of a solid's sample points that a collider stops a walker at. */
export function coverageOf(s: Solid, idx: BoxIndex): number {
  return idx.coverage(s.samples, Math.max(s.floor, s.y0) + AUDIT.stepOver);
}

/** Short one-line description of a solid for reports. */
export function describe(s: Solid, cov?: number): string {
  const c = cov === undefined ? '' : ` cov ${(cov * 100).toFixed(0)}%`;
  return `${s.kind} ${s.id || '(unnamed)'} @ (${s.cx.toFixed(1)}, ${s.cz.toFixed(1)}) ${s.w.toFixed(1)}x${s.d.toFixed(1)}x${(s.y1 - s.y0).toFixed(1)}m${c} [${s.path}]`;
}

export { BoxIndex, SOLID };
