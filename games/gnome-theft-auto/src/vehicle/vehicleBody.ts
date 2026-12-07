// W5-3: the solid body of each ground vehicle kind, as a few axis-aligned boxes in vehicle-local metres (the vehicle root's
// space, nose +z, after the spec scale). Nothing walks into them yet: W5-4 feeds them to the generic body kit
// (packages/procedural/src/body.ts) so a gnome cannot phase through a car while getting in.
//
// Built once per kind and cached, from the vehicle's own prefab (never typed per car):
//   1. sample every body surface of the built prefab into a height map (column top and bottom, cells of CELL metres);
//      moving gear (steering, doors, reels, flags) and specks are left out;
//   2. cut the rider's room out of the map first: a column of cabin round every seat (open to the sky for an open-top
//      vehicle, a roof's worth of headroom for a closed one) and, for a closed vehicle, a tunnel from the seat out through
//      each door (its z span measured from the door's own mesh);
//   3. fit at most 8 boxes to what is left by greedy splits (along x, z or a height) that remove the most empty volume,
//      two of them a roof over the cabin for a closed vehicle.
// The seat spaces are therefore open by construction; the rest is the sills, floor, bonnet, roof, windscreen frame and
// door frames the carving leaves. Audit and numbers: docs/roadmaps/gta-world-fill/wave5/w5-3/audit.md.
import * as THREE from 'three';
import { buildPrefab } from '@lawn/prefabs';
import type { Box } from '@lawn/procedural';
import { VEHICLES } from '../config';
import { exitLocal, seatPos } from './seats';
import type { VehicleKind, VehicleSpec } from '../types';

/** Most boxes one vehicle gets (the phone budget from the triage: 8 boxes x 3 spheres). */
export const BODY_BOX_MAX = 8;
/** Boxes the fit starts from, before the cabin is carved out of them. */
const FIT_MAX = 8;
/** Height-map cell, metres (scaled up for a big vehicle so the map stays about 100 cells wide). */
const CELL_MIN = 0.05;
const CELL_MAX = 0.1;
/** Seat room: half width and half length of the cabin column round a seat point, and where its floor sits under the seat point. */
export const SEAT_HALF_X = 0.3;
export const SEAT_HALF_Z = 0.4;
export const SEAT_FLOOR = 0.06;
/** A closed cabin is open this far above the seat point (hips and chest of the seated proxy; the head may pass the roof line, as the model does). */
export const SEAT_HEADROOM = 0.8;
/** A part smaller than this volume (m3) is a speck (lamp, aerial, bell) and is left out. */
const SPECK = 0.015;
/** A carved sliver thinner than this (m) in any direction is dropped. */
const SLIVER = 0.03;
/** Pivot groups that move or swing (not body): their meshes are left out. */
const MOVING = /^(steer|handle|door-left|door-right|reel|blade|rotor|tail-rotor|prop|flag)$/;
/** Kinds whose body is only some named parts (a clear ball round the seat has no solid body of its own). */
const ONLY: Partial<Record<VehicleKind, RegExp>> = { 'bubble-mobile': /^(seat|bar)/ };
/** Kinds that are an open tub round the seat (one hollow shell mesh): floor and walls of this thickness. */
const TUB: Partial<Record<VehicleKind, number>> = { 'spoke-gondola': 0.15 };

/** Open-top kinds whose seat sits inside cab walls: they get a slot from the seat out of the exit side (W5-4: the gnome has to get in somewhere), and are got into from that side. */
const SLOT: readonly VehicleKind[] = ['combine'];
export const hasSlot = (s: VehicleSpec): boolean => SLOT.includes(s.kind);

/** Ground vehicles only: a flyer, boat or standing rider (skis, board) has no walk-in body. */
export const hasBody = (s: VehicleSpec): boolean => !s.flies && !s.boat && !s.stand;

const EMPTY: readonly Box[] = Object.freeze([]);
const cache = new Map<VehicleKind, readonly Box[]>();

/** The body boxes of a vehicle kind, vehicle-local; the same array every call. Not a ground vehicle: empty. */
export function bodyBoxes(spec: VehicleSpec): readonly Box[] {
  if (!hasBody(spec)) return EMPTY;
  let boxes = cache.get(spec.kind);
  if (!boxes) {
    boxes = Object.freeze(buildBoxes(spec));
    cache.set(spec.kind, boxes);
  }
  return boxes;
}

