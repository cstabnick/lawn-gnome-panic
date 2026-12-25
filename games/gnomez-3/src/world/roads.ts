// Road graph between settlement nodes: relative-neighbourhood edges plus a Kruskal spanning
// tree, classed by endpoint kinds. Pure and deterministic (seeded rng only).
import type { Rng } from './rng';
import { buildNodeGrid, nearestK, nodesNearPoint } from './spatial';
import type { MacroWorld, RoadClass, RoadEdge, SettlementNode, WorldSpec } from './types';
import type { PlacedSite, SitePack } from '../game/types';
import { shapeInfo } from './shape';
import { siteEntrance } from './sitePlacement';

const FENCE_MARGIN = 12; // roads stay at least this many tiles inside the Fence interior

/** Clamp a point to stay FENCE_MARGIN tiles inside the shape interior (no-op without a shape). */
function clampInside(spec: WorldSpec, x: number, y: number): [number, number] {
  const info = shapeInfo(spec);
  if (!info) return [x, y];
  const r = info.interior;
  const cl = (v: number, lo: number, hi: number): number => (lo > hi ? Math.round((lo + hi) / 2) : Math.min(hi, Math.max(lo, v)));
  return [cl(x, r.x0 + FENCE_MARGIN, r.x1 - FENCE_MARGIN), cl(y, r.y0 + FENCE_MARGIN, r.y1 - FENCE_MARGIN)];
}

const NEAR_K = 8;
const BUCKET = 2048; // world tiles per road bucket (one region)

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

function makeEdge(nodes: SettlementNode[], a: number, b: number, rng: Rng, spec: WorldSpec): RoadEdge {
  const A = nodes[a];
  const B = nodes[b];
  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  const px = -dy / len;
  const py = dx / len;
  const pts = new Int32Array(10);
  pts[0] = A.x;
  pts[1] = A.y;
  for (let i = 1; i <= 3; i++) {
    const t = i / 4;
    const off = rng.range(-0.06, 0.06) * len;
    const [cx, cy] = clampInside(spec, Math.round(A.x + dx * t + px * off), Math.round(A.y + dy * t + py * off));
    pts[i * 2] = cx;
    pts[i * 2 + 1] = cy;
  }
  pts[8] = B.x;
  pts[9] = B.y;
  return { a, b, cls: classOf(A, B), pts };
}

/**
 * Where the neighbour lists and the lune test come from. The naive and the indexed builders
 * differ only here; the candidate ordering, Kruskal widening and rng use are shared, so both
 * return the same edges.
 */
interface GraphSource {
  /** The min(k, n-1) nearest other nodes of every node, nearest first (ties by id). */
  near(k: number): number[][];
  /** True when no third node c is closer to both a and b than a and b are to each other. */
  lune(a: number, b: number): boolean;
}

