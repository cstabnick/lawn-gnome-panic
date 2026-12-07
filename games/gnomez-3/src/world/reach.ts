// Reachability over the world (GnomeZ 3 E3.3).
import { roadsInRect, traceRoad } from './roads';
import { insideFence, isFenceTile, isGateTile, shapedField, shapeInfo } from './shape';
import { ROAD_WIDTH } from './tiles';
import type { MacroWorld, RoadEdge } from './types';

export type ReachMode = 'road' | 'foot';

interface Pt { x: number; y: number }

function distSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Node ids a world tile is attached to (its own node discs and the edges passing it). */
function networkNodes(w: MacroWorld, p: Pt): number[] {
  const out: number[] = [];
  for (const n of w.nodes) {
    if (Math.hypot(n.x - p.x, n.y - p.y) <= n.radius + 8) out.push(n.id);
  }
  const m = 8;
  for (const e of roadsInRect(w, p.x - m, p.y - m, p.x + m, p.y + m)) {
    const lim = ROAD_WIDTH[e.cls] + 2;
    const q = e.pts;
    for (let i = 2; i < q.length; i += 2) {
      if (distSeg(p.x, p.y, q[i - 2], q[i - 1], q[i], q[i + 1]) <= lim) {
        out.push(e.a);
        break;
      }
    }
  }
  return out;
}

function edgeInsideFence(w: MacroWorld, e: RoadEdge): boolean {
  for (let i = 0; i < e.pts.length; i += 2) {
    if (!insideFence(w.spec, e.pts[i], e.pts[i + 1])) return false;
  }
  return true;
}

function roadReach(w: MacroWorld, from: Pt, to: Pt): boolean {
  const parent = new Map<number, number>();
  const find = (i: number): number => {
    let r = i;
    while ((parent.get(r) ?? r) !== r) r = parent.get(r)!;
    parent.set(i, r);
    return r;
  };
  if (shapeInfo(w.spec)) {
    for (const e of w.roads) if (!edgeInsideFence(w, e)) return false;
  }
  for (const e of w.roads) {
    if (e.a !== e.b) parent.set(find(e.a), find(e.b));
  }
  const fa = networkNodes(w, from).map(find);
  if (fa.length === 0) return false;
  const tb = new Set(networkNodes(w, to).map(find));
  return fa.some((r) => tb.has(r));
}

interface Grid { stride: number; n: number; pass: Uint8Array }
const gridCache = new WeakMap<MacroWorld, Map<number, Grid>>();

function passableGrid(w: MacroWorld, stride: number): Grid {
  let byStride = gridCache.get(w);
  if (!byStride) {
    byStride = new Map();
    gridCache.set(w, byStride);
  }
  const hit = byStride.get(stride);
  if (hit) return hit;
  const size = w.spec.regions * 2048;
  const n = Math.ceil(size / stride);
  const pass = new Uint8Array(n * n);
  const half = Math.floor(stride / 2);
  for (let cy = 0; cy < n; cy++) {
    for (let cx = 0; cx < n; cx++) {
      const x = cx * stride + half;
      const y = cy * stride + half;
      const f = shapedField(w.spec, x, y);
      if (f.elev >= f.waterLevel && !isFenceTile(w.spec, x, y) && !isGateTile(w.spec, x, y) && insideFence(w.spec, x, y)) {
        pass[cy * n + cx] = 1;
      }
    }
  }
  // Road cells (within 4 tiles of an edge) are always passable: bridges.
  const cell = (v: number): number => Math.max(0, Math.min(n - 1, Math.floor(v / stride)));
  for (const e of w.roads) {
    traceRoad(e, (x, y) => {
      const x0 = cell(x - 4);
      const x1 = cell(x + 4);
      const y0 = cell(y - 4);
      const y1 = cell(y + 4);
      for (let yy = y0; yy <= y1; yy++) for (let xx = x0; xx <= x1; xx++) pass[yy * n + xx] = 1;
    });
  }
  const g = { stride, n, pass };
  byStride.set(stride, g);
  return g;
}

function footReach(w: MacroWorld, from: Pt, to: Pt, stride: number): boolean {
  const g = passableGrid(w, stride);
  const { n, pass } = g;
  const cellOf = (p: Pt): [number, number] => [
    Math.max(0, Math.min(n - 1, Math.floor(p.x / stride))),
    Math.max(0, Math.min(n - 1, Math.floor(p.y / stride))),
  ];
  const snap = (c: [number, number]): number => {
    if (pass[c[1] * n + c[0]]) return c[1] * n + c[0];
    let best = -1;
    let bd = Infinity;
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        const x = c[0] + dx;
        const y = c[1] + dy;
        if (x < 0 || y < 0 || x >= n || y >= n || !pass[y * n + x]) continue;
        const d = dx * dx + dy * dy;
        if (d < bd) {
          bd = d;
          best = y * n + x;
        }
      }
    }
    return best;
  };
  const s = snap(cellOf(from));
  const t = snap(cellOf(to));
  if (s < 0 || t < 0) return false;
  if (s === t) return true;
  const seen = new Uint8Array(n * n);
  const queue = new Int32Array(n * n);
  let head = 0;
  let tail = 0;
  queue[tail++] = s;
  seen[s] = 1;
  while (head < tail) {
    const c = queue[head++];
    if (c === t) return true;
    const x = c % n;
    const y = (c - x) / n;
    const tryPush = (nx: number, ny: number): void => {
      if (nx < 0 || ny < 0 || nx >= n || ny >= n) return;
      const k = ny * n + nx;
      if (seen[k] || !pass[k]) return;
      seen[k] = 1;
      queue[tail++] = k;
    };
    tryPush(x + 1, y);
    tryPush(x - 1, y);
    tryPush(x, y + 1);
    tryPush(x, y - 1);
  }
  return false;
}

/**
 * Can a traveller get from `from` to `to` (world tiles)?
 * 'road': through the road network (macro roads including site spurs, settlement ground) with every road
 *   crossing of water counted as a bridge.
 * 'foot': coarse flood fill (cells of opts.stride tiles, default 32) over land; the Fence and sea/lake water block,
 *   road edges are passable (bridges), the closed Fence Gate blocks.
 */
export function reachable(
  w: MacroWorld,
  from: { x: number; y: number },
  to: { x: number; y: number },
  mode: ReachMode,
  opts?: { stride?: number },
): boolean {
  return mode === 'road' ? roadReach(w, from, to) : footReach(w, from, to, opts?.stride ?? 32);
}
