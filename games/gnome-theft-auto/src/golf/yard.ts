// The neighbour's yard round Hedgeworth Links (E15 A6): the Tall-One board fence with the Kicked Board and the Members'
// Gate, hedge walls and arches, tall grass (mowable: flora draws it, no collider) and giant plants (soft: no collider,
// the runtime slows and rustles inside them). planYard is pure (placements, colliders, soft spots); buildYard draws it.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import { mulberry32 } from '@lawn/level';
import { buildPrefab, getPrefab, type StaticPrefabPlacement } from '@lawn/prefabs';
import { buildStaticCells, registerCull } from '../engine/cull';
import { addMowablePlants } from '../flora/harvest';
import { prefabBox, textPlate } from '../homes/pieces';
import { heightAt } from '../terrain/terrain';
import type { Box } from '../types';
import {
  ARCH_GAP, CART_SHELTER, CLUBHOUSE, FENCE_H, FENCE_INSET, HEDGES, HEDGE_ARCHES, HEDGE_H, HOLES, KICKED_BOARD,
  LOST_BALLS, MAZE_H, MAZE_HEDGES, MEMBERS_GATE, MOLEHILLS, OLD_FENCE, POTTING_SHED, PRO_COTTAGE, SHED, TERRACE, TURN_GATE, YARD,
  distToLine, inPlay, inYard,
} from './types';

export interface YardScenery {
  /** Every collider except the Kicked Board's (fence, gate, hedges). */
  boxes: Box[];
  /** The Kicked Board's collider while it stands; the runtime splices it out of world.boxes when it breaks. */
  boardBox: Box;
  /** Show the board broken (planks on the ground, the gap). Idempotent. */
  breakBoard(): void;
  /** Giant plants you can drive through (no collider): the runtime slows and rustles inside them. */
  soft: readonly { x: number; z: number; r: number }[];
  update(dt: number, t: number): void;
}

type Place = StaticPrefabPlacement;
type Has = (id: string) => boolean;

/** What the yard is made of, before anything is drawn. */
export interface YardPlan {
  fence: Place[];
  kickedPanels: Place[];
  planks: Place[];
  hedges: Place[];
  arches: Place[];
  /** The Turn Gate (open, in the old south fence). */
  gates: Place[];
  grass: Place[];
  giants: Place[];
  sprinklers: Place[];
  boxes: Box[];
  boardBox: Box;
  /** Colliders that stand on play on purpose (maze walls, the maze arch, the Turn Gate's posts); also in `boxes`. */
  deliberate: Box[];
  soft: { x: number; z: number; r: number }[];
}

const HALF_PI = Math.PI / 2;
const FENCE_T = 0.4;
const SINK = 0.02;
const g = (x: number, z: number): number => heightAt(x, z);

/** Local bounds of a prefab, or a stand-in when it is not in the catalogue yet. */
function dims(id: string, has: Has, fb: { w: number; h: number; d: number }): { w: number; h: number; d: number; front: number } {
  if (!has(id) || !getPrefab(id)) return { ...fb, front: fb.d / 2 };
  const b = prefabBox(id);
  return { w: b.max.x - b.min.x, h: b.max.y, d: b.max.z - b.min.z, front: b.max.z };
}

function yawAlong(dx: number, dz: number): number {
  return Math.atan2(-dz, dx);
}

/** Colliders along a straight run: one AABB when it is axis-aligned, else a chain of small squares. */
function runBoxes(ax: number, az: number, bx: number, bz: number, thick: number, top: number): Box[] {
  const dx = bx - ax, dz = bz - az;
  const len = Math.hypot(dx, dz);
  if (len < 0.01) return [];
  const half = thick / 2;
  if (Math.abs(dz) < 0.01 || Math.abs(dx) < 0.01) {
    return [{ minX: Math.min(ax, bx) - (Math.abs(dz) < 0.01 ? 0 : half), maxX: Math.max(ax, bx) + (Math.abs(dz) < 0.01 ? 0 : half),
      minZ: Math.min(az, bz) - (Math.abs(dx) < 0.01 ? 0 : half), maxZ: Math.max(az, bz) + (Math.abs(dx) < 0.01 ? 0 : half), h: top }];
  }
  const out: Box[] = [];
  const sq = Math.min(half, 0.95);
  const n = Math.max(1, Math.ceil(len / 1.5));
  for (let i = 0; i <= n; i++) {
    const x = ax + (dx * i) / n, z = az + (dz * i) / n;
    out.push({ minX: x - sq, maxX: x + sq, minZ: z - sq, maxZ: z + sq, h: top });
  }
  return out;
}

