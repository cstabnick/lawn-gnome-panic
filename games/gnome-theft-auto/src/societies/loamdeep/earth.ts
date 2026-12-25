// Loamdeep's packed earth (E17 issue B8): everything in the cell that is not a hall or a tunnel is solid earth.
// Solid earth is invisible colliders (2 m tall, like E05's walls) plus dark packed-earth tops and earth faces that
// face OUT of the solid into the open floor, so the dollhouse camera standing inside the earth sees through them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getPrefab } from '@lawn/prefabs';
import { flatLayer, LAYER } from '@lawn/depth';
import type { InteriorKit } from '../../interiors/types';
import { undersideMat } from '../../vehicle/undersides';
import { LAMP_TUNNELS, LOAMDEEP, type Rect, type TunnelId } from '../config';

const EARTH_H_COLLIDER = 2;
const TOP_Y = 0.03;
const TOP_COLOR = 0x3b2a1e;
const FACE_COLOR = 0x5a4030;
const ROOT_COLOR = 0xd8c8a0;
const ROOT_PROUD = 0.05;
const ROOT_RADIUS = 0.04;
const ROOT_CHANCE = 0.25;
const SEGMENT = 1;
const CEILING_COLOR = 0x6a4a32;
const CAP_COLOR = 0x4a3426;
const LAMP_GLOW = 0xffb858;

/** Deterministic pseudo-random number in [0, 1) from an integer seed. */
function rnd(seed: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function isOpen(x: number, z: number, open: readonly Rect[]): boolean {
  for (const r of open) {
    if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) return true;
  }
  return false;
}

/** The solid rectangles of `bounds` left after carving out every `open` rect, on a `cell`-metre grid, merged. */
export function carveEarth(bounds: Rect, open: readonly Rect[], cell: number): Rect[] {
  const cols = Math.max(0, Math.ceil((bounds.maxX - bounds.minX) / cell - 1e-9));
  const rows = Math.max(0, Math.ceil((bounds.maxZ - bounds.minZ) / cell - 1e-9));
  const out: Rect[] = [];
  // Active rectangles keyed by their column run; a run that repeats in the next row extends the rectangle.
  let active = new Map<string, { a: number; b: number; r0: number; r1: number }>();
  for (let r = 0; r <= rows; r++) {
    const runs: [number, number][] = [];
    if (r < rows) {
      const z = bounds.minZ + (r + 0.5) * cell;
      let start = -1;
      for (let c = 0; c <= cols; c++) {
        const solid = c < cols && !isOpen(bounds.minX + (c + 0.5) * cell, z, open);
        if (solid && start < 0) start = c;
        else if (!solid && start >= 0) {
          runs.push([start, c]);
          start = -1;
        }
      }
    }
    const next = new Map<string, { a: number; b: number; r0: number; r1: number }>();
    for (const [a, b] of runs) {
      const key = `${a},${b}`;
      const prev = active.get(key);
      if (prev) {
        prev.r1 = r + 1;
        next.set(key, prev);
      } else {
        next.set(key, { a, b, r0: r, r1: r + 1 });
      }
    }
    for (const [key, rect] of active) {
      if (!next.has(key)) out.push(toRect(bounds, cell, rect));
    }
    active = next;
  }
  return out;
}

function toRect(
  bounds: Rect,
  cell: number,
  s: { a: number; b: number; r0: number; r1: number },
): Rect {
  return {
    minX: bounds.minX + s.a * cell,
    maxX: Math.min(bounds.maxX, bounds.minX + s.b * cell),
    minZ: bounds.minZ + s.r0 * cell,
    maxZ: Math.min(bounds.maxZ, bounds.minZ + s.r1 * cell),
  };
}