/** Every seat point of a spec (driver first), vehicle-local. */
export function allSeats(spec: VehicleSpec): [number, number, number][] {
  const out: [number, number, number][] = [seatPos(spec, 0)];
  for (let i = 0; i < (spec.passengerSeats?.length ?? 0); i++) out.push(seatPos(spec, i + 1));
  return out;
}

// ---- Height map ---------------------------------------------------------------------------------------------------
interface HeightMap { nx: number; nz: number; cell: number; x0: number; z0: number; top: Float32Array; bot: Float32Array }

function isMoving(o: THREE.Object3D): boolean {
  for (let p: THREE.Object3D | null = o; p; p = p.parent) if (!(p as THREE.Mesh).isMesh && MOVING.test(p.name)) return true;
  return false;
}

function isTransparent(m: THREE.Mesh): boolean {
  return (Array.isArray(m.material) ? m.material : [m.material]).some((mt) => mt.transparent);
}

function solidMeshes(spec: VehicleSpec, root: THREE.Object3D): THREE.Mesh[] {
  const only = ONLY[spec.kind];
  const out: THREE.Mesh[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || isMoving(m)) return;
    if (only && !only.test(m.name)) return;
    const b = new THREE.Box3().setFromObject(m);
    const s = b.getSize(new THREE.Vector3());
    if (s.x * s.y * s.z < SPECK) return;
    // A clear shell that surrounds a seat is the rider's room, not a wall.
    if (isTransparent(m) && allSeats(spec).some(([x, y, z]) => b.containsPoint(new THREE.Vector3(x, y, z)))) return;
    out.push(m);
  });
  return out;
}

function heightMap(meshes: THREE.Mesh[], bounds: THREE.Box3): HeightMap {
  const size = bounds.getSize(new THREE.Vector3());
  const cell = Math.min(CELL_MAX, Math.max(CELL_MIN, Math.max(size.x, size.z) / 100));
  const nx = Math.ceil(size.x / cell) + 1;
  const nz = Math.ceil(size.z / cell) + 1;
  const hm: HeightMap = { nx, nz, cell, x0: bounds.min.x, z0: bounds.min.z, top: new Float32Array(nx * nz).fill(-Infinity), bot: new Float32Array(nx * nz).fill(Infinity) };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), p = new THREE.Vector3();
  const put = (v: THREE.Vector3): void => {
    const i = Math.min(nx - 1, Math.max(0, Math.floor((v.x - hm.x0) / cell)));
    const j = Math.min(nz - 1, Math.max(0, Math.floor((v.z - hm.z0) / cell)));
    const k = i * nz + j;
    if (v.y > hm.top[k]) hm.top[k] = v.y;
    if (v.y < hm.bot[k]) hm.bot[k] = v.y;
  };
  for (const m of meshes) {
    const pos = m.geometry.getAttribute('position');
    const idx = m.geometry.index;
    const tris = idx ? idx.count / 3 : pos.count / 3;
    for (let t = 0; t < tris; t++) {
      const [ia, ib, ic] = idx ? [idx.getX(t * 3), idx.getX(t * 3 + 1), idx.getX(t * 3 + 2)] : [t * 3, t * 3 + 1, t * 3 + 2];
      a.fromBufferAttribute(pos, ia).applyMatrix4(m.matrixWorld);
      b.fromBufferAttribute(pos, ib).applyMatrix4(m.matrixWorld);
      c.fromBufferAttribute(pos, ic).applyMatrix4(m.matrixWorld);
      const edge = Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a));
      const n = Math.max(1, Math.ceil(edge / (cell * 0.5)));
      for (let i = 0; i <= n; i++) {
        for (let j = 0; j <= n - i; j++) {
          p.set(a.x + ((b.x - a.x) * i + (c.x - a.x) * j) / n, a.y + ((b.y - a.y) * i + (c.y - a.y) * j) / n, a.z + ((b.z - a.z) * i + (c.z - a.z) * j) / n);
          put(p);
        }
      }
    }
  }
  return hm;
}

// ---- Fit: greedy splits ---------------------------------------------------------------------------------------------
interface Leaf { i0: number; i1: number; j0: number; j1: number; lo: number; hi: number }
interface Measured { box: Box | null; waste: number }
interface Split { children: [Leaf, Leaf]; waste: number }