export function planYard(has: Has): YardPlan {
  const plan: YardPlan = {
    fence: [], kickedPanels: [], planks: [], hedges: [], arches: [], gates: [], grass: [], giants: [], sprinklers: [],
    boxes: [], boardBox: { minX: 0, maxX: 0, minZ: 0, maxZ: 0, h: 0 }, deliberate: [], soft: [],
  };
  const rnd = mulberry32(0x6e4ed6);
  const top = (x: number, z: number, h: number): number => g(x, z) + h;

  // ---- Fence: panels end to end, faces out, colliders one per straight run -------------------------------------------
  const fx0 = YARD.minX + FENCE_INSET, fx1 = YARD.maxX - FENCE_INSET;
  const fz0 = YARD.minZ + FENCE_INSET, fz1 = YARD.maxZ - FENCE_INSET;
  const panel = dims('board-fence-panel', has, { w: 2, h: FENCE_H, d: 0.2 });
  const fenceRun = (ax: number, az: number, bx: number, bz: number, yaw: number): void => {
    const len = Math.hypot(bx - ax, bz - az);
    if (len < 0.5) return;
    const n = Math.max(1, Math.round(len / panel.w));
    const s = len / n / panel.w;
    for (let i = 0; i < n; i++) {
      const f = (i + 0.5) / n;
      const x = ax + (bx - ax) * f, z = az + (bz - az) * f;
      if (has('board-fence-panel')) plan.fence.push({ id: 'board-fence-panel', x, y: g(x, z) - SINK, z, yaw, scale: s });
    }
    plan.boxes.push(...runBoxes(ax, az, bx, bz, FENCE_T, top((ax + bx) / 2, (az + bz) / 2, FENCE_H)));
  };
  fenceRun(fx0, fz0, fx1, fz0, Math.PI);          // north: faces -z
  fenceRun(fx0, fz1, fx1, fz1, 0);                // south: faces +z
  fenceRun(fx0, fz0 + 1, fx0, fz1 - 1, -HALF_PI); // west: faces -x
  const kb = { lo: KICKED_BOARD.z - KICKED_BOARD.half, hi: KICKED_BOARD.z + KICKED_BOARD.half };
  const mg = { lo: MEMBERS_GATE.z - MEMBERS_GATE.half, hi: MEMBERS_GATE.z + MEMBERS_GATE.half };
  fenceRun(fx1, fz0 + 1, fx1, mg.lo, HALF_PI);    // east: faces +x, three runs round the two gaps
  fenceRun(fx1, mg.hi, fx1, kb.lo, HALF_PI);
  fenceRun(fx1, kb.hi, fx1, fz1 - 1, HALF_PI);
  // The old south fence (E32): across the yard at OLD_FENCE.z, faces +z (the Bottom Garden), one opening: the Turn Gate.
  const tg = { lo: TURN_GATE.x - TURN_GATE.half, hi: TURN_GATE.x + TURN_GATE.half };
  fenceRun(fx0, OLD_FENCE.z, tg.lo, OLD_FENCE.z, 0);
  fenceRun(tg.hi, OLD_FENCE.z, fx1, OLD_FENCE.z, 0);
  if (has('turn-gate')) plan.gates.push({ id: 'turn-gate', x: TURN_GATE.x, y: g(TURN_GATE.x, OLD_FENCE.z) - SINK, z: OLD_FENCE.z, yaw: 0 });
  // No collider across the opening (gnomes and carts drive through); only the two posts.
  for (const sgn of [-1, 1]) {
    const px = TURN_GATE.x + 3.1 * sgn;
    const post = { minX: px - 0.15, maxX: px + 0.15, minZ: OLD_FENCE.z - 0.15, maxZ: OLD_FENCE.z + 0.15, h: top(px, OLD_FENCE.z, 2.2) };
    plan.boxes.push(post);
    plan.deliberate.push(post);
  }

  // The Kicked Board: two panels and the one collider across its gap.
  const kw = KICKED_BOARD.half;
  for (const dz of [-kw / 2, kw / 2]) {
    const z = KICKED_BOARD.z + dz;
    if (has('kicked-board-panel')) plan.kickedPanels.push({ id: 'kicked-board-panel', x: fx1, y: g(fx1, z) - SINK, z, yaw: HALF_PI });
  }
  plan.boardBox = { minX: fx1 - FENCE_T / 2, maxX: fx1 + FENCE_T / 2, minZ: kb.lo, maxZ: kb.hi, h: top(fx1, KICKED_BOARD.z, FENCE_H) };
  // Plank piles, just inside and just outside the gap.
  for (const [dx, dz, yaw] of [[-2.2, 0.4, 0.3], [2.2, -0.5, -0.4]] as const) {
    const x = fx1 + dx, z = KICKED_BOARD.z + dz;
    if (has('fence-plank-pile')) plan.planks.push({ id: 'fence-plank-pile', x, y: g(x, z), z, yaw });
  }

  // The Members' Gate: in its gap, solid.
  if (has('members-gate')) plan.fence.push({ id: 'members-gate', x: fx1, y: g(fx1, MEMBERS_GATE.z) - SINK, z: MEMBERS_GATE.z, yaw: HALF_PI });
  plan.boxes.push({ minX: fx1 - 0.3, maxX: fx1 + 0.3, minZ: mg.lo, maxZ: mg.hi, h: top(fx1, MEMBERS_GATE.z, FENCE_H) });

  // ---- Hedge walls and arches ---------------------------------------------------------------------------------------
  // A tall thin wall (about 1.2 m deep), or the old hedgerow when the catalogue lacks it.
  const hedgeId = has('hedge-wall') ? 'hedge-wall' : 'hedgerow';
  const hedge = dims(hedgeId, has, hedgeId === 'hedge-wall' ? { w: 4, h: 3.2, d: 1.2 } : { w: 4, h: 1.15, d: 1 });
  /** Hedge pieces along a line, gaps (distance along, half width) left open, pieces skipped where `keep` is false. */
  const hedgeLine = (a: readonly [number, number], b: readonly [number, number], gaps: { t: number; half: number }[],
    height: number, keep: (x: number, z: number) => boolean): number => {
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const L = Math.hypot(dx, dz);
    const ux = dx / L, uz = dz / L;
    const yaw = yawAlong(ux, uz);
    const s0 = height / hedge.h;
    const edges: [number, number][] = [];
    let at = 0;
    for (const gp of [...gaps].sort((p, q) => p.t - q.t)) {
      if (gp.t - gp.half > at) edges.push([at, gp.t - gp.half]);
      at = gp.t + gp.half;
    }
    if (at < L) edges.push([at, L]);
    let count = 0;
    for (const [s, e] of edges) {
      const len = e - s;
      if (len < 1.5) continue;
      const n = Math.max(1, Math.round(len / (hedge.w * s0)));
      const sc = len / n / hedge.w;
      let runStart = -1;
      let runEnd = -1;
      const flush = (): void => {
        if (runStart < 0) return;
        const ax = a[0] + ux * runStart, az = a[1] + uz * runStart, bx = a[0] + ux * runEnd, bz = a[1] + uz * runEnd;
        plan.boxes.push(...runBoxes(ax, az, bx, bz, hedge.d * sc * 0.9, top(ax, az, height)));
        runStart = -1;
      };
      for (let i = 0; i < n; i++) {
        const t0 = s + (len * i) / n, t1 = s + (len * (i + 1)) / n, tc = (t0 + t1) / 2;
        const x = a[0] + ux * tc, z = a[1] + uz * tc;
        const ok = keep(x, z) && keep(a[0] + ux * t0, a[1] + uz * t0) && keep(a[0] + ux * t1, a[1] + uz * t1);
        if (!ok) { flush(); continue; }
        if (has(hedgeId)) plan.hedges.push({ id: hedgeId, x, y: g(x, z) - SINK, z, yaw, scale: sc });
        count++;
        if (runStart < 0) runStart = t0;
        runEnd = t1;
      }
      flush();
    }
    return count;
  };

  const sA = ARCH_GAP / 4;
  for (const h of HEDGES) {
    const dx = h.b[0] - h.a[0], dz = h.b[1] - h.a[1];
    const L = Math.hypot(dx, dz);
    const gaps: { t: number; half: number }[] = [];
    for (const ar of HEDGE_ARCHES) {
      const t = ((ar.x - h.a[0]) * dx + (ar.z - h.a[1]) * dz) / L;
      const perp = Math.abs(((ar.x - h.a[0]) * dz - (ar.z - h.a[1]) * dx) / L);
      if (perp > 1 || t < 0 || t > L) continue;
      gaps.push({ t, half: ARCH_GAP / 2 });
      if (has('hedge-arch')) plan.arches.push({ id: 'hedge-arch', x: ar.x, y: g(ar.x, ar.z) - SINK, z: ar.z, yaw: ar.yaw, scale: sA });
      // The arch's two legs are solid; the opening between them stays clear.
      for (const sgn of [-1, 1]) {
        const lx = ar.x + Math.cos(ar.yaw) * 1.45 * sA * sgn, lz = ar.z - Math.sin(ar.yaw) * 1.45 * sA * sgn;
        plan.boxes.push({ minX: lx - 0.65, maxX: lx + 0.65, minZ: lz - 0.65, maxZ: lz + 0.65, h: top(lx, lz, HEDGE_H) });
      }
    }
    hedgeLine(h.a, h.b, gaps, HEDGE_H, () => true);
  }
  // The maze on hole 5: every wall solid, the ways through are where the walls end; its entrance is a hedge arch.
  const mazeFrom = plan.boxes.length;
  for (const m of MAZE_HEDGES) hedgeLine(m.a, m.b, [], MAZE_H, () => true);
  const MAZE_ARCH = { x: -1318, z: 857, yaw: 0 };
  if (has('hedge-arch')) plan.arches.push({ id: 'hedge-arch', x: MAZE_ARCH.x, y: g(MAZE_ARCH.x, MAZE_ARCH.z) - SINK, z: MAZE_ARCH.z, yaw: MAZE_ARCH.yaw, scale: sA });
  for (const sgn of [-1, 1]) {
    const lx = MAZE_ARCH.x + Math.cos(MAZE_ARCH.yaw) * 1.45 * sA * sgn, lz = MAZE_ARCH.z - Math.sin(MAZE_ARCH.yaw) * 1.45 * sA * sgn;
    plan.boxes.push({ minX: lx - 0.65, maxX: lx + 0.65, minZ: lz - 0.65, maxZ: lz + 0.65, h: top(lx, lz, HEDGE_H) });
  }
  plan.deliberate.push(...plan.boxes.slice(mazeFrom));
  // A lower hedge band 2 m inside the fence on the north, west and south sides, broken where a cart path comes close.
  const bx0 = fx0 + 2, bx1 = fx1 - 2, bz0 = fz0 + 2, bz1 = fz1 - 2;
  const offPlay = (x: number, z: number): boolean => !inPlay(x, z, 2) && !nearBuilding(x, z, 3);
  hedgeLine([bx0, bz0], [bx1, bz0], [], 3.4, offPlay);   // lower band: the same wall, 3.4 m on the north and west sides
  hedgeLine([bx0, bz1], [bx1, bz1], [], 2.4, offPlay);   // and 2.4 m on the south one
  hedgeLine([bx0, bz0 + 4], [bx0, bz1 - 4], [], 3.4, offPlay);

  // ---- Tall grass (mowable: handed to flora, no collider) -------------------------------------------------------------
  const clear = (x: number, z: number, m: number): boolean => {
    if (nearBuilding(x, z, m + 3) || nearTerrace(x, z, m + 3)) return false;
    for (const l of [...LOST_BALLS, ...MOLEHILLS]) if (Math.hypot(x - l.x, z - l.z) < m + 3) return false;
    for (const h of HOLES) if (Math.max(Math.abs(x - h.tee.x), Math.abs(z - h.tee.z)) < 2.5 + m + 3) return false;
    return true;
  };
  const nearHedge = nearHedgeLine;
  const mounds = planMounds();
  /** Where a plant stands: the ground, and a mound's dome if it sits on one. */
  const gy = (x: number, z: number): number => {
    let m = 0;
    for (const o of mounds) m = Math.max(m, moundLift(o, x, z));
    return g(x, z) + m;
  };
  /** Distance from the nearest fairway edge. */
  const fairEdge = (x: number, z: number): number => {
    let d = Infinity;
    for (const h of HOLES) d = Math.min(d, distToLine(h.path, x, z).dist - h.fairwayWidth / 2);
    return d;
  };
  const bandOk = (x: number, z: number): boolean => {
    if (!inYard(x, z, 5) || inPlay(x, z, 1) || inTeeLine(x, z, 1) || !clear(x, z, 0) || nearHedge(x, z, 3.5)) return false;
    const d = fairEdge(x, z);
    return d >= 4 && d <= 14;
  };
  // Base-less grasses only (the reed-bed's soil base made brown ovals): small near the fairway, taller out in the rough.
  /** f: 0 at the fairway side of the band, 1 far out. */
  const addGrass = (x: number, z: number, f: number): void => {
    if (!has('ornamental-grass')) return;
    const r = rnd();
    let id = 'ornamental-grass', lo = 0.9, span = 0.6;
    if (f >= 0.3 && r > 0.45) {
      if (r < 0.78 && has('seed-head-grass')) { id = 'seed-head-grass'; lo = 0.9; span = 0.7; }
      else if (r >= 0.78 && has('giant-grass-blade')) { id = 'giant-grass-blade'; lo = 0.7; span = 0.4; }
    } else if (f < 0.3 && r > 0.85 && has('seed-head-grass')) { id = 'seed-head-grass'; lo = 0.9; span = 0.3; }
    const sc = lo + span * Math.min(1, f + (rnd() - 0.5) * 0.4) * (0.6 + rnd() * 0.4);
    plan.grass.push({ id, x, y: gy(x, z), z, yaw: rnd() * Math.PI * 2, scale: sc });
  };
  for (let x = YARD.minX + 6; x < YARD.maxX - 6; x += 2.5) {
    for (let z = YARD.minZ + 6; z < YARD.maxZ - 6; z += 2.5) {
      const jx = x + (rnd() - 0.5) * 1.8, jz = z + (rnd() - 0.5) * 1.8;
      if (!bandOk(jx, jz)) continue;
      const f = Math.min(1, Math.max(0, (fairEdge(jx, jz) - 4) / 8));
      if (rnd() < 0.1 + 0.5 * f) addGrass(jx, jz, f);
    }
  }
  // Round the far side of each green only: the side facing the tee stays open.
  for (const h of HOLES) {
    const gr = h.green;
    const back = Math.atan2(h.tee.z - gr.z, h.tee.x - gr.x);
    const n = Math.round((Math.PI * 2 * (gr.r + 8)) / 2.5);
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 + rnd() * 0.1, rr = gr.r + 6 + rnd() * 4;
      let da = Math.abs(ang - back) % (Math.PI * 2);
      if (da > Math.PI) da = Math.PI * 2 - da;
      if (da < Math.PI / 3) continue;
      const x = gr.x + Math.cos(ang) * rr, z = gr.z + Math.sin(ang) * rr;
      if (inYard(x, z, 5) && !inPlay(x, z, 1) && !inTeeLine(x, z, 1) && clear(x, z, 0) && !nearHedge(x, z, 3.5) && rnd() < 0.6) addGrass(x, z, 0.5);
    }
  }
  // A few tufts on each mound's crown so it blends into the rough.
  for (const m of mounds) {
    const c = Math.cos(m.yaw), s = Math.sin(m.yaw);
    for (let i = 0; i < 3; i++) {
      const a = rnd() * Math.PI * 2, q = 0.15 + rnd() * 0.45;
      const lx = Math.cos(a) * q * m.r * m.sx, lz = Math.sin(a) * q * m.r;
      const x = m.x + lx * c - lz * s, z = m.z + lx * s + lz * c;
      const id = has('seed-head-grass') && rnd() < 0.4 ? 'seed-head-grass' : 'ornamental-grass';
      if (has(id)) plan.grass.push({ id, x, y: gy(x, z), z, yaw: rnd() * Math.PI * 2, scale: 0.9 + rnd() * 0.5 });
    }
  }

  // ---- Giant plants (soft): planned stands, a few per hole -----------------------------------------------------------
  const fb: Record<string, { w: number; h: number; d: number }> = {
    'giant-hosta': { w: 3.2, h: 2.4, d: 3.2 }, 'giant-fern': { w: 3, h: 2.8, d: 3 }, 'giant-foxglove': { w: 1.2, h: 4, d: 1.2 },
    'giant-grass-blade': { w: 1.2, h: 2, d: 1.2 }, 'giant-flower': { w: 1.2, h: 2.5, d: 1.2 },
  };
  const giantOk = (x: number, z: number): boolean => inYard(x, z, 5) && !inPlay(x, z, 3) && !inTeeLine(x, z) && !nearHedge(x, z, 4)
    && !nearBuilding(x, z, 4) && !nearTerrace(x, z, 4) && !(x > YARD.maxX - 14 && Math.abs(z - MEMBERS_GATE.z) < 8)
    && !(x < -1290 && z > 836);   // the maze block is clipped hedge, not jungle
  const MAX_GIANTS = 140;
  const giantsAt: { x: number; z: number }[] = [];
  /** One stand of `count` plants round (cx, cz), one theme, bigger in the middle. False when its centre is no good. */
  const stand = (cx: number, cz: number, count: number, theme: [string, number][]): boolean => {
    const kinds = theme.filter(([id]) => has(id));
    if (!kinds.length || !giantOk(cx, cz)) return false;
    const total = kinds.reduce((a, [, w]) => a + w, 0);
    const R = 1.2 + 0.45 * count;
    let placed = 0;
    for (let tries = 0; tries < count * 8 && placed < count && giantsAt.length < MAX_GIANTS; tries++) {
      const ang = rnd() * Math.PI * 2, rr = R * Math.sqrt(rnd());
      const x = cx + Math.cos(ang) * rr, z = cz + Math.sin(ang) * rr;
      if (!giantOk(x, z) || giantsAt.some((o) => Math.hypot(o.x - x, o.z - z) < 1.8)) continue;
      let pick = rnd() * total;
      let id = kinds[0][0];
      for (const [kid, w] of kinds) { if (pick < w) { id = kid; break; } pick -= w; }
      const d = dims(id, has, fb[id]);
      const sc = Math.min(2.4, Math.max(1.2, 1.2 + 1.2 * (1 - rr / R) + (rnd() - 0.5) * 0.2));
      plan.giants.push({ id, x, y: gy(x, z), z, yaw: rnd() * Math.PI * 2, scale: sc });
      plan.soft.push({ x, z, r: 0.4 * Math.max(d.w, d.d) * sc });
      giantsAt.push({ x, z });
      placed++;
    }
    return placed > 0;
  };
  HOLES.forEach((h, hi) => {
    const p = h.path, gr = h.green;
    // Hostas round the back of the green.
    const last = p[p.length - 1], prev = p[p.length - 2];
    const away = Math.atan2(last.z - prev.z, last.x - prev.x);
    for (let k = 0; k < 14; k++) {
      const a = away + (k % 2 ? 1 : -1) * Math.floor(k / 2) * 0.35, dist = gr.r + 9 + rnd() * 5;
      if (stand(gr.x + Math.cos(a) * dist, gr.z + Math.sin(a) * dist, 5 + Math.floor(rnd() * 4), [['giant-hosta', 0.8], ['giant-fern', 0.2]])) break;
    }
    // A foxglove spinney off the fairway, at the dogleg when there is one.
    const spot = pathAt(h, p.length > 2 ? 0.5 : 0.45 + rnd() * 0.1);
    const side0 = rnd() < 0.5 ? 1 : -1;
    for (let k = 0; k < 10; k++) {
      const side = k % 2 ? -side0 : side0;
      const off = h.fairwayWidth / 2 + 14 + rnd() * 11, along = (rnd() - 0.5) * 20;
      const cx = spot.x - spot.tz * side * off + spot.tx * along, cz = spot.z + spot.tx * side * off + spot.tz * along;
      if (stand(cx, cz, 5 + Math.floor(rnd() * 5), [['giant-foxglove', 0.7], ['giant-fern', 0.2], ['giant-flower', 0.1]])) break;
    }
    // Ferns and flowers by a hedge.
    if (rnd() < 0.7) {
      for (let k = 0; k < 20; k++) {
        const hg = HEDGES[(hi + k) % HEDGES.length];
        const t = rnd(), side = rnd() < 0.5 ? 1 : -1;
        const dx = hg.b[0] - hg.a[0], dz = hg.b[1] - hg.a[1], L = Math.hypot(dx, dz);
        const off = 7 + rnd() * 2;
        const cx = hg.a[0] + dx * t - (dz / L) * side * off, cz = hg.a[1] + dz * t + (dx / L) * side * off;
        if (stand(cx, cz, 4 + Math.floor(rnd() * 4), [['giant-fern', 0.5], ['giant-flower', 0.35], ['giant-grass-blade', 0.15]])) break;
      }
    }
  });

  // ---- Sprinkler heads: green edges and fairway sides --------------------------------------------------------------
  if (has('sprinkler-head')) {
    const put = (x: number, z: number): void => { plan.sprinklers.push({ id: 'sprinkler-head', x, y: g(x, z), z, yaw: rnd() * Math.PI * 2 }); };
    HOLES.forEach((h, i) => {
      const a0 = i * 0.9;
      for (const da of [0, Math.PI]) put(h.green.x + Math.cos(a0 + da) * (h.green.r + 3.6), h.green.z + Math.sin(a0 + da) * (h.green.r + 3.6));
    });
    for (const [i, side] of [[0, 1], [2, -1]] as const) {
      const h = HOLES[i];
      const p = h.path;
      const mid = { x: (p[0].x + p[1].x) / 2, z: (p[0].z + p[1].z) / 2 };
      put(mid.x, mid.z + side * (h.fairwayWidth / 2 + 1.5));
    }
  }

  return plan;
}

