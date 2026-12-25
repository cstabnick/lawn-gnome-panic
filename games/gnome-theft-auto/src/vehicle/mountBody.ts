// W5-4: the gnome's body against a vehicle's body while it gets in or out. Pure numbers, vehicle-local space (the vehicle
// root's: +x left, +z nose). The three-sphere body and the contact test are the generic kit (packages/procedural body.ts);
// the vehicle boxes are src/vehicle/vehicleBody.ts. mount.ts walks round the boxes and the climb re-solves a blocked body here.
import { bodySpheres, collideBoxes, DEFAULT_SKIN, resolveContacts, type Box, type Sphere } from '@lawn/procedural';
import type { VehicleSpec } from '../types';
import { seatPos } from './seats';

/** The gnome's own sizes for the proxy: hips 0.3 above the feet, chest 0.25 and head 0.3 above the one below; radii hips, chest, head. */
export const PROXY = { hipsHeight: 0.3, chestLen: 0.25, headLen: 0.3, radii: [0.16, 0.18, 0.17] as [number, number, number] } as const;

/** How the body is held: upright, a crouch (a duck under a lintel), a crawl (hands and knees, chest pitched forward). `posture` is the share of full height. */
export type PostureName = 'upright' | 'crouch' | 'crawl';
export interface PostureDef { name: PostureName; posture: number; lift: number; chest: number; head: number }
export const POSTURES: readonly PostureDef[] = [
  { name: 'upright', posture: 1, lift: 0, chest: 0, head: 0 },
  { name: 'crouch', posture: 0.6, lift: -0.1, chest: 0.65, head: -0.35 },
  { name: 'crawl', posture: 0.35, lift: -0.17, chest: 1.3, head: -0.7 },
];
export const POSTURE_BY_NAME: Record<PostureName, PostureDef> = { upright: POSTURES[0], crouch: POSTURES[1], crawl: POSTURES[2] };

/** A penetration up to this deep is brushing, not contact (the skin of the generic kit). */
export const SKIN = DEFAULT_SKIN;

/** The gnome's body in vehicle-local space: feet-level origin `at` (the hips are 0.3 above it, less the posture's lift), facing `yaw` (local). */
export function gnomeSpheres(at: readonly [number, number, number], yaw: number, p: PostureDef = POSTURES[0]): Sphere[] {
  return bodySpheres(
    { chest: [p.chest, 0, 0], head: [p.head, 0, 0], lift: p.lift },
    { ...PROXY, radii: [...PROXY.radii], at: [at[0], at[1], at[2]], yaw },
  );
}

/**
 * Contacts deeper than the skin: the sphere is shrunk by the skin, so brushing a sill or a door edge is free and only a
 * real push into the body counts. `skipHead` leaves the head out (a closed cabin lets it pass the roof line, as the model does).
 */
export function bodyContacts(spheres: readonly Sphere[], boxes: readonly Box[], skin = SKIN, skipHead = false): { sphere: number; depth: number }[] {
  const s = spheres.slice(0, skipHead ? 2 : 3).map((x) => ({ c: x.c, r: Math.max(0.01, x.r - skin) }));
  return collideBoxes(s, boxes).map((c) => ({ sphere: c.sphere, depth: c.depth }));
}

/** Worst depth (m) of the body past the skin into the boxes; 0 when clear. */
export function worstPenetration(spheres: readonly Sphere[], boxes: readonly Box[], skin = SKIN, skipHead = false): number {
  return bodyContacts(spheres, boxes, skin, skipHead).reduce((m, c) => Math.max(m, c.depth), 0);
}

/** The head may pass the roof line of a closed cabin once the hips are over the seat, as the seated model does (see vehicleBody.ts SEAT_HEADROOM). */
export function headPasses(spec: VehicleSpec, hips: readonly number[], seat = 0): boolean {
  if (spec.openTop !== false) return false;
  const s = seatPos(spec, seat);
  return Math.abs(hips[0] - s[0]) <= 0.45 && Math.abs(hips[2] - s[2]) <= 0.55;
}

// ---- The walk round ---------------------------------------------------------------------------------------------------
/** How far the walking gnome keeps from a box (its own width plus a standoff). */
export const WALK_CLEAR = 0.3;
const CELL = 0.2;

export interface P2 { x: number; z: number }

/**
 * A 2D path on the vehicle's footprint from `from` to `goal` (vehicle-local x, z) that goes round the body, never nearer a
 * box than WALK_CLEAR (except at the two ends, which may stand close). Returns the waypoints after `from`, ending at `goal`.
 * A grid search over the inflated footprints of the boxes in the gnome's way, then the corners that are not needed cut away.
 */