/** The tight box of a leaf's filled columns (clipped to its height range) and how much of that box is empty. */
function measure(hm: HeightMap, l: Leaf, room: readonly Box[]): Measured {
  let imin = Infinity, imax = -Infinity, jmin = Infinity, jmax = -Infinity, ymin = Infinity, ymax = -Infinity, filled = 0;
  for (let i = l.i0; i < l.i1; i++) {
    for (let j = l.j0; j < l.j1; j++) {
      const k = i * hm.nz + j;
      const bot = Math.max(hm.bot[k], l.lo), top = Math.min(hm.top[k], l.hi);
      if (!(top > bot)) continue;
      filled += top - bot;
      if (i < imin) imin = i; if (i > imax) imax = i;
      if (j < jmin) jmin = j; if (j > jmax) jmax = j;
      if (bot < ymin) ymin = bot; if (top > ymax) ymax = top;
    }
  }
  if (imin === Infinity) return { box: null, waste: 0 };
  const c = hm.cell;
  const box: Box = { min: [hm.x0 + imin * c, ymin, hm.z0 + jmin * c], max: [hm.x0 + (imax + 1) * c, ymax, hm.z0 + (jmax + 1) * c] };
  const vol = (imax - imin + 1) * (jmax - jmin + 1) * (ymax - ymin);
  // A box that reaches into the rider's room counts heavily, so the fit splits round it.
  let into = 0;
  for (const r of room) into += overlapVolume(box, r);
  return { box, waste: (vol - filled) * c * c + ROOM_PENALTY * into };
}

function bestSplit(hm: HeightMap, l: Leaf, whole: Measured, room: readonly Box[]): Split | null {
  if (!whole.box) return null;
  let best: Split | null = null;
  const consider = (a: Leaf, b: Leaf): void => {
    const w = measure(hm, a, room).waste + measure(hm, b, room).waste;
    if (w < whole.waste - 1e-6 && (!best || w < best.waste)) best = { children: [a, b], waste: w };
  };
  for (let i = l.i0 + 1; i < l.i1; i += 2) consider({ ...l, i1: i }, { ...l, i0: i });
  for (let j = l.j0 + 1; j < l.j1; j += 2) consider({ ...l, j1: j }, { ...l, j0: j });
  const [y0, y1] = [whole.box.min[1], whole.box.max[1]];
  for (let y = Math.ceil((y0 + 0.05) / 0.05) * 0.05; y < y1 - 0.05; y += 0.05) consider({ ...l, hi: y }, { ...l, lo: y });
  return best;
}

/** `fits[k - 1]` = the k-box fit (k = 1 .. FIT_MAX or as many as the shape needs): each step splits the leaf with the most empty volume. */
function fit(hm: HeightMap, room: readonly Box[]): Box[][] {
  const root: Leaf = { i0: 0, i1: hm.nx, j0: 0, j1: hm.nz, lo: -Infinity, hi: Infinity };
  interface Item { leaf: Leaf; m: Measured; split: Split | null }
  const make = (leaf: Leaf): Item => { const m = measure(hm, leaf, room); return { leaf, m, split: bestSplit(hm, leaf, m, room) }; };
  let items: Item[] = [make(root)];
  const fits: Box[][] = [];
  const snapshot = (): void => { fits.push(items.filter((it) => it.m.box).map((it) => it.m.box as Box)); };
  snapshot();
  while (items.length < FIT_MAX) {
    let pick = -1;
    items.forEach((it, n) => { if (it.split && (pick < 0 || it.m.waste > items[pick].m.waste)) pick = n; });
    if (pick < 0) break;
    const [a, b] = items[pick].split!.children;
    items = [...items.slice(0, pick), make(a), make(b), ...items.slice(pick + 1)];
    snapshot();
  }
  return fits;
}

/** Weight of a box's volume inside the rider's room against its empty volume. */
const ROOM_PENALTY = 20;

function overlapVolume(a: Box, c: Box): number {
  let v = 1;
  for (let k = 0; k < 3; k++) { v *= Math.min(a.max[k], c.max[k]) - Math.max(a.min[k], c.min[k]); if (v <= 0) return 0; }
  return v;
}

// ---- Carving ----------------------------------------------------------------------------------------------------
const BIG = 1e3;

/** A box with the room c cut out: up to six boxes (the slabs left on each side of it). */
function carve(box: Box, c: Box): Box[] {
  if (overlapVolume(box, c) <= 0) return [box];
  const out: Box[] = [];
  const rest: Box = { min: [...box.min], max: [...box.max] };
  for (const ax of [0, 1, 2] as const) {
    if (c.min[ax] > rest.min[ax]) { const s: Box = { min: [...rest.min], max: [...rest.max] }; s.max[ax] = c.min[ax]; out.push(s); rest.min[ax] = c.min[ax]; }
    if (c.max[ax] < rest.max[ax]) { const s: Box = { min: [...rest.min], max: [...rest.max] }; s.min[ax] = c.max[ax]; out.push(s); rest.max[ax] = c.max[ax]; }
  }
  return out;
}

