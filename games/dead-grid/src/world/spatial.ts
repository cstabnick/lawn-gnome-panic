// Settlement spatial index: 2048-tile (one region) buckets over node centres. Pure and deterministic.
// Signatures are shared with roads.ts and macro.ts; the internals are a bucket grid.
import type { MacroWorld, SettlementNode } from './types';

const BUCKET = 2048;

export interface NodeGrid { readonly nodes: SettlementNode[]; maxRadius: number }

interface GridIndex extends NodeGrid {
  buckets: Map<number, number[]>;
  minBx: number;
  maxBx: number;
  minBy: number;
  maxBy: number;
}

const gridCache = new WeakMap<MacroWorld, NodeGrid>();

function bucketOf(v: number): number {
  return Math.floor(v / BUCKET);
}

function bucketKey(bx: number, by: number): number {
  return by * 65536 + bx;
}

function indexAdd(g: GridIndex, n: SettlementNode): void {
  const bx = bucketOf(n.x);
  const by = bucketOf(n.y);
  const key = bucketKey(bx, by);
  let list = g.buckets.get(key);
  if (!list) {
    list = [];
    g.buckets.set(key, list);
  }
  list.push(n.id);
  if (bx < g.minBx) g.minBx = bx;
  if (bx > g.maxBx) g.maxBx = bx;
  if (by < g.minBy) g.minBy = by;
  if (by > g.maxBy) g.maxBy = by;
}

/** Calls fn for every node id in a bucket overlapping the box [xa,xb] x [ya,yb]. */
function forEachIdInBox(g: GridIndex, xa: number, ya: number, xb: number, yb: number, fn: (id: number) => void): void {
  const bx0 = bucketOf(xa);
  const bx1 = bucketOf(xb);
  const by0 = bucketOf(ya);
  const by1 = bucketOf(yb);
  for (let by = by0; by <= by1; by++) {
    for (let bx = bx0; bx <= bx1; bx++) {
      const list = g.buckets.get(bucketKey(bx, by));
      if (list) for (const id of list) fn(id);
    }
  }
}

export function buildNodeGrid(nodes: SettlementNode[]): NodeGrid {
  const g: GridIndex = {
    nodes,
    maxRadius: 0,
    buckets: new Map(),
    minBx: Infinity,
    maxBx: -Infinity,
    minBy: Infinity,
    maxBy: -Infinity,
  };
  for (const n of nodes) {
    if (n.radius > g.maxRadius) g.maxRadius = n.radius;
    indexAdd(g, n);
  }
  return g;
}

export function gridAdd(g: NodeGrid, n: SettlementNode): void {
  g.nodes.push(n);
  if (n.radius > g.maxRadius) g.maxRadius = n.radius;
  indexAdd(g as GridIndex, n);
}

/** ids whose CENTRE has |dx|<=r && |dy|<=r, ascending id. */
export function nodesNearPoint(g: NodeGrid, x: number, y: number, r: number): number[] {
  const idx = g as GridIndex;
  const out: number[] = [];
  forEachIdInBox(idx, x - r, y - r, x + r, y + r, (id) => {
    const n = g.nodes[id];
    if (Math.abs(n.x - x) <= r && Math.abs(n.y - y) <= r) out.push(id);
  });
  return out.sort((a, b) => a - b);
}

/** the k nearest OTHER nodes to node i, ordered by (squared distance, id). */
export function nearestK(g: NodeGrid, i: number, k: number): number[] {
  const idx = g as GridIndex;
  const me = g.nodes[i];
  if (k <= 0 || g.nodes.length < 2) return [];
  const bx0 = bucketOf(me.x);
  const by0 = bucketOf(me.y);
  // Largest bucket ring that can still contain a populated bucket.
  const maxRing = Math.max(bx0 - idx.minBx, idx.maxBx - bx0, by0 - idx.minBy, idx.maxBy - by0);

  const cand: number[] = [];
  const dist = (id: number): number => {
    const n = g.nodes[id];
    const dx = n.x - me.x;
    const dy = n.y - me.y;
    return dx * dx + dy * dy;
  };
  const scanBucket = (bx: number, by: number): void => {
    const list = idx.buckets.get(bucketKey(bx, by));
    if (!list) return;
    for (const id of list) if (id !== me.id) cand.push(id);
  };

  for (let ring = 0; ring <= maxRing; ring++) {
    if (ring === 0) {
      scanBucket(bx0, by0);
    } else {
      for (let dx = -ring; dx <= ring; dx++) {
        scanBucket(bx0 + dx, by0 - ring);
        scanBucket(bx0 + dx, by0 + ring);
      }
      for (let dy = -ring + 1; dy <= ring - 1; dy++) {
        scanBucket(bx0 - ring, by0 + dy);
        scanBucket(bx0 + ring, by0 + dy);
      }
    }
    if (cand.length >= k) {
      cand.sort((a, b) => dist(a) - dist(b) || a - b);
      const kth = dist(cand[k - 1]);
      // Unscanned buckets are at least ring*BUCKET away (strictly more, since me sits inside its bucket).
      const bound = ring * BUCKET;
      if (kth <= bound * bound) return cand.slice(0, k);
    }
  }
  cand.sort((a, b) => dist(a) - dist(b) || a - b);
  return cand.slice(0, k);
}

export function getNodeGrid(w: MacroWorld): NodeGrid {
  let g = gridCache.get(w);
  if (!g) {
    g = buildNodeGrid(w.nodes);
    gridCache.set(w, g);
  }
  return g;
}

/** nodes whose square [x-r,x+r]x[y-r,y+r] touches the inclusive world rect; ascending id. */
export function nodesInRect(w: MacroWorld, x0: number, y0: number, x1: number, y1: number): SettlementNode[] {
  const g = getNodeGrid(w);
  const idx = g as GridIndex;
  const m = g.maxRadius;
  const ids: number[] = [];
  forEachIdInBox(idx, x0 - m, y0 - m, x1 + m, y1 + m, (id) => {
    const n = g.nodes[id];
    const r = n.radius;
    if (n.x + r >= x0 && n.x - r <= x1 && n.y + r >= y0 && n.y - r <= y1) ids.push(id);
  });
  return ids.sort((a, b) => a - b).map((id) => g.nodes[id]);
}