function nearHedgeLine(x: number, z: number, m: number): boolean {
  for (const h of [...HEDGES, ...MAZE_HEDGES]) if (distToLine([{ x: h.a[0], z: h.a[1] }, { x: h.b[0], z: h.b[1] }], x, z).dist < m) return true;
  return false;
}

/** True when (x, z) is within 8 + margin m of the straight line from some hole's tee to its green: keep it clear of tall things. */
export function inTeeLine(x: number, z: number, margin = 0): boolean {
  for (const h of HOLES) {
    if (distToLine([{ x: h.tee.x, z: h.tee.z }, { x: h.green.x, z: h.green.z }], x, z).dist < 8 + margin) return true;
  }
  return false;
}

/** A point t (0..1) of the way along a hole's path, with the unit direction of travel there. */
function pathAt(h: { path: readonly { x: number; z: number }[] }, t: number): { x: number; z: number; tx: number; tz: number } {
  const p = h.path;
  const lens: number[] = [];
  let total = 0;
  for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z); lens.push(l); total += l; }
  let at = Math.min(1, Math.max(0, t)) * total;
  for (let i = 0; i < lens.length; i++) {
    if (at <= lens[i] || i === lens.length - 1) {
      const f = Math.min(1, at / lens[i]);
      const tx = (p[i + 1].x - p[i].x) / lens[i], tz = (p[i + 1].z - p[i].z) / lens[i];
      return { x: p[i].x + (p[i + 1].x - p[i].x) * f, z: p[i].z + (p[i + 1].z - p[i].z) * f, tx, tz };
    }
    at -= lens[i];
  }
  return { x: p[0].x, z: p[0].z, tx: 1, tz: 0 };
}