export function walkRoute(boxes: readonly Box[], from: P2, goal: P2): P2[] {
  const solid = boxes.filter((b) => b.min[1] < 1.0 && b.max[1] > 0.1);
  if (solid.length === 0) return [goal];
  let x0 = Math.min(from.x, goal.x), x1 = Math.max(from.x, goal.x), z0 = Math.min(from.z, goal.z), z1 = Math.max(from.z, goal.z);
  for (const b of solid) { x0 = Math.min(x0, b.min[0]); x1 = Math.max(x1, b.max[0]); z0 = Math.min(z0, b.min[2]); z1 = Math.max(z1, b.max[2]); }
  x0 -= 1.5; z0 -= 1.5; x1 += 1.5; z1 += 1.5;
  const nx = Math.ceil((x1 - x0) / CELL) + 1, nz = Math.ceil((z1 - z0) / CELL) + 1;
  const blocked = new Uint8Array(nx * nz);
  const cx = (i: number): number => x0 + i * CELL, cz = (j: number): number => z0 + j * CELL;
  for (const b of solid) {
    const i0 = Math.max(0, Math.floor((b.min[0] - WALK_CLEAR - x0) / CELL)), i1 = Math.min(nx - 1, Math.ceil((b.max[0] + WALK_CLEAR - x0) / CELL));
    const j0 = Math.max(0, Math.floor((b.min[2] - WALK_CLEAR - z0) / CELL)), j1 = Math.min(nz - 1, Math.ceil((b.max[2] + WALK_CLEAR - z0) / CELL));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      if (cx(i) > b.min[0] - WALK_CLEAR && cx(i) < b.max[0] + WALK_CLEAR && cz(j) > b.min[2] - WALK_CLEAR && cz(j) < b.max[2] + WALK_CLEAR) blocked[i * nz + j] = 1;
    }
  }
  // The two ends may stand close to the body: open a hole round each so the path can leave and arrive.
  const hole = (p: P2): void => {
    const ci = Math.round((p.x - x0) / CELL), cj = Math.round((p.z - z0) / CELL);
    for (let i = ci - 2; i <= ci + 2; i++) for (let j = cj - 2; j <= cj + 2; j++) if (i >= 0 && j >= 0 && i < nx && j < nz) blocked[i * nz + j] = 0;
  };
  hole(from); hole(goal);
  const free = (p: P2): boolean => {
    const i = Math.round((p.x - x0) / CELL), j = Math.round((p.z - z0) / CELL);
    return i >= 0 && j >= 0 && i < nx && j < nz && !blocked[i * nz + j];
  };
  const clear = (a: P2, b: P2): boolean => {
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (CELL * 0.5)));
    for (let k = 0; k <= n; k++) if (!free({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n })) return false;
    return true;
  };
  if (clear(from, goal)) return [goal];

  // A*: 8 neighbours, octile distance.
  const si = Math.round((from.x - x0) / CELL), sj = Math.round((from.z - z0) / CELL);
  const gi = Math.round((goal.x - x0) / CELL), gj = Math.round((goal.z - z0) / CELL);
  const key = (i: number, j: number): number => i * nz + j;
  const g = new Float32Array(nx * nz).fill(Infinity);
  const prev = new Int32Array(nx * nz).fill(-1);
  const done = new Uint8Array(nx * nz);
  const h = (i: number, j: number): number => { const dx = Math.abs(i - gi), dz = Math.abs(j - gj); return Math.max(dx, dz) + 0.4142 * Math.min(dx, dz); };
  const heap: { f: number; k: number }[] = [];
  const push = (f: number, k: number): void => {
    heap.push({ f, k });
    for (let c = heap.length - 1; c > 0;) { const p = (c - 1) >> 1; if (heap[p].f <= heap[c].f) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; }
  };
  const pop = (): number => {
    const top = heap[0], last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      for (let c = 0; ;) {
        let m = c; const l = 2 * c + 1, r = l + 1;
        if (l < heap.length && heap[l].f < heap[m].f) m = l;
        if (r < heap.length && heap[r].f < heap[m].f) m = r;
        if (m === c) break;
        [heap[m], heap[c]] = [heap[c], heap[m]]; c = m;
      }
    }
    return top.k;
  };
  g[key(si, sj)] = 0;
  push(h(si, sj), key(si, sj));
  let found = false;
  while (heap.length > 0) {
    const k = pop();
    if (done[k]) continue;
    done[k] = 1;
    const i = Math.floor(k / nz), j = k % nz;
    if (i === gi && j === gj) { found = true; break; }
    for (let di = -1; di <= 1; di++) for (let dj = -1; dj <= 1; dj++) {
      if (!di && !dj) continue;
      const ni = i + di, nj = j + dj;
      if (ni < 0 || nj < 0 || ni >= nx || nj >= nz || blocked[key(ni, nj)] || done[key(ni, nj)]) continue;
      if (di && dj && (blocked[key(i + di, j)] || blocked[key(i, j + dj)])) continue;
      const ng = g[k] + (di && dj ? 1.4142 : 1);
      if (ng < g[key(ni, nj)]) { g[key(ni, nj)] = ng; prev[key(ni, nj)] = k; push(ng + h(ni, nj), key(ni, nj)); }
    }
  }
  if (!found) return [goal];
  const cells: P2[] = [];
  for (let k = key(gi, gj); k >= 0 && k !== key(si, sj); k = prev[k]) cells.push({ x: cx(Math.floor(k / nz)), z: cz(k % nz) });
  cells.reverse();
  if (cells.length === 0) return [goal];
  cells[cells.length - 1] = goal;
  // String pulling: from each point go as far along the path as a straight, clear line allows.
  const out: P2[] = [];
  let at = from;
  for (let k = 0; k < cells.length;) {
    let far = k;
    for (let m = cells.length - 1; m > k; m--) if (clear(at, cells[m])) { far = m; break; }
    out.push(cells[far]);
    at = cells[far];
    k = far + 1;
  }
  return out;
}

