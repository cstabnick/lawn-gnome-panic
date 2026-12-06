// Pardonlin's laid ground (FX09, D9): where the town is paved, cobbled or gravelled. Pure data and geometry (no
// three.js); ground.ts turns it into draped decal meshes on @lawn/depth layers.
//
//   - Pavements: every town road gets a stone-flag band from its centre out to PAVE_OUTER on both sides (the road
//     ribbon draws over the middle), and a granite kerb stripe along each edge. Roundabout rings are paved on the
//     outside only (the islands are their own). Nothing is laid over the Thymes or its bridges.
//   - Footpaths: the town's `trail/...` paths get their own surface (lanes cobbled, the Jardin
//     walks gravelled). The two river walks are laid by the Thymes plan (districts/thymes.ts) as quay bands.
//   - Patches: each district plan lists its squares, courtyards and walks (`DistrictPlan.ground`).
//
// Layers, low to high: patches and footpaths on 'tint', pavements and accents on 'area', kerbs on 'edge' (roads are
// 'road', between area and edge). Two patches on the same layer must not overlap (use `accent` for a ring or border on
// top of a square).
import { HIGHWAYS } from '../config';
import { trails } from '../worldBuild/levels';
import { waterAt } from '../terrain/terrain';
import { footprintsOverlap, PARDONLIN_RECT, pathPoints, RIVER_KEEP, townLines, type Footprint } from './layout';

/** What a paved surface is made of. */
export type PavingKind = 'flags' | 'setts' | 'cobble' | 'gravel' | 'kerb' | 'quay';

/**
 * A laid surface in a district plan. Shapes: a rectangle (centre, size along local x / z, yaw), a disc, a line (a
 * footpath-like ribbon `width` wide along world points), or a band (a ribbon between signed offsets `from`..`to` from a
 * line: positive is the line's left, the side the normal (dz, -dx) points to). `accent` puts it one layer up (a border
 * or a ring of setts on a square); otherwise it is on the patch layer, under the pavements.
 */
export type GroundPatch = { kind: PavingKind; accent?: boolean } & (
  | { rect: { x: number; z: number; w: number; d: number; yaw?: number } }
  | { circle: { x: number; z: number; r: number; r0?: number } }
  | { line: readonly (readonly [number, number])[]; width: number }
  | { band: readonly (readonly [number, number])[]; from: number; to: number }
);

/** How far a laid footpath reaches past its trail's edge (m). */
export const FOOTPATH_SKIRT = 2;
/** Road half-width in town (m). */
export const ROAD_HALF = 3.5;
/** Pavements reach this far from a road's centre line (the street rows' fronts stand at 8-8.6 m). */
export const PAVE_OUTER = 9.6;
/** Kerb stripe width (m), laid just outside the road edge. */
export const KERB = 0.32;
/** Nothing is laid within this distance of the Thymes' centre line on a road (its bridges). */
export const BRIDGE_KEEP = RIVER_KEEP + 1;

/** The roads Pardonlin paves: its own `pl-` roads and its two roundabouts. */
export function townRoads(): { id: string; points: [number, number][]; ring: boolean }[] {
  return HIGHWAYS.filter((h) => h.id.startsWith('pl-') || h.id === 'roundabout/hatwheel' || h.id === 'roundabout/place-du-pot')
    .map((h) => ({ id: h.id, points: h.points.map(([x, z]) => [x, z] as [number, number]), ring: h.id.startsWith('roundabout/') }));
}

/** Surface of a town footpath by id, or null when it is not laid. */
export function footpathKind(id: string): PavingKind | null {
  if (id.startsWith('trail/pl-')) return 'cobble';
  if (id.startsWith('trail/jardin')) return 'gravel';
  return null;
}

/** The town footpaths that get a surface (id, points, width). */
export function townFootpaths(): { id: string; kind: PavingKind; points: [number, number][]; width: number }[] {
  const out: { id: string; kind: PavingKind; points: [number, number][]; width: number }[] = [];
  for (const t of trails()) {
    const kind = footpathKind(t.id);
    if (kind) out.push({ id: t.id, kind, points: t.points, width: t.width || 4 });
  }
  return out;
}