export interface Mound { x: number; z: number; r: number; h: number; yaw: number; sx: number }

/** Dome height of a mound over the ground at (x, z): 0 outside. The long axis runs along (cos yaw, sin yaw). */
function moundLift(m: Mound, x: number, z: number): number {
  const c = Math.cos(m.yaw), s = Math.sin(m.yaw);
  const dx = x - m.x, dz = z - m.z;
  const rf = Math.hypot((dx * c + dz * s) / (m.r * m.sx), (-dx * s + dz * c) / m.r);
  if (rf >= 1) return 0;
  return Math.max(0, m.h * (0.5 + 0.5 * Math.cos(Math.PI * rf)) - MOUND_SINK);
}
const MOUND_SINK = 0.05;

let moundCache: Mound[] | null = null;

/** Low grassy mounds along the fairway edges and behind the greens: visual only, off every line of play. Deterministic. */
export function planMounds(): Mound[] {
  if (moundCache) return moundCache;
  const rnd = mulberry32(0x6d0d5);
  const out: Mound[] = [];
  const fits = (m: Mound): boolean => {
    const c = Math.cos(m.yaw), s = Math.sin(m.yaw);
    const pts: [number, number][] = [[0, 0]];
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      for (const q of [1, 1.12]) pts.push([Math.cos(a) * m.r * m.sx * q, Math.sin(a) * m.r * q]);
    }
    for (const [lx, lz] of pts) {
      const x = m.x + lx * c - lz * s, z = m.z + lx * s + lz * c;
      if (!inYard(x, z, 8) || inPlay(x, z, 1.5) || inTeeLine(x, z, 1) || nearBuilding(x, z, 4) || nearTerrace(x, z, 4)
        || nearHedgeLine(x, z, 3) || (x < -1290 && z > 836) || (x > YARD.maxX - 14 && Math.abs(z - MEMBERS_GATE.z) < 8)) return false;
    }
    for (const l of [...LOST_BALLS, ...MOLEHILLS]) if (Math.hypot(m.x - l.x, m.z - l.z) < m.r * m.sx + 3) return false;
    return out.every((o) => Math.hypot(o.x - m.x, o.z - m.z) > (o.r + m.r) * 0.9);
  };
  const tryAdd = (make: () => Mound): void => {
    for (let k = 0; k < 40; k++) { const m = make(); if (fits(m)) { out.push(m); return; } }
  };
  for (const h of HOLES) {
    const p = h.path;
    for (const side of [1, -1]) {
      tryAdd(() => {
        const r = 5 + rnd() * 5, sp = pathAt(h, 0.25 + rnd() * 0.55);
        const off = h.fairwayWidth / 2 + Math.max(6, r + 2) + rnd() * 4;
        return { x: sp.x - sp.tz * side * off, z: sp.z + sp.tx * side * off, r, h: 0.35 + rnd() * 0.45,
          yaw: Math.atan2(sp.tz, sp.tx), sx: 1.3 + rnd() * 0.7 };
      });
    }
    const last = p[p.length - 1], prev = p[p.length - 2];
    const away = Math.atan2(last.z - prev.z, last.x - prev.x);
    for (let n = 0; n < 1 + (h.index % 2); n++) {
      tryAdd(() => {
        const a = away + (rnd() - 0.5) * 1.6, r = 4.5 + rnd() * 3.5;
        const d = h.green.r + 7 + rnd() * 5 + (r > 6 ? 2 : 0);
        return { x: h.green.x + Math.cos(a) * d, z: h.green.z + Math.sin(a) * d, r, h: 0.35 + rnd() * 0.45,
          yaw: a + Math.PI / 2 + (rnd() - 0.5) * 0.4, sx: 1.3 + rnd() * 0.7 };
      });
    }
  }
  moundCache = out;
  return out;
}