// ---- The climb: re-solving a blocked body ----------------------------------------------------------------------------------
type V3 = [number, number, number];

/** What the solver remembers between frames: the posture, how far it moved the hips off the plan, and how long the posture has held. */
export interface BodyState { posture: PostureName; off: V3; hold: number }
export const newBodyState = (): BodyState => ({ posture: 'upright', off: [0, 0, 0], hold: 1 });

/** Offsets tried, in the climb's own frame: up (over a sill), back out along the route (away from the seat), and to a side. Cheapest first. */
const UP = [0, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.65, 0.8, 1.0, 1.25, -0.1, -0.2, -0.3, -0.4];
const BACK = [0, 0.1, 0.2, 0.3, 0.5];
const SIDE = [0, 0.1, -0.1, 0.2, -0.2, 0.35, -0.35];
const NONE = [0];
/** Kinds with a bar over the rim (pot-rod, snail-coach): the way over it is a lift, met on the way up and closed no faster than the body moves (W5-6). */
export const BAR_KINDS: ReadonlySet<string> = new Set(['pot-rod', 'snail-coach']);
/** Of those, the kinds whose lookahead asks for the lift alone: no back-off is cheaper than it, the bar is only passed over. */
/** Kinds whose door gap is beside the straight line from the seat: the hips swing this far along vehicle z (m) over this distance from the seat (m). */
export const DOOR_SWING: Partial<Record<string, { z: number; span: number }>> = { 'snail-coach': { z: 0.3, span: 0.5 } };
export const LIFT_KINDS: ReadonlySet<string> = new Set(['pot-rod']);
const PENALTY: Record<PostureName, number> = { upright: 0, crouch: 0.12, crawl: 0.3 };
const ORDER: PostureName[] = ['upright', 'crouch', 'crawl'];
/** A posture may not stand up again until it has held this long (s), so the body does not flicker between a crawl and a crouch. */
export const POSTURE_HOLD = 0.25;

/**
 * The body for one frame of a climb. `hips` is where the plan wants the hips (vehicle-local), `yaw` the way the gnome faces,
 * (dirX, dirZ) the route's horizontal unit direction towards the seat. The cheapest clear choice of posture and offset is
 * taken, close to the last frame's so the body moves smoothly; if nothing is clear the hips snap to the nearest of
 * `fallback` (resolveContacts), in a crawl. Never returns a body that is inside a box, unless even the fallback is.
 */