const thin = (b: Box): boolean => b.max[0] - b.min[0] < SLIVER || b.max[1] - b.min[1] < SLIVER || b.max[2] - b.min[2] < SLIVER;
const volume = (b: Box): number => (b.max[0] - b.min[0]) * (b.max[1] - b.min[1]) * (b.max[2] - b.min[2]);

/** Joins two boxes that share a whole face into one. */
function mergeFaces(boxes: Box[]): Box[] {
  const out = boxes.slice();
  for (let again = true; again;) {
    again = false;
    outer: for (let a = 0; a < out.length; a++) {
      for (let b = a + 1; b < out.length; b++) {
        for (const ax of [0, 1, 2] as const) {
          const o = [0, 1, 2].filter((k) => k !== ax);
          const same = o.every((k) => Math.abs(out[a].min[k] - out[b].min[k]) < 1e-6 && Math.abs(out[a].max[k] - out[b].max[k]) < 1e-6);
          const touch = Math.abs(out[a].max[ax] - out[b].min[ax]) < 1e-6 || Math.abs(out[b].max[ax] - out[a].min[ax]) < 1e-6;
          if (same && touch) {
            const m: Box = { min: [...out[a].min], max: [...out[a].max] };
            m.min[ax] = Math.min(out[a].min[ax], out[b].min[ax]);
            m.max[ax] = Math.max(out[a].max[ax], out[b].max[ax]);
            out.splice(b, 1); out.splice(a, 1, m);
            again = true;
            break outer;
          }
        }
      }
    }
  }
  return out;
}

/** The rider's room: a cabin column per seat, and for a closed vehicle a tunnel from the seat out of each door. */
function cavities(spec: VehicleSpec, root: THREE.Object3D, closed: boolean): Box[] {
  const seats = allSeats(spec);
  const floor = (y: number): number => y - SEAT_FLOOR;
  const top = (y: number): number => (closed ? y + SEAT_HEADROOM : BIG);
  const out: Box[] = seats.map(([x, y, z]) => ({ min: [x - SEAT_HALF_X, floor(y), z - SEAT_HALF_Z], max: [x + SEAT_HALF_X, top(y), z + SEAT_HALF_Z] }));
  if (!closed) {
    if (hasSlot(spec)) {
      const [sx, sy, sz] = seats[0];
      const left = exitLocal(spec, 0).x > 0;
      out.push({ min: [left ? sx - SEAT_HALF_X : -BIG, sy - 0.75, sz - SEAT_HALF_Z], max: [left ? BIG : sx + SEAT_HALF_X, BIG, sz + SEAT_HALF_Z] });
    }
    return out;
  }
  const [sx, sy, sz] = seats[0];
  const doors = spec.doors ?? [];
  const tunnel = (sign: 1 | -1, z0: number, z1: number): Box => ({
    min: [sign > 0 ? sx - SEAT_HALF_X : -BIG, floor(sy), z0], max: [sign > 0 ? BIG : sx + SEAT_HALF_X, top(sy), z1],
  });
  if (doors.length === 0) {
    out.push(tunnel(sx < -0.05 ? -1 : 1, sz - SEAT_HALF_Z, sz + SEAT_HALF_Z));
  }
  for (const d of doors) {
    const panel = root.getObjectByName(d.pivot);
    const pb = panel ? new THREE.Box3().setFromObject(panel) : null;
    const z0 = pb && !pb.isEmpty() ? pb.min.z : d.at[2] - 0.35;
    const z1 = pb && !pb.isEmpty() ? pb.max.z : d.at[2] + 0.35;
    out.push(tunnel(d.side === 'left' ? 1 : -1, z0, z1));
  }
  return out;
}