function distToSeg(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  return Math.hypot(px - ax - dx * t, pz - az - dz * t);
}

export function distToLine(x: number, z: number, pts: readonly (readonly [number, number])[]): number {
  let d = Infinity;
  for (let i = 1; i < pts.length; i++) d = Math.min(d, distToSeg(x, z, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]));
  return d;
}

let thymesPts: [number, number][] | null = null;
/** Distance from (x, z) to the Thymes' centre line. */
export function thymesDist(x: number, z: number): number {
  thymesPts ??= pathPoints('thymes');
  return distToLine(x, z, thymesPts);
}

/** Inside the town's rectangle. */
export function inTown(x: number, z: number): boolean {
  return x >= PARDONLIN_RECT.minX && x <= PARDONLIN_RECT.maxX && z >= PARDONLIN_RECT.minZ && z <= PARDONLIN_RECT.maxZ;
}

/** A point on a road may carry pavement: in town and off the Thymes and its bridges. */
export function paveable(x: number, z: number): boolean {
  return inTown(x, z) && thymesDist(x, z) >= BRIDGE_KEEP;
}

/** A kerb point is on another road's surface (a junction mouth), so no kerb is laid there. */
export function onOtherRoad(x: number, z: number, self: string): boolean {
  for (const r of townRoads()) {
    if (r.id === self) continue;
    if (distToLine(x, z, r.points) < ROAD_HALF + 0.2) return true;
  }
  return false;
}

/** A cross-section row of a ribbon: the centre-line point and its side vector (unit normal scaled by the mitre). */
export interface Row { x: number; z: number; nx: number; nz: number; s: number }

/**
 * Rows every `step` metres along a polyline, with mitred side normals (left of travel: (dz, -dx) seen with +z down),
 * like terrainMesh.drapedRibbon. `s` is the distance along the line.
 */
export function ribbonRows(points: readonly (readonly [number, number])[], step = 2): Row[] {
  const n = points.length;
  if (n < 2) return [];
  const closed = n > 3 && Math.hypot(points[0][0] - points[n - 1][0], points[0][1] - points[n - 1][1]) < 1e-6;
  const dirs = points.slice(0, -1).map(([ax, az], k) => {
    const [bx, bz] = points[k + 1];
    const l = Math.hypot(bx - ax, bz - az) || 1;
    return [(bx - ax) / l, (bz - az) / l] as const;
  });
  const sideAt = (k: number): [number, number] => {
    const last = dirs.length - 1;
    const a = dirs[k > 0 ? k - 1 : closed ? last : 0];
    const b = dirs[k <= last ? k : closed ? 0 : last];
    let mx = a[0] + b[0], mz = a[1] + b[1];
    const ml = Math.hypot(mx, mz) || 1;
    mx /= ml; mz /= ml;
    const cos = Math.max(0.5, mx * b[0] + mz * b[1]);
    return [mz / cos, -mx / cos];
  };
  const rows: Row[] = [];
  let s0 = 0;
  for (let k = 0; k + 1 < n; k++) {
    const [ax, az] = points[k];
    const [bx, bz] = points[k + 1];
    const [sax, saz] = sideAt(k);
    const [sbx, sbz] = sideAt(k + 1);
    const len = Math.hypot(bx - ax, bz - az);
    const m = Math.max(1, Math.ceil(len / step));
    for (let j = k === 0 ? 0 : 1; j <= m; j++) {
      const t = j / m;
      rows.push({ x: ax + (bx - ax) * t, z: az + (bz - az) * t, nx: sax + (sbx - sax) * t, nz: saz + (sbz - saz) * t, s: s0 + len * t });
    }
    s0 += len;
  }
  return rows;
}

/** Split rows into runs of consecutive rows that pass `keep` (each run at least two rows). */
export function runsOf(rows: readonly Row[], keep: (r: Row) => boolean): Row[][] {
  const out: Row[][] = [];
  let cur: Row[] = [];
  for (const r of rows) {
    if (keep(r)) cur.push(r);
    else { if (cur.length > 1) out.push(cur); cur = []; }
  }
  if (cur.length > 1) out.push(cur);
  return out;
}