/** Packed earth for Loamdeep: colliders and inward-facing earth faces round every hall and tunnel. */
export function buildEarth(kit: InteriorKit): void {
  const { w, d, h } = kit.size;
  const open: Rect[] = [...Object.values(LOAMDEEP.halls), ...Object.values(LOAMDEEP.tunnels)];
  const bounds: Rect = { minX: -w / 2, maxX: w / 2, minZ: -d / 2, maxZ: d / 2 };
  const solid = carveEarth(bounds, open, 1);

  const tops: THREE.BufferGeometry[] = [];
  const faces: THREE.BufferGeometry[] = [];
  const roots: THREE.BufferGeometry[] = [];
  const shade = new THREE.Color(FACE_COLOR);

  solid.forEach((rect, ri) => {
    const rw = rect.maxX - rect.minX;
    const rd = rect.maxZ - rect.minZ;
    const cx = (rect.minX + rect.maxX) / 2;
    const cz = (rect.minZ + rect.maxZ) / 2;

    // Invisible collider, 2 m tall.
    kit.block(rw, EARTH_H_COLLIDER, rd, cx, cz, { solid: true }).visible = false;

    // Dark packed-earth top.
    const top = new THREE.PlaneGeometry(rw, rd);
    top.applyMatrix4(
      new THREE.Matrix4().makeTranslation(cx, TOP_Y, cz).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)),
    );
    tops.push(top);

    // Edges: north, south, west, east. Each has an outward normal (into the open floor).
    const edges = [
      { horiz: true, fixed: rect.minZ, u0: rect.minX, u1: rect.maxX, nx: 0, nz: -1 },
      { horiz: true, fixed: rect.maxZ, u0: rect.minX, u1: rect.maxX, nx: 0, nz: 1 },
      { horiz: false, fixed: rect.minX, u0: rect.minZ, u1: rect.maxZ, nx: -1, nz: 0 },
      { horiz: false, fixed: rect.maxX, u0: rect.minZ, u1: rect.maxZ, nx: 1, nz: 0 },
    ];
    edges.forEach((e, ei) => {
      const point = (u: number, off: number): [number, number] => {
        const f = e.fixed + (e.horiz ? e.nz : e.nx) * off;
        return e.horiz ? [u, f] : [f, u];
      };
      // Emit runs of 1 m segments whose outside neighbour is open floor.
      let runStart = NaN;
      let runEnd = NaN;
      const flush = (): void => {
        if (Number.isNaN(runStart)) return;
        emitFace(e, ri, ei, runStart, runEnd);
        runStart = NaN;
        runEnd = NaN;
      };
      for (let u = e.u0; u < e.u1 - 1e-9; u += SEGMENT) {
        const segEnd = Math.min(e.u1, u + SEGMENT);
        const [px, pz] = point((u + segEnd) / 2, 0.5);
        if (isOpen(px, pz, open)) {
          if (Number.isNaN(runStart) || runEnd !== u) {
            flush();
            runStart = u;
          }
          runEnd = segEnd;
        } else {
          flush();
        }
      }
      flush();
    });

    function emitFace(
      e: { horiz: boolean; fixed: number; nx: number; nz: number },
      r: number,
      edge: number,
      u0: number,
      u1: number,
    ): void {
      const yaw = Math.atan2(e.nx, e.nz);
      const mid = (u0 + u1) / 2;
      const mx = e.horiz ? mid : e.fixed;
      const mz = e.horiz ? e.fixed : mid;
      const seed = (r * 8 + edge) * 4096 + Math.round(u0 * 10);
      const s = 0.9 + 0.2 * rnd(seed);
      const plane = new THREE.PlaneGeometry(u1 - u0, h);
      plane.applyMatrix4(
        new THREE.Matrix4().makeTranslation(mx, h / 2, mz).multiply(new THREE.Matrix4().makeRotationY(yaw)),
      );
      paint(plane, shade, s);
      faces.push(plane);

      if (rnd(seed + 1) < ROOT_CHANCE) {
        const len = Math.min(u1 - u0, 1.2) * (0.5 + 0.5 * rnd(seed + 2));
        if (len >= 0.4) {
          const y = 0.3 + rnd(seed + 3) * (h - 0.6);
          const rx = mx + e.nx * ROOT_PROUD;
          const rz = mz + e.nz * ROOT_PROUD;
          const root = new THREE.CylinderGeometry(ROOT_RADIUS, ROOT_RADIUS, len, 5);
          const ry = e.horiz ? 0 : -Math.PI / 2;
          root.applyMatrix4(
            new THREE.Matrix4()
              .makeTranslation(rx, y, rz)
              .multiply(new THREE.Matrix4().makeRotationY(ry))
              .multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)),
          );
          roots.push(root);
        }
      }
    }
  });

  const topMat = flatLayer(new THREE.MeshLambertMaterial({ color: TOP_COLOR }), LAYER.marking);
  const faceMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.FrontSide });
  const rootMat = new THREE.MeshLambertMaterial({ color: ROOT_COLOR });

  const addMerged = (geos: THREE.BufferGeometry[], mat: THREE.Material): void => {
    if (geos.length === 0) return;
    const merged = mergeGeometries(geos, false);
    if (!merged) return;
    kit.group.add(new THREE.Mesh(merged, mat));
  };
  addMerged(tops, topMat);
  addMerged(faces, faceMat);
  addMerged(roots, rootMat);

  // A warm earth ceiling over the whole room, just under the room's own (near-black) one, facing down: from inside the
  // earth or a tunnel the camera always sees warm earth overhead, and from above it is see-through like the room's.
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(w, d), undersideMat(CEILING_COLOR));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, h - 0.01, 0);
  kit.group.add(ceil);

  // A south cap on the earth at the room's south edge, facing out: the follow camera stands outside the room behind
  // the player and would otherwise look over the low earth tops into the next hall.
  const caps: THREE.BufferGeometry[] = [];
  for (const rect of solid) {
    if (rect.maxZ < bounds.maxZ - 1e-6) continue;
    const cap = new THREE.PlaneGeometry(rect.maxX - rect.minX, h);
    cap.applyMatrix4(new THREE.Matrix4().makeTranslation((rect.minX + rect.maxX) / 2, h / 2, bounds.maxZ + 0.02));
    paint(cap, new THREE.Color(CAP_COLOR), 1);
    caps.push(cap);
  }
  addMerged(caps, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.FrontSide }));

  buildTunnelDressing(kit);
}