function buildFromSource(
  nodes: SettlementNode[],
  rng: Rng,
  src: GraphSource,
  d2: (i: number, j: number) => number,
  spec: WorldSpec,
): RoadEdge[] {
  const n = nodes.length;
  if (n < 2) return [];

  // Candidate pairs (a<b) from the lists of every node, sorted by squared length.
  const candidates = (k: number): Array<[number, number]> => {
    const lists = src.near(k);
    const seen = new Set<number>();
    const list: Array<[number, number]> = [];
    for (let i = 0; i < n; i++) {
      for (const j of lists[i]) {
        const lo = Math.min(i, j);
        const hi = Math.max(i, j);
        const key = lo * n + hi;
        if (!seen.has(key)) {
          seen.add(key);
          list.push([lo, hi]);
        }
      }
    }
    list.sort((p, q) => d2(p[0], p[1]) - d2(q[0], q[1]) || p[0] - q[0] || p[1] - q[1]);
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

  // Relative-neighbourhood graph over the nearest-8 candidates.
  for (const [a, b] of candidates(NEAR_K)) {
    if (src.lune(a, b)) {
      chosen.push([a, b]);
      union(a, b);
    }
  }

  // Kruskal: join the remaining components, widening k 8, 16, 32, ... until the last stage uses n-1.
  for (let k = NEAR_K; ; k *= 2) {
    const kk = Math.min(k, n - 1);
    if (components <= 1) break;
    for (const [a, b] of candidates(kk)) {
      if (components <= 1) break;
      if (find(a) !== find(b)) {
        union(a, b);
        chosen.push([a, b]);
      }
    }
    if (kk === n - 1) break;
  }

  return chosen.map(([a, b]) => makeEdge(nodes, a, b, rng, spec));
}

/** Reference builder: O(N^2) neighbour lists and a full lune loop. Used by tests. */
export function buildRoadGraphNaive(nodes: SettlementNode[], spec: WorldSpec, rng: Rng): RoadEdge[] {
  const n = nodes.length;
  const d2 = (i: number, j: number): number => {
    const dx = nodes[i].x - nodes[j].x;
    const dy = nodes[i].y - nodes[j].y;
    return dx * dx + dy * dy;
  };

  let full: number[][] | undefined;
  const src: GraphSource = {
    near(k: number): number[][] {
      if (!full) {
        full = [];
        for (let i = 0; i < n; i++) {
          const order: number[] = [];
          for (let j = 0; j < n; j++) if (j !== i) order.push(j);
          order.sort((p, q) => d2(i, p) - d2(i, q) || p - q);
          full.push(order);
        }
      }
      const take = Math.min(k, n - 1);
      return full.map((l) => l.slice(0, take));
    },
    lune(a: number, b: number): boolean {
      const dab = d2(a, b);
      for (let c = 0; c < n; c++) {
        if (c === a || c === b) continue;
        if (Math.max(d2(a, c), d2(b, c)) < dab) return false;
      }
      return true;
    },
  };
  return buildFromSource(nodes, rng, src, d2, spec);
}

/** Same edges, same order, same rng draws as buildRoadGraphNaive, using the settlement grid. */
export function buildRoadGraph(nodes: SettlementNode[], spec: WorldSpec, rng: Rng): RoadEdge[] {
  const n = nodes.length;
  if (n < 2) return [];
  // The grid returns ids; with ids equal to indices (the world contract) they are array indices.
  if (nodes.some((nd, i) => nd.id !== i)) return buildRoadGraphNaive(nodes, spec, rng);

  const g = buildNodeGrid(nodes);
  const d2 = (i: number, j: number): number => {
    const dx = nodes[i].x - nodes[j].x;
    const dy = nodes[i].y - nodes[j].y;
    return dx * dx + dy * dy;
  };

  const cache = new Map<number, number[][]>();
  const src: GraphSource = {
    near(k: number): number[][] {
      const kk = Math.min(k, n - 1);
      let lists = cache.get(kk);
      if (!lists) {
        lists = [];
        for (let i = 0; i < n; i++) lists.push(nearestK(g, i, kk));
        cache.set(kk, lists);
      }
      return lists;
    },
    lune(a: number, b: number): boolean {
      // A node closer to a than |ab| lies in the square of half-width ceil(|ab|) around a.
      const A = nodes[a];
      const dab = d2(a, b);
      const r = Math.ceil(Math.sqrt(dab));
      for (const c of nodesNearPoint(g, A.x, A.y, r)) {
        if (c === a || c === b) continue;
        if (Math.max(d2(a, c), d2(b, c)) < dab) return false;
      }
      return true;
    },
  };
  return buildFromSource(nodes, rng, src, d2, spec);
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

interface Bounds { minx: number; miny: number; maxx: number; maxy: number }

function boundsOf(e: RoadEdge): Bounds {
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
  return { minx, miny, maxx, maxy };
}

function overlaps(b: Bounds, x0: number, y0: number, x1: number, y1: number): boolean {
  return b.maxx >= x0 && b.minx <= x1 && b.maxy >= y0 && b.miny <= y1;
}

/** Reference query: loops every road. */
export function roadsInRectNaive(w: MacroWorld, x0: number, y0: number, x1: number, y1: number): RoadEdge[] {
  const out: RoadEdge[] = [];
  for (const e of w.roads) {
    if (overlaps(boundsOf(e), x0, y0, x1, y1)) out.push(e);
  }
  return out;
}

interface RoadIndex {
  bounds: Bounds[];
  buckets: Map<string, number[]>; // "bx,by" -> edge indices, ascending
}

const roadIndexCache = new WeakMap<MacroWorld, RoadIndex>();

function roadIndex(w: MacroWorld): RoadIndex {
  let idx = roadIndexCache.get(w);
  if (idx) return idx;
  const bounds: Bounds[] = [];
  const buckets = new Map<string, number[]>();
  w.roads.forEach((e, i) => {
    const b = boundsOf(e);
    bounds.push(b);
    if (!Number.isFinite(b.minx) || !Number.isFinite(b.miny)) return; // empty polyline: never matches
    for (let bx = Math.floor(b.minx / BUCKET); bx <= Math.floor(b.maxx / BUCKET); bx++) {
      for (let by = Math.floor(b.miny / BUCKET); by <= Math.floor(b.maxy / BUCKET); by++) {
        const key = `${bx},${by}`;
        let list = buckets.get(key);
        if (!list) {
          list = [];
          buckets.set(key, list);
        }
        list.push(i);
      }
    }
  });
  idx = { bounds, buckets };
  roadIndexCache.set(w, idx);
  return idx;
}

/** Edges whose bounding box touches the inclusive world-tile rect, in edge order. */
export function roadsInRect(w: MacroWorld, x0: number, y0: number, x1: number, y1: number): RoadEdge[] {
  if (![x0, y0, x1, y1].every(Number.isFinite)) return roadsInRectNaive(w, x0, y0, x1, y1);
  const idx = roadIndex(w);
  // Any edge overlapping the rect has a bucket range that meets the rect's bucket range.
  const loX = Math.min(x0, x1);
  const hiX = Math.max(x0, x1);
  const loY = Math.min(y0, y1);
  const hiY = Math.max(y0, y1);
  const hits = new Set<number>();
  for (let bx = Math.floor(loX / BUCKET); bx <= Math.floor(hiX / BUCKET); bx++) {
    for (let by = Math.floor(loY / BUCKET); by <= Math.floor(hiY / BUCKET); by++) {
      const list = idx.buckets.get(`${bx},${by}`);
      if (list) for (const i of list) hits.add(i);
    }
  }
  const out: RoadEdge[] = [];
  for (const i of [...hits].sort((a, b) => a - b)) {
    if (overlaps(idx.bounds[i], x0, y0, x1, y1)) out.push(w.roads[i]);
  }
  return out;
}

/**
 * GnomeZ 3 E3.3: one spur per site, from the nearest settlement node to the site's entrance (siteEntrance in
 * sitePlacement.ts), of the pack's rules.road class. Spurs are RoadEdges with a === b === the node id (so every
 * edge keeps valid node ids); city.ts draws a street from that node toward the spur. E3 foundation stub: returns [].
 */
export function routeSiteRoads(
  nodes: SettlementNode[],
  sites: readonly PlacedSite[],
  packs: readonly SitePack[],
  spec: WorldSpec,
  rng: Rng,
): RoadEdge[] {
  if (nodes.length === 0) return [];
  const out: RoadEdge[] = [];
  for (const site of sites) {
    const pack = packs.find((p) => p.id === site.id);
    if (!pack) continue;
    const end = siteEntrance(site, pack);
    let best = nodes[0];
    let bestD = Infinity;
    for (const nd of nodes) {
      const d = (nd.x - end.x) * (nd.x - end.x) + (nd.y - end.y) * (nd.y - end.y);
      if (d < bestD) {
        bestD = d;
        best = nd;
      }
    }
    const dx = end.x - best.x;
    const dy = end.y - best.y;
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    const px = -dy / len;
    const py = dx / len;
    const pts = new Int32Array(10);
    const put = (i: number, x: number, y: number): void => {
      const [cx, cy] = clampInside(spec, Math.round(x), Math.round(y));
      pts[i * 2] = cx;
      pts[i * 2 + 1] = cy;
    };
    put(0, best.x, best.y);
    for (let i = 1; i <= 3; i++) {
      const t = i / 4;
      const off = rng.range(-0.03, 0.03) * len;
      put(i, best.x + dx * t + px * off, best.y + dy * t + py * off);
    }
    put(4, end.x, end.y);
    out.push({ a: best.id, b: best.id, cls: pack.rules.road, pts });
  }
  return out;
}