/** A ribbon to lay: rows, the signed offsets it spans, the surface and whether it is an accent / kerb. */
export interface Strip { kind: PavingKind; rows: Row[]; from: number; to: number; layer: 'tint' | 'area' | 'edge' }

/** Signed side (+1 left, -1 right) of a closed ring that faces away from its centre. */
function outerSide(points: readonly (readonly [number, number])[]): number {
  const rows = ribbonRows(points, 4);
  let cx = 0, cz = 0;
  for (const [x, z] of points) { cx += x; cz += z; }
  cx /= points.length; cz /= points.length;
  const r = rows[1];
  return (r.x + r.nx - cx) ** 2 + (r.z + r.nz - cz) ** 2 > (r.x - cx) ** 2 + (r.z - cz) ** 2 ? 1 : -1;
}

/** Every pavement and kerb strip in town. */
export function pavementStrips(): Strip[] {
  const out: Strip[] = [];
  for (const road of townRoads()) {
    const rows = ribbonRows(road.points, 2);
    // A row is laid when its centre and both outer edges are paveable (keeps the band off the bridges' ramps).
    const runs = runsOf(rows, (r) => paveable(r.x, r.z) && paveable(r.x + r.nx * PAVE_OUTER, r.z + r.nz * PAVE_OUTER) && paveable(r.x - r.nx * PAVE_OUTER, r.z - r.nz * PAVE_OUTER));
    const sides = road.ring ? [outerSide(road.points)] : [1, -1];
    for (const run of runs) {
      if (road.ring) out.push({ kind: 'flags', rows: run, from: sides[0] * ROAD_HALF, to: sides[0] * PAVE_OUTER, layer: 'area' });
      else out.push({ kind: 'flags', rows: run, from: -PAVE_OUTER, to: PAVE_OUTER, layer: 'area' });
    }
    // Kerbs: finer rows, cut at junction mouths.
    const fine = ribbonRows(road.points, 1);
    for (const side of sides) {
      const off = side * (ROAD_HALF + KERB / 2);
      const kerbRuns = runsOf(fine, (r) => {
        const x = r.x + r.nx * off, z = r.z + r.nz * off;
        return paveable(x, z) && paveable(r.x, r.z) && !onOtherRoad(x, z, road.id);
      });
      for (const run of kerbRuns) out.push({ kind: 'kerb', rows: run, from: off - KERB / 2, to: off + KERB / 2, layer: 'edge' });
    }
  }
  return out;
}

/** Every footpath strip in town (on the patch layer). */
export function footpathStrips(): Strip[] {
  const out: Strip[] = [];
  for (const p of townFootpaths()) {
    const rows = ribbonRows(p.points, 1.5);
    for (const run of runsOf(rows, (r) => inTown(r.x, r.z))) {
      // The terrain paints a trail's 2 m cells dirt (feathered by a cell), so the surface reaches FOOTPATH_SKIRT past
      // the trail's edge to cover that border; lane houses stand over its outer metre.
      out.push({ kind: p.kind, rows: run, from: -p.width / 2 - FOOTPATH_SKIRT, to: p.width / 2 + FOOTPATH_SKIRT, layer: 'tint' });
    }
  }
  return out;
}

/** A plan's line / band patch as a strip. */
export function patchStrip(p: GroundPatch): Strip | null {
  const layer = p.accent ? 'area' : 'tint';
  if ('line' in p) return { kind: p.kind, rows: ribbonRows(p.line, 1.5), from: -p.width / 2, to: p.width / 2, layer };
  if ('band' in p) return { kind: p.kind, rows: ribbonRows(p.band, 1.5), from: p.from, to: p.to, layer };
  return null;
}

// ---- Fill to the fronts (R2-FX04, N1) ----------------------------------------------------------------------------------
// Where a building front looks onto bare lawn (a square's setts that stop short, a quay, a lane mouth), a flagstone band is
// laid from the front out to whatever is already laid, or FRONT_REACH metres at most. Pure geometry over the buildings and the
// patches: ground.ts lays the result, groundPlan.test.ts asserts it. Bands go on the patch layer ('tint') and never overlap
// another patch, footpath or band on it; they may run underneath a pavement or an accent (a higher layer) so no sliver of lawn
// is left at the seam.