const N = Math.PI;
const E = Math.PI / 2;
const W = -Math.PI / 2;

/**
 * Timber props, lamps and hanging roots for every tunnel, the woven runner down the entry tunnel, and hanging roots
 * scattered through the halls. Every prefab id is guarded with getPrefab; nothing here is solid.
 */
export function buildTunnelDressing(kit: InteriorKit): void {
  const { h } = kit.size;
  const place = (id: string, x: number, z: number, yaw: number, opts: { size?: number; y?: number } = {}): THREE.Object3D | null =>
    getPrefab(id) ? kit.put(id, x, z, yaw, { solid: false, ...opts }) : null;
  const hang = (x: number, z: number, yaw: number): void => {
    const o = place('hanging-roots', x, z, yaw);
    if (!o) return;
    o.updateMatrixWorld(true);
    o.position.y += h - new THREE.Box3().setFromObject(o).max.y; // the clod touches the ceiling
  };
  const lampPoints = LAMP_TUNNELS.flatMap((t) => [...LOAMDEEP.lamps[t]]);
  const clearOfJob = (x: number, z: number): boolean => lampPoints.every(([lx, lz]) => Math.hypot(lx - x, lz - z) > 1.2);
  const pool = (x: number, z: number): void => {
    const m = flatLayer(new THREE.MeshBasicMaterial({ color: LAMP_GLOW, transparent: true, opacity: 0.2, depthWrite: false }), LAYER.area);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.5, 20), m);
    disc.rotation.x = -Math.PI / 2;
    disc.position.set(x, 0.02, z);
    kit.group.add(disc);
  };

  (Object.keys(LOAMDEEP.tunnels) as TunnelId[]).forEach((id, ti) => {
    const r = LOAMDEEP.tunnels[id];
    const alongZ = r.maxZ - r.minZ >= r.maxX - r.minX;
    const len = alongZ ? r.maxZ - r.minZ : r.maxX - r.minX;
    const width = alongZ ? r.maxX - r.minX : r.maxZ - r.minZ;
    const start = alongZ ? r.minZ : r.minX;
    const cross = alongZ ? (r.minX + r.maxX) / 2 : (r.minZ + r.maxZ) / 2;
    const at = (u: number, v: number): [number, number] => (alongZ ? [cross + v, u] : [u, cross + v]);
    const archYaw = alongZ ? 0 : E;
    const isEntry = id === 'entry';
    const step = isEntry ? 3 : len > 10 ? 5.5 : 4;

    // Timber props: the entry's run z 43..28; the others start a step in from the first mouth.
    const props: number[] = [];
    // The entry's run z 39.5..27.5: the first 3 m in front of the arrival (z 40..43) stay clear overhead too (entryView).
    if (isEntry) for (let u = 39.5; u >= 27.5 - 1e-6; u -= step) props.push(u);
    else for (let u = start + step; u <= start + len - step + 1e-6; u += step) props.push(u);
    for (const u of props) {
      const [x, z] = at(u, 0);
      place('timber-prop-arch', x, z, archYaw, { size: Math.min(3.9, width - 0.1) });
    }

    // Hanging roots between the props, a little off the middle.
    for (let u = start + step / 2, i = 0; u < start + len; u += step, i++) {
      if (isEntry && u > 39.8) continue; // clear in front of the arrival
      const [x, z] = at(u, (rnd(ti * 977 + i * 13 + 5) - 0.5) * (width - 1.6));
      hang(x, z, rnd(ti * 977 + i * 13 + 6) * Math.PI * 2);
    }

    // Lamps: the lamp tunnels have the Lamplighter job's own, the east galleries get theirs from hallsEast.
    if (id === 'westRise' || id === 'eastRise' || id === 'mothersNorth' || id === 'eastGallery' || id === 'northEast') return;
    const lamp = (u: number, side: number): void => {
      const [x, z] = at(u, side * (width / 2 - 0.3));
      if (!clearOfJob(x, z)) return;
      const yaw = alongZ ? (side < 0 ? E : W) : side < 0 ? 0 : N; // faces into the tunnel from the wall
      place('mole-lamp-lit', x, z, yaw, { y: 1.6 });
      const [px, pz] = at(u, side * (width / 2 - 1));
      pool(px, pz);
    };
    if (isEntry) for (const u of [41.5, 35.5, 29.5]) { lamp(u, -1); lamp(u, 1); }
    else for (let u = start + 2.75, i = 0; u < start + len - 1; u += 5.5, i++) lamp(u, i % 2 === 0 ? -1 : 1);
  });

  // The woven runner down the middle of the entry tunnel, end to end (z 27..45).
  const e = LOAMDEEP.tunnels.entry;
  for (let i = 0; i < 7; i++) place('woven-runner', (e.minX + e.maxX) / 2, 28.3 + 2.6 * i, 0);

  // Hanging roots scattered through the halls.
  Object.values(LOAMDEEP.halls).forEach((r, hi) => {
    const n = Math.round(((r.maxX - r.minX) * (r.maxZ - r.minZ)) / 45);
    for (let i = 0; i < n; i++) {
      const x = r.minX + 1 + rnd(hi * 131 + i * 7 + 1) * (r.maxX - r.minX - 2);
      const z = r.minZ + 1 + rnd(hi * 131 + i * 7 + 2) * (r.maxZ - r.minZ - 2);
      hang(x, z, rnd(hi * 131 + i * 7 + 3) * Math.PI * 2);
    }
  });
}

/** Gives every vertex of `geo` the face colour times `s` (a per-face shade variation). */
function paint(geo: THREE.BufferGeometry, base: THREE.Color, s: number): void {
  const count = geo.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = Math.min(1, base.r * s);
    colors[i * 3 + 1] = Math.min(1, base.g * s);
    colors[i * 3 + 2] = Math.min(1, base.b * s);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}
