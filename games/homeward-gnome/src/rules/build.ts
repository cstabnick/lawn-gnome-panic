// Building pieces: costs, ghost placement and the build timer (docs/roadmaps/homeward-gnome/E1-areas.md R11).
import type { BuildState, Ghost, HodSlots, InputState, ItemKind, Piece, PieceKind, Sim, Terrain, Vec2, Vec3 } from '../types';
import { HOD_SLOT_IDS } from '../types';
import { ITEMS, PATH_REPAIR_PER, PIECES, PLACE } from '../config';
import type { Bus } from '../events';
import { zoneAt } from '../world/locations';
import levelJson from '../data/far-beds-1.level.json';
import { newPieceId } from './pieces';
import { placeQuery, validatePlacement, defaultSpanEnd } from './place';

// Local: the waypost message chosen in the build sheet, kept per build state (BuildState has no field for it).
const msgOf = new WeakMap<BuildState, number>();
// Local: how close a path must lie to a Post Path stretch's middle third to repair it.
const REPAIR_NEAR = 1.5;
// Local: a ghost further than this from the gnome cannot be built.
const REACH = 6;

interface Stretch { id: string; points: number[][] }
const POST_PATH = (levelJson as unknown as { data: { postPath: Stretch[] } }).data.postPath;

function countOf(h: HodSlots, item: ItemKind): number {
  let n = 0;
  for (const id of HOD_SLOT_IDS) {
    const s = h[id];
    if (s && s.kind === item) n += s.count;
  }
  return n;
}

export function costOf(kind: PieceKind, h: HodSlots): Partial<Record<ItemKind, number>> {
  if (kind === 'path') {
    if (countOf(h, 'plank') >= 2) return { plank: 2 };
    if (countOf(h, 'stone') >= 2) return { stone: 2 };
    return { plank: 2 };
  }
  return { ...PIECES[kind].cost };
}

export function missingFor(kind: PieceKind, h: HodSlots): string | null {
  const cost = costOf(kind, h);
  for (const key of Object.keys(cost) as ItemKind[]) {
    const need = cost[key] ?? 0;
    const have = countOf(h, key);
    if (have >= need) continue;
    const left = need - have;
    const name = ITEMS[key].label.toLowerCase();
    return `Need ${left} more ${left === 1 ? name : name + 's'}`;
  }
  return null;
}

export function payCost(h: HodSlots, cost: Partial<Record<ItemKind, number>>): boolean {
  const keys = Object.keys(cost) as ItemKind[];
  for (const key of keys) {
    if (countOf(h, key) < (cost[key] ?? 0)) return false;
  }
  // Works on a copy: the caller's cost (the ghost's) stays as it was.
  const left: Partial<Record<ItemKind, number>> = { ...cost };
  // Non-job stacks first, then job cargo.
  for (const pass of [false, true]) {
    for (const id of HOD_SLOT_IDS) {
      const s = h[id];
      if (!s || !!s.jobId !== pass) continue;
      for (const key of keys) {
        if (s.kind !== key) continue;
        const take = Math.min(left[key] ?? 0, s.count);
        if (take <= 0) continue;
        s.count -= take;
        left[key] = (left[key] ?? 0) - take;
        if (s.count <= 0) h[id] = null;
      }
    }
  }
  return true;
}

function segPointDist(p: Vec2, a: Vec2, b: Vec2): number {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const len2 = dx * dx + dz * dz;
  let t = len2 > 0 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dz * t));
}

function orient(a: Vec2, b: Vec2, c: Vec2): number {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
}

function segSegDist(p1: Vec2, p2: Vec2, q1: Vec2, q2: Vec2): number {
  const d1 = orient(q1, q2, p1), d2 = orient(q1, q2, p2), d3 = orient(p1, p2, q1), d4 = orient(p1, p2, q2);
  if (d1 * d2 < 0 && d3 * d4 < 0) return 0;
  return Math.min(segPointDist(p1, q1, q2), segPointDist(p2, q1, q2), segPointDist(q1, p1, p2), segPointDist(q2, p1, p2));
}

/** Stretch ids whose middle third lies within REPAIR_NEAR of the path segment a..b (xz). */
function repairedStretches(a: Vec3, b: Vec3): string[] {
  const out: string[] = [];
  for (const s of POST_PATH) {
    const [p, q] = [s.points[0], s.points[s.points.length - 1]] as [number[], number[]];
    const m1: Vec2 = [p[0] + (q[0] - p[0]) / 3, p[1] + (q[1] - p[1]) / 3];
    const m2: Vec2 = [p[0] + (2 * (q[0] - p[0])) / 3, p[1] + (2 * (q[1] - p[1])) / 3];
    if (segSegDist([a[0], a[2]], [b[0], b[2]], m1, m2) <= REPAIR_NEAR) out.push(s.id);
  }
  return out;
}