/** How far in front of a building a flagstone band reaches at most (m): lawn within this distance of a front is covered. */
export const FRONT_REACH = 6;
/** How far beside a building's end a band reaches at most (m): a lane mouth's wedge, the strip beside a row's end. */
export const SIDE_REACH = 3;
/** The band's slices are about this wide (m). */
const SLICE = 1.2;
/** How many slices a front of this width is cut into. */
export const sliceCount = (width: number): number => Math.max(1, Math.round(width / SLICE));

/** A building as the fill sees it: its body front (centre, turn, body width and depth) and its whole footprint. */
export interface FrontBuilding { x: number; z: number; yaw: number; width: number; depth: number; fp: Footprint }

/** What covers a point: nothing, the patch layer ('tint'), a higher layer, or it is blocked (a building, the river, off the town). */
export type Cover = 0 | 1 | 2 | 3;

export function inPatch(p: GroundPatch, x: number, z: number): boolean {
  if ('rect' in p) {
    const { x: cx, z: cz, w, d } = p.rect;
    const yaw = p.rect.yaw ?? 0;
    const dx = x - cx, dz = z - cz, c = Math.cos(yaw), s = Math.sin(yaw);
    return Math.abs(dx * c - dz * s) <= w / 2 && Math.abs(dx * s + dz * c) <= d / 2;
  }
  if ('circle' in p) {
    const d = Math.hypot(x - p.circle.x, z - p.circle.z);
    return d <= p.circle.r && d >= (p.circle.r0 ?? 0);
  }
  const pts = 'line' in p ? p.line : p.band;
  let best = Infinity, side = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i];
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) { best = d; side = dz * (x - ax) - dx * (z - az) > 0 ? -1 : 1; }
  }
  if ('line' in p) return best <= p.width / 2;
  // band: positive offsets are the line's left, the side (dz, -dx) points to.
  const off = side * best;
  return off >= Math.min(p.from, p.to) && off <= Math.max(p.from, p.to);
}