export function solveBody(spec: VehicleSpec, boxes: readonly Box[], hips: readonly number[], yaw: number, dirX: number, dirZ: number, st: BodyState, dt: number, seat: number, fallback: readonly V3[], remain = Infinity, minUp = 0, liftOnly = false): { hips: V3; posture: PostureName } {
  st.hold += dt;
  const clearAt = (o: readonly number[], p: PostureDef): boolean => {
    const h = [hips[0] + o[0], hips[1] + o[1], hips[2] + o[2]];
    return worstPenetration(gnomeSpheres([h[0], h[1] - PROXY.hipsHeight, h[2]], yaw, p), boxes, SKIN, headPasses(spec, h, seat)) === 0;
  };
  const prevIdx = ORDER.indexOf(st.posture);
  const locked = st.hold < POSTURE_HOLD;
  const best = (allowLower: boolean): { cost: number; p: PostureName; o: V3 } | null => {
    let pick: { cost: number; p: PostureName; o: V3 } | null = null;
    for (let pi = 0; pi < ORDER.length; pi++) {
      if (!allowLower && locked && pi < prevIdx) continue;
      const def = POSTURE_BY_NAME[ORDER[pi]];
      for (const dy0 of UP) for (const du of liftOnly ? NONE : BACK) for (const lat of liftOnly ? NONE : SIDE) {
        // `minUp` is the lift the climb's lookahead says is coming: the hips are already that high, so a sill is met on the way up.
        const dy = Math.max(dy0, minUp);
        const o: V3 = [-dirX * du + dirZ * lat, dy, -dirZ * du - dirX * lat];
        // Backing off the route is stalling and a side step is a detour: both cost more than a lift over a sill or a duck.
        const cost = (dy < 0 ? -1.5 * dy : dy) + 2.5 * du + 1.5 * Math.abs(lat) + PENALTY[ORDER[pi]] + 0.3 * Math.hypot(o[0] - st.off[0], o[1] - st.off[1], o[2] - st.off[2]) + (pi !== prevIdx ? 0.1 : 0);
        if (pick && cost >= pick.cost) continue;
        if (clearAt(o, def)) pick = { cost, p: ORDER[pi], o };
      }
    }
    return pick;
  };
  const pick = best(false) ?? best(true);
  if (pick) {
    // The offset moves at a body's pace (1.5 m/s), not in a jump: from last frame's offset, the clear neighbour nearest the choice
    // is taken. Only when no neighbour is clear (the way is shut) does the body snap to the clear choice.
    if (dt > 0) {
      const maxStep = 1.5 * dt;
      const dist = (o: readonly number[]): number => Math.hypot(o[0] - pick.o[0], o[1] - pick.o[1], o[2] - pick.o[2]);
      if (dist(st.off) > maxStep * 1.01) {
        let near: V3 | null = null, nd = Infinity;
        for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const c of [-1, 0, 1]) {
          const o: V3 = [st.off[0] + a * maxStep, st.off[1] + b * maxStep, st.off[2] + c * maxStep];
          const d = dist(o);
          if (d < nd && clearAt(o, POSTURE_BY_NAME[pick.p])) { near = o; nd = d; }
        }
        if (near) pick.o = near;
      }
    }
    // The body is back on the plan by the time it is over the seat: the offset closes to nothing in the last moments.
    const olen = Math.hypot(pick.o[0], pick.o[1], pick.o[2]);
    // A kind with a bar over its rim (W5-6) closes the lift no faster than the body can move, not at the 2.5 m/s the end of the climb asks.
    const slow = dt > 0 && BAR_KINDS.has(spec.kind) ? Math.hypot(st.off[0], st.off[1], st.off[2]) - 1.5 * dt : 0;
    const reach = Math.max(2.5 * Math.max(0, remain), slow);
    if (olen > reach) {
      const k = reach / olen;
      const o: V3 = [pick.o[0] * k, pick.o[1] * k, pick.o[2] * k];
      if (clearAt(o, POSTURE_BY_NAME[pick.p])) pick.o = o;
    }
    if (pick.p !== st.posture) st.hold = 0;
    st.posture = pick.p;
    st.off = pick.o;
    return { hips: [hips[0] + pick.o[0], hips[1] + pick.o[1], hips[2] + pick.o[2]], posture: pick.p };
  }
  // Nothing near the plan is clear: re-solve to the nearest free point (the seat, or where the climb began), in the lowest posture it needs.
  const at: V3 = [hips[0], hips[1], hips[2]];
  const blocked = [{ sphere: 0, box: 0, depth: 1, normal: [0, 1, 0] as V3 }];
  const spots = fallback.slice();
  let free: V3 = at, posture: PostureName = 'crawl';
  while (spots.length > 0) {
    const [spot] = resolveContacts([at], blocked, spots);
    spots.splice(spots.findIndex((s) => s[0] === spot[0] && s[1] === spot[1] && s[2] === spot[2]), 1);
    const p = ORDER.find((n) => worstPenetration(gnomeSpheres([spot[0], spot[1] - PROXY.hipsHeight, spot[2]], yaw, POSTURE_BY_NAME[n]), boxes, SKIN, headPasses(spec, spot, seat)) === 0);
    if (p) { free = spot; posture = p; break; }
  }
  if (posture !== st.posture) st.hold = 0;
  st.posture = posture;
  st.off = [free[0] - at[0], free[1] - at[1], free[2] - at[2]];
  return { hips: free, posture };
}

/** The pace of a body on hands and knees (m/s). */
export const CRAWL_SPEED = 0.4;