export function makePiece(sim: Sim, kind: PieceKind, g: Ghost): Piece {
  const p: Piece = {
    id: newPieceId(sim), kind, loc: zoneAt(g.a[0], g.a[2]), a: g.a, b: g.b, rot: g.rot,
    wear: PIECES[kind].wear, builtDay: sim.world.day, by: sim.me, origin: 'mine', tips: 0,
  };
  if (kind === 'waypost') p.msg = msgOf.get(sim.build) ?? 0;
  if (kind === 'path') p.variant = g.cost.plank ? 'boardwalk' : 'flags';
  if (kind === 'shelter') p.locker = [];
  return p;
}

function closeBuild(b: BuildState, bus: Bus): void {
  if (b.progress >= 0) bus.emit('hammer', { on: false });
  b.progress = -1;
  b.open = false;
  b.kind = null;
  b.ghost = null;
}

/** The ghost for the selected piece (ok false with a reason when it cannot be built). */
function ghostFor(sim: Sim, t: Terrain, input: InputState, kind: PieceKind): Ghost {
  const b = sim.build;
  const ib = input.build;
  const cp = sim.carrier.pos;
  const f = sim.carrier.facing;
  const h = sim.carrier.hod;
  const aim: Vec2 = ib.aim
    ? [ib.aim[0], ib.aim[2]]
    : [cp[0] + Math.sin(f) * PLACE.ahead, cp[2] + Math.cos(f) * PLACE.ahead];

  // Paths chain onto the far end of an existing path within reach.
  let snap: Piece | null = null;
  if (kind === 'path') {
    let best = PLACE.chainSnap;
    for (const p of sim.world.pieces) {
      if (p.kind !== 'path' || !p.b) continue;
      const d = Math.hypot(p.b[0] - aim[0], p.b[2] - aim[1]);
      if (d <= best) { best = d; snap = p; }
    }
  }
  if (snap) b.rot = snap.rot;
  const at: Vec3 = snap?.b
    ? [snap.b[0], snap.b[1], snap.b[2]]
    : [aim[0], t.heightAt(aim[0], aim[1]), aim[1]];
  const q = placeQuery(t, sim.env.creekLevel);
  const res = validatePlacement(kind, at, ib.aimB ?? undefined, b.rot, q);
  const miss = missingFor(kind, h);
  const far = Math.hypot(cp[0] - res.a[0], cp[2] - res.a[2]) > REACH;
  const gb = res.b ?? (res.ok ? defaultSpanEnd(kind, res.a, b.rot, q) : undefined);
  return {
    kind, a: res.a, b: gb, rot: b.rot, ok: res.ok && !miss && !far,
    reason: res.ok ? (miss ?? (far ? 'Too far away' : '')) : res.reason,
    cost: costOf(kind, h),
  };
}

export function stepBuild(sim: Sim, t: Terrain, input: InputState, dt: number, bus: Bus): void {
  const b = sim.build;
  const ib = input.build;
  const ack = b.ack;
  const world = sim.world;

  if (ib.open !== ack.open) {
    ack.open = ib.open;
    if (b.open) closeBuild(b, bus);
    else b.open = true;
  }
  if (ib.cancel !== ack.cancel) {
    ack.cancel = ib.cancel;
    if (b.open) closeBuild(b, bus);
  }
  const rotated = ib.rotate - ack.rotate;
  ack.rotate = ib.rotate;
  const confirmed = ib.confirm !== ack.confirm;
  ack.confirm = ib.confirm;

  if (!b.open) {
    b.kind = null;
    b.ghost = null;
    return;
  }
  if (rotated > 0) b.rot += PLACE.rotStep * rotated;

  const building = b.progress >= 0;
  if (!building) b.kind = ib.kind;
  msgOf.set(b, ib.msg);
  const kind = b.kind;
  b.ghost = kind ? ghostFor(sim, t, input, kind) : null;

  if (!kind || !b.ghost) return;
  if (!building) {
    if (confirmed && b.ghost.ok) {
      b.progress = 0;
      bus.emit('hammer', { on: true });
    }
    return;
  }

  b.progress += dt;
  if (b.progress < PIECES[kind].buildT) return;
  const g = b.ghost;
  b.progress = -1;
  bus.emit('hammer', { on: false });
  if (!g.ok || !payCost(sim.carrier.hod, g.cost)) return;
  const piece = makePiece(sim, kind, g);
  world.pieces.push(piece);
  world.stats.built++;
  bus.emit('built', { piece });
  if (kind === 'path' && piece.b) {
    for (const id of repairedStretches(piece.a, piece.b)) {
      const key = id as keyof typeof world.pathRepair;
      world.pathRepair[key] = Math.min(1, world.pathRepair[key] + PATH_REPAIR_PER);
    }
  }
}