/** A query for what is laid at a point (roads' pavements, footpaths, patches, buildings), built once per call. */
export function coverQuery(buildings: readonly FrontBuilding[], patches: GroundPatch[]): { at: (x: number, z: number, own: number) => Cover; add: (p: GroundPatch) => void } {
  const { roads, paths } = townLines();
  const HASH = 16;
  const keyOf = (x: number, z: number): string => `${Math.floor(x / HASH)},${Math.floor(z / HASH)}`;
  const hashed = new Map<string, number[]>();
  const add = (i: number, x0: number, x1: number, z0: number, z1: number): void => {
    for (let gx = Math.floor(x0 / HASH); gx <= Math.floor(x1 / HASH); gx++) {
      for (let gz = Math.floor(z0 / HASH); gz <= Math.floor(z1 / HASH); gz++) {
        const k = `${gx},${gz}`;
        const list = hashed.get(k);
        if (list) list.push(i); else hashed.set(k, [i]);
      }
    }
  };
  const boxOf = (p: GroundPatch): [number, number, number, number] => {
    if ('rect' in p) { const r = Math.hypot(p.rect.w, p.rect.d) / 2; return [p.rect.x - r, p.rect.x + r, p.rect.z - r, p.rect.z + r]; }
    if ('circle' in p) return [p.circle.x - p.circle.r, p.circle.x + p.circle.r, p.circle.z - p.circle.r, p.circle.z + p.circle.r];
    const pts = 'line' in p ? p.line : p.band;
    const m = 'line' in p ? p.width / 2 : Math.max(Math.abs(p.from), Math.abs(p.to));
    return [Math.min(...pts.map((q) => q[0])) - m, Math.max(...pts.map((q) => q[0])) + m, Math.min(...pts.map((q) => q[1])) - m, Math.max(...pts.map((q) => q[1])) + m];
  };
  patches.forEach((p, i) => add(i, ...boxOf(p)));
  const bldHash = new Map<string, number[]>();
  buildings.forEach((b, i) => {
    const r = Math.hypot(b.fp.w, b.fp.d) / 2;
    for (let gx = Math.floor((b.fp.x - r) / HASH); gx <= Math.floor((b.fp.x + r) / HASH); gx++) {
      for (let gz = Math.floor((b.fp.z - r) / HASH); gz <= Math.floor((b.fp.z + r) / HASH); gz++) {
        const k = `${gx},${gz}`;
        const l = bldHash.get(k);
        if (l) l.push(i); else bldHash.set(k, [i]);
      }
    }
  });
  const roadHash = new Map<string, { x: number; z: number; half: number }[]>();
  roads.forEach((s, i) => { if (i % 2 === 0) { const k = keyOf(s.x, s.z); const l = roadHash.get(k); if (l) l.push(s); else roadHash.set(k, [s]); } });
  const pathHash = new Map<string, { x: number; z: number; half: number }[]>();
  for (const s of paths) { const k = keyOf(s.x, s.z); const l = pathHash.get(k); if (l) l.push(s); else pathHash.set(k, [s]); }
  const near = (h: Map<string, { x: number; z: number; half: number }[]>, x: number, z: number, r: (half: number) => number): boolean => {
    const gx = Math.floor(x / HASH), gz = Math.floor(z / HASH);
    for (let a = gx - 1; a <= gx + 1; a++) for (let b = gz - 1; b <= gz + 1; b++) {
      const l = h.get(`${a},${b}`);
      if (l) for (const s of l) if (Math.hypot(s.x - x, s.z - z) <= r(s.half)) return true;
    }
    return false;
  };
  const at = (x: number, z: number, own: number): Cover => {
    if (!inTown(x, z) || thymesDist(x, z) < BRIDGE_KEEP || waterAt(x, z)) return 3;
    for (const i of bldHash.get(keyOf(x, z)) ?? []) {
      if (i !== own && footprintsOverlap(buildings[i].fp, { x, z, w: 0.02, d: 0.02, yaw: 0 })) return 3;
    }
    let hit: Cover = 0;
    if (near(roadHash, x, z, () => PAVE_OUTER)) hit = 2;
    for (const i of hashed.get(keyOf(x, z)) ?? []) {
      if (!inPatch(patches[i], x, z)) continue;
      if (patches[i].accent) hit = 2; else return 1;
    }
    if (near(pathHash, x, z, (half) => half + FOOTPATH_SKIRT)) return 1;
    return hit;
  };
  const addPatch = (p: GroundPatch): void => { patches.push(p); add(patches.length - 1, ...boxOf(p)); };
  return { at, add: addPatch };
}

/**
 * The flagstone bands that fill the lawn between building fronts and what is already laid. `patches` are the plans' ground
 * patches (not changed). Deterministic; each band is a plain `flags` rectangle patch, one per slice of a front.
 */