// ---- Build ---------------------------------------------------------------------------------------------------------
/** The uncached build (bodyBoxes caches it; tests compare a fresh build to the cached one). */
export function buildBoxes(spec: VehicleSpec): Box[] {
  const root = buildPrefab(spec.prefab, { scale: spec.scale });
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(root);
  const closed = spec.openTop === false;
  const room = cavities(spec, root, closed);
  const tub = TUB[spec.kind];
  if (tub !== undefined) return tubBoxes(bounds, spec, tub);

  const { lower, upper } = cutRoom(heightMap(solidMeshes(spec, root), bounds), room, closed);
  // A closed cabin keeps a roof over the seat space: it gets up to ROOF_FIT boxes of the budget, the rest is the lower body.
  const roofFits = upper ? fit(upper, room) : [];
  const roof = roofFits.length ? roofFits[Math.min(roofFits.length, ROOF_FIT) - 1] : [];
  const lowerFits = fit(lower, room);
  const body = lowerFits[Math.min(lowerFits.length, BODY_BOX_MAX - roof.length) - 1];
  // What the fit could not split away from the room (budget spent) is cut out of it here.
  const cut = [...body, ...roof].flatMap((b) => room.reduce<Box[]>((pieces, c) => pieces.flatMap((p) => carve(p, c)), [b]));
  const result = mergeFaces(cut.filter((b) => !thin(b)));
  return result.sort((a, b) => volume(b) - volume(a)).slice(0, BODY_BOX_MAX).map(round);
}

/** Boxes a closed cabin's roof may use. */
const ROOF_FIT = 2;

/**
 * Cuts the rider's room out of the height map. Every column the room overlaps loses what is between the room's floor and
 * its top: the lower map keeps the column up to the floor, the upper map (closed cabins only) keeps what is above the
 * room's top, the roof. An open-top room has no top, so nothing is kept above it.
 */
function cutRoom(hm: HeightMap, room: Box[], closed: boolean): { lower: HeightMap; upper: HeightMap | null } {
  const lower: HeightMap = { ...hm, top: hm.top.slice(), bot: hm.bot.slice() };
  const upper: HeightMap | null = closed ? { ...hm, top: hm.top.slice(), bot: hm.bot.slice() } : null;
  let roofed = false;
  for (let i = 0; i < hm.nx; i++) {
    const cx0 = hm.x0 + i * hm.cell, cx1 = cx0 + hm.cell;
    for (let j = 0; j < hm.nz; j++) {
      const cz0 = hm.z0 + j * hm.cell, cz1 = cz0 + hm.cell;
      const k = i * hm.nz + j;
      let floor = Infinity, top = -Infinity;
      for (const c of room) {
        if (cx1 <= c.min[0] || cx0 >= c.max[0] || cz1 <= c.min[2] || cz0 >= c.max[2]) continue;
        floor = Math.min(floor, c.min[1]);
        top = Math.max(top, c.max[1]);
      }
      if (floor === Infinity) {
        if (upper) { upper.top[k] = -Infinity; upper.bot[k] = Infinity; }
        continue;
      }
      lower.top[k] = Math.min(lower.top[k], floor);
      if (!(lower.top[k] > lower.bot[k])) { lower.top[k] = -Infinity; lower.bot[k] = Infinity; }
      if (upper) {
        upper.bot[k] = Math.max(upper.bot[k], top);
        if (upper.top[k] > upper.bot[k]) roofed = true; else { upper.top[k] = -Infinity; upper.bot[k] = Infinity; }
      }
    }
  }
  return { lower, upper: roofed ? upper : null };
}

/** A hollow shell with its seat inside: a floor under the seat and four walls (the shell's own bounds). */
function tubBoxes(bounds: THREE.Box3, spec: VehicleSpec, wall: number): Box[] {
  const [x0, y0, z0] = bounds.min.toArray(), [x1, y1, z1] = bounds.max.toArray();
  const fl = Math.max(y0 + SLIVER, spec.seat[1] - SEAT_FLOOR);
  const boxes: Box[] = [
    { min: [x0, y0, z0], max: [x1, fl, z1] },
    { min: [x0, fl, z0], max: [x0 + wall, y1, z1] },
    { min: [x1 - wall, fl, z0], max: [x1, y1, z1] },
    { min: [x0 + wall, fl, z0], max: [x1 - wall, y1, z0 + wall] },
    { min: [x0 + wall, fl, z1 - wall], max: [x1 - wall, y1, z1] },
  ];
  return boxes;
}

const r3 = (n: number): number => Math.round(n * 1000) / 1000;
const round = (b: Box): Box => ({ min: [r3(b.min[0]), r3(b.min[1]), r3(b.min[2])], max: [r3(b.max[0]), r3(b.max[1]), r3(b.max[2])] });

/** Boxes for every ground kind (the tests and the audit walk this). */
export function groundKinds(): VehicleKind[] {
  return (Object.keys(VEHICLES) as VehicleKind[]).filter((k) => hasBody(VEHICLES[k]));
}
