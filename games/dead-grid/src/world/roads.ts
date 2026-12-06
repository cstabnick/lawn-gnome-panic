// Road graph between settlement nodes: relative-neighbourhood edges plus a Kruskal spanning
// tree, classed by endpoint kinds. Pure and deterministic (seeded rng only).
import type { Rng } from './rng';
import type { MacroWorld, RoadClass, RoadEdge, SettlementNode, WorldSpec } from './types';

const NEAR_K = 8;
const WIDE_K = 16;

function isBig(kind: SettlementNode['kind']): boolean {
  return kind === 'city' || kind === 'military' || kind === 'industrial';
}

function classOf(a: SettlementNode, b: SettlementNode): RoadClass {
  const ba = isBig(a.kind);
  const bb = isBig(b.kind);
  if (ba && bb) return 'highway';
  if ((ba && b.kind === 'town') || (bb && a.kind === 'town')) return 'arterial';
  const sa = a.kind === 'town' || a.kind === 'hamlet';
  const sb = b.kind === 'town' || b.kind === 'hamlet';
  if (sa && sb && (a.kind === 'town' || b.kind === 'town')) return 'street';
  return 'lane';
}

function makeEdge(nodes: SettlementNode[], a: number, b: number, rng: Rng): RoadEdge {
  const A = nodes[a];
  const B = nodes[b];
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const len = Math.hypot(dx, dy);
  const px = -dy / len;
  const py = dx / len;
  const pts = new Int32Array(10);
  pts[0] = A.x;
  pts[1] = A.y;
  for (let i = 1; i <= 3; i++) {
    const t = i / 4;
    const off = rng.range(-0.06, 0.06) * len;
    pts[i * 2] = Math.round(A.x + dx * t + px * off);
    pts[i * 2 + 1] = Math.round(A.y + dy * t + py * off);
  }
  pts[8] = B.x;
  pts[9] = B.y;
  return { a, b, cls: classOf(A, B), pts };
}

export function buildRoadGraph(nodes: SettlementNode[], _spec: WorldSpec, rng: Rng): RoadEdge[] {
  const n = nodes.length;
  if (n < 2) return [];

  const dist = (i: number, j: number): number => Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);

  // Each node's neighbours, nearest first (ties broken by id).
  const near: number[][] = [];
  for (let i = 0; i < n; i++) {
    const order: number[] = [];
    for (let j = 0; j < n; j++) if (j !== i) order.push(j);
    order.sort((p, q) => dist(i, p) - dist(i, q) || p - q);
    near.push(order);
  }

  // Candidate pairs (a<b) from the k nearest of every node, sorted by length.
  const candidates = (k: number): Array<[number, number]> => {
    const seen = new Set<number>();
    const list: Array<[number, number]> = [];
    for (let i = 0; i < n; i++) {
      const take = k >= n - 1 ? near[i].length : Math.min(k, near[i].length);
      for (let t = 0; t < take; t++) {
        const j = near[i][t];
        const lo = Math.min(i, j);
        const hi = Math.max(i, j);
        const key = lo * n + hi;
        if (!seen.has(key)) {
          seen.add(key);
          list.push([lo, hi]);
        }
      }
    }
    list.sort((p, q) => dist(p[0], p[1]) - dist(q[0], q[1]) || p[0] - q[0] || p[1] - q[1]);
    return list;
  };

  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  let components = n;
  const union = (a: number, b: number): boolean => {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return false;
    parent[ra] = rb;
    components--;
    return true;
  };

  const chosen: Array<[number, number]> = [];

  // Relative-neighbourhood graph over the nearest-8 candidates: keep a-b only if no node c
  // is closer to both ends than they are to each other.
  for (const [a, b] of candidates(NEAR_K)) {
    const dab = dist(a, b);
    let keep = true;
    for (let c = 0; c < n && keep; c++) {
      if (c === a || c === b) continue;
      if (Math.max(dist(a, c), dist(b, c)) < dab) keep = false;
    }
    if (keep) {
      chosen.push([a, b]);
      union(a, b);
    }
  }

  // Kruskal: join the remaining components, widening the candidate set when needed.
  for (const k of [NEAR_K, WIDE_K, n - 1]) {
    if (components <= 1) break;
    for (const [a, b] of candidates(k)) {
      if (components <= 1) break;
      if (find(a) !== find(b)) {
        union(a, b);
        chosen.push([a, b]);
      }
    }
  }

  return chosen.map(([a, b]) => makeEdge(nodes, a, b, rng));
}

/** Visits every tile on a Bresenham line from (x0,y0) to (x1,y1). */
function line(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  visit: (x: number, y: number) => void,
  skipStart: boolean,
): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  let first = true;
  for (;;) {
    if (!(first && skipStart)) visit(x, y);
    first = false;
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}

/** Every tile along the road polyline (world tiles), each tile visited once per joint. */
export function traceRoad(edge: RoadEdge, visit: (x: number, y: number) => void): void {
  const p = edge.pts;
  const count = p.length >> 1;
  if (count === 0) return;
  for (let i = 1; i < count; i++) {
    line(p[2 * (i - 1)], p[2 * (i - 1) + 1], p[2 * i], p[2 * i + 1], visit, i > 1);
  }
  if (count === 1) visit(p[0], p[1]);
}

/** Edges whose bounding box touches the inclusive world-tile rect. */
export function roadsInRect(w: MacroWorld, x0: number, y0: number, x1: number, y1: number): RoadEdge[] {
  const out: RoadEdge[] = [];
  for (const e of w.roads) {
    const p = e.pts;
    let minx = Infinity;
    let miny = Infinity;
    let maxx = -Infinity;
    let maxy = -Infinity;
    for (let i = 0; i < p.length; i += 2) {
      if (p[i] < minx) minx = p[i];
      if (p[i] > maxx) maxx = p[i];
      if (p[i + 1] < miny) miny = p[i + 1];
      if (p[i + 1] > maxy) maxy = p[i + 1];
    }
    if (maxx >= x0 && minx <= x1 && maxy >= y0 && miny <= y1) out.push(e);
  }
  return out;
}