export function frontFillPatches(buildings: readonly FrontBuilding[], patches: readonly GroundPatch[]): GroundPatch[] {
  const all: GroundPatch[] = [...patches];
  const { at: cover, add: addPatch } = coverQuery(buildings, all);
  const out: GroundPatch[] = [];
  // The plain rectangles already on the patch layer (the plans' and the bands laid so far).
  const solids: { x: number; z: number; w: number; d: number; yaw: number }[] = [];
  for (const p of patches) if ('rect' in p && !p.accent) solids.push({ x: p.rect.x, z: p.rect.z, w: p.rect.w, d: p.rect.d, yaw: p.rect.yaw ?? 0 });
  /**
   * Bands along one face of a building: the face's centre (ox, oz), the way out (nx, nz; unit), the face's length `span` and how
   * far the bands may reach. The face is cut into slices; runs of slices of nearly the same reach become one band.
   */
  const face = (bi: number, ox: number, oz: number, nx: number, nz: number, span: number, maxReach: number): void => {
    const ax = nz, az = -nx; // along the face
    const yaw = Math.atan2(nx, nz);
    const n = sliceCount(span);
    const sw = span / n;
    const depths: number[] = [];
    for (let j = 0; j < n; j++) {
      const lx = -span / 2 + sw * (j + 0.5);
      // The shortest reach over the slice's two edges and its middle.
      let depth = maxReach;
      for (const off of [-sw / 2 + 0.05, 0, sw / 2 - 0.05]) {
        const at = (t: number): [number, number] => [ox + ax * (lx + off) + nx * t, oz + az * (lx + off) + nz * t];
        let prev = 0;
        let reach = maxReach;
        for (let t = 0.2; t <= maxReach + 1e-6; t += 0.4) {
          const [px, pz] = at(t);
          let c = cover(px, pz, bi);
          // At a slice's edges a neighbouring building only clips the band's corner (it lies under that building).
          if (c === 3 && off !== 0 && inTown(px, pz) && thymesDist(px, pz) >= BRIDGE_KEEP) c = 0;
          if (c === 0) { prev = t; continue; }
          // Refine the seam between the last bare sample and this covered one.
          let lo = prev, hi = t;
          for (let k = 0; k < 5; k++) { const mid = (lo + hi) / 2; const [mx, mz] = at(mid); if (cover(mx, mz, bi) === 0) lo = mid; else hi = mid; }
          reach = c === 2 ? (lo < 0.15 ? 0 : hi + 0.4) : Math.max(0, lo - 0.02);
          if (c === 2) { const [qx, qz] = at(reach); const q = cover(qx, qz, bi); if (q === 1 || q === 3) reach = Math.max(0, lo - 0.02); }
          break;
        }
        depth = Math.min(depth, reach);
      }
      depths.push(depth);
    }
    for (let j = 0; j < n;) {
      if (depths[j] < 0.2) { j++; continue; }
      let k = j + 1, lo = depths[j];
      while (k < n && depths[k] >= 0.2 && Math.abs(depths[k] - depths[j]) <= 0.3) { lo = Math.min(lo, depths[k]); k++; }
      const w = (k - j) * sw;
      const lx = -span / 2 + sw * j + w / 2;
      // A band never overlaps another plain rectangle on its layer: where it would, it is cut back to the corner.
      let d = lo;
      const make = (dd: number): Extract<GroundPatch, { rect: unknown }> => ({
        kind: 'flags',
        rect: { x: ox + ax * lx + nx * dd / 2, z: oz + az * lx + nz * dd / 2, w: w - 0.02, d: dd, yaw },
      });
      const clashes = (dd: number): boolean => {
        const r = make(dd).rect;
        const f: Footprint = { x: r.x, z: r.z, w: r.w - 0.1, d: r.d - 0.1, yaw };
        return solids.some((o) => Math.abs(o.x - r.x) < 12 && Math.abs(o.z - r.z) < 12 && footprintsOverlap(f, { x: o.x, z: o.z, w: o.w - 0.1, d: o.d - 0.1, yaw: o.yaw }));
      };
      while (d >= 0.2 && clashes(d)) d -= 0.4;
      if (d >= 0.2) {
        const patch = make(d);
        out.push(patch);
        addPatch(patch);
        const r = patch.rect;
        solids.push({ x: r.x, z: r.z, w: r.w, d: r.d, yaw: yaw });
      }
      j = k;
    }
  };
  buildings.forEach((b, bi) => {
    const ex: [number, number] = [Math.cos(b.yaw), -Math.sin(b.yaw)];
    const ez: [number, number] = [Math.sin(b.yaw), Math.cos(b.yaw)];
    face(bi, b.x + ez[0] * b.depth / 2, b.z + ez[1] * b.depth / 2, ez[0], ez[1], b.width, FRONT_REACH);
    // The two sides (a lane mouth's wedge, the strip beside a row's end): a shorter reach.
    face(bi, b.x + ex[0] * b.width / 2, b.z + ex[1] * b.width / 2, ex[0], ex[1], b.depth, SIDE_REACH);
    face(bi, b.x - ex[0] * b.width / 2, b.z - ex[1] * b.width / 2, -ex[0], -ex[1], b.depth, SIDE_REACH);
  });
  return out;
}