const MOUND_GREEN = 0x4f8f34;

/** All the mounds as one merged mesh: smooth flattened domes that follow the terrain at their feet. */
function buildMounds(mounds: readonly Mound[]): THREE.Mesh {
  const RINGS = 5, SEGS = 20;
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const base = new THREE.Color(MOUND_GREEN);
  const tint = new THREE.Color();
  for (const m of mounds) {
    const c = Math.cos(m.yaw), s = Math.sin(m.yaw);
    const v0 = pos.length / 3;
    for (let k = 0; k <= RINGS; k++) {
      const rf = k / RINGS;
      const prof = 0.5 + 0.5 * Math.cos(Math.PI * rf);
      for (let j = 0; j < SEGS; j++) {
        const a = (j / SEGS) * Math.PI * 2;
        const lx = Math.cos(a) * rf * m.r * m.sx, lz = Math.sin(a) * rf * m.r;
        const x = m.x + lx * c - lz * s, z = m.z + lx * s + lz * c;
        pos.push(x, heightAt(x, z) - MOUND_SINK + m.h * prof, z);
        tint.copy(base).multiplyScalar(0.92 + 0.2 * prof);
        col.push(tint.r, tint.g, tint.b);
      }
    }
    for (let k = 0; k < RINGS; k++) {
      for (let j = 0; j < SEGS; j++) {
        const a = v0 + k * SEGS + j, b = v0 + k * SEGS + ((j + 1) % SEGS), d = v0 + (k + 1) * SEGS + j, e = v0 + (k + 1) * SEGS + ((j + 1) % SEGS);
        idx.push(a, d, b, b, d, e);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.name = 'hedgeworth-mounds';
  mesh.receiveShadow = true;
  return mesh;
}

function nearBuilding(x: number, z: number, m: number): boolean {
  for (const b of [CLUBHOUSE, PRO_COTTAGE, SHED, CART_SHELTER, POTTING_SHED]) {
    const r = Math.max(b.w, b.d) / 2 + m;
    if (Math.abs(x - b.x) < r && Math.abs(z - b.z) < r) return true;
  }
  return false;
}

function nearTerrace(x: number, z: number, m: number): boolean {
  return x > TERRACE.minX - m && x < TERRACE.maxX + m && z > TERRACE.minZ - m && z < TERRACE.maxZ + m;
}

/** A flat ribbon lying on the ground along a polyline, on a draw layer. */
function ribbon(pts: [number, number][], width: number, color: number, layer: number, lift: number, name: string): THREE.Mesh {
  const pos: number[] = [];
  const idx: number[] = [];
  pts.forEach(([x, z], i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    for (const sgn of [-1, 1]) {
      const px = x + (-dz / l) * (width / 2) * sgn, pz = z + (dx / l) * (width / 2) * sgn;
      pos.push(px, heightAt(px, pz) + lift, pz);
    }
    if (i > 0) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
  flatLayer(mat, layer);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = name;
  return mesh;
}

function straight(ax: number, az: number, bx: number, bz: number, step = 2): [number, number][] {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / step));
  return Array.from({ length: n + 1 }, (_, i) => [ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n] as [number, number]);
}

let warned = false;
const BUILT = (id: string): boolean => !!getPrefab(id);

export function buildYard(scene: THREE.Scene, opts: { boardBroken: boolean }): YardScenery {
  const plan = planYard(BUILT);
  const missing = ['board-fence-panel', 'kicked-board-panel', 'fence-plank-pile', 'members-gate', 'giant-hosta', 'giant-fern',
    'giant-foxglove', 'sprinkler-head', 'giant-grass-blade', 'giant-flower', 'hedge-wall', 'turn-gate', 'hedge-arch'].filter((id) => !getPrefab(id));
  if (missing.length && !warned) { warned = true; console.warn(`hedgeworth yard: missing prefabs: ${missing.join(', ')}`); }

  const root = new THREE.Group();
  root.name = 'hedgeworth-yard';
  scene.add(root);
  const batch = (places: Place[], name: string, cls: 'prop' | 'tree' | 'detail'): void => {
    if (places.length) root.add(buildStaticCells(places, { lights: false, name, cls }));
  };
  const moundMesh = buildMounds(planMounds());
  root.add(moundMesh);
  registerCull(moundMesh, 'cell');
  batch(plan.fence, 'hedgeworth-fence', 'prop');
  batch([...plan.hedges, ...plan.arches], 'hedgeworth-hedges', 'tree');
  batch(plan.gates, 'hedgeworth-gates', 'prop');
  batch(addMowablePlants(plan.grass), 'hedgeworth-grass', 'detail');
  batch(plan.giants, 'hedgeworth-giants', 'tree');
  batch(plan.sprinklers, 'hedgeworth-sprinklers', 'detail');

  // The Kicked Board's panels and plank piles live in their own group so they can be hidden and shown.
  const standing = new THREE.Group();
  standing.name = 'kicked-board';
  for (const p of plan.kickedPanels) {
    const o = buildPrefab(p.id, { lights: false });
    o.position.set(p.x, p.y ?? 0, p.z);
    o.rotation.y = p.yaw ?? 0;
    standing.add(o);
  }
  const planks = new THREE.Group();
  planks.name = 'kicked-board-planks';
  for (const p of plan.planks) {
    const o = buildPrefab(p.id, { lights: false });
    o.position.set(p.x, p.y ?? 0, p.z);
    o.rotation.y = p.yaw ?? 0;
    planks.add(o);
  }
  root.add(standing, planks);
  let broken = false;
  const breakBoard = (): void => {
    if (broken) return;
    broken = true;
    standing.visible = false;
    planks.visible = true;
  };
  standing.visible = true;
  planks.visible = false;
  if (opts.boardBroken) breakBoard();

  // The Turn Gate's arch board, both faces: the board is 0.16 m deep, standing in the opening at OLD_FENCE.z.
  const plate = { w: 3.4, h: 0.4, bg: 0x1f3d2a, fg: 0xe8d28a };
  root.add(textPlate('HOLES 4 TO 8', TURN_GATE.x, g(TURN_GATE.x, OLD_FENCE.z) + 2.5, OLD_FENCE.z - 0.08 - 0.03, Math.PI, plate));
  root.add(textPlate('THE TURN', TURN_GATE.x, g(TURN_GATE.x, OLD_FENCE.z) + 2.5, OLD_FENCE.z + 0.08 + 0.03, 0, plate));

  // The gate's plates, and the two ways in: the members' gravel and everybody's trampled track.
  const fx = YARD.maxX - FENCE_INSET;
  const gateFront = getPrefab('members-gate') ? prefabBox('members-gate').max.z : 0.2;
  const px = fx + gateFront + 0.03;
  root.add(textPlate('MEMBERS ONLY', px, 2.1, MEMBERS_GATE.z, HALF_PI, { w: 1.6, h: 0.45, bg: 0x1f3d2a, fg: 0xe8d28a }));
  root.add(textPlate('NON-MEMBERS: PLEASE USE THE OTHER SIDE OF THE FENCE', px, 1.2, MEMBERS_GATE.z + 3.2, HALF_PI,
    { w: 0.7, h: 0.5, bg: 0xf2e8c8 }));
  const edge = px + 0.1;
  root.add(ribbon(straight(-950, MEMBERS_GATE.z, edge, MEMBERS_GATE.z), 3, 0xb4ab98, LAYER.road, 0.04, 'members-approach'));
  root.add(ribbon(straight(-950, KICKED_BOARD.z, edge, KICKED_BOARD.z), 2.5, 0x4f6f2c, LAYER.tint, 0.03, 'trampled-track'));

  return { boxes: plan.boxes, boardBox: plan.boardBox, breakBoard, soft: plan.soft, update() {} };
}
