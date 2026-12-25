// City layout: arterials from the node centre, binary block subdivision, lots cut from blocks, zoning.
// Pure function of (w, nodeId). Coordinates are WORLD tiles. Deterministic: seeded RNG only.
import { archetypeForLot, districtStyleFor } from './archetypes';
import { makeRng, mixSeed } from './rng';
import { ROAD_WIDTH, forEachRoadTile } from './tiles';
import type { CityLayout, Lot, MacroWorld, RoadClass, RoadEdge, SettlementKind, Zone } from './types';

const BLOCK_MAX: Record<SettlementKind, number> = { hamlet: 24, town: 32, city: 40, military: 44, industrial: 44 };
const MIN_LOT = 10;
const CLEARANCE = 4; // tiles between a block edge and its lots (street clearance)
// Hamlets (and towns under 40 tiles) are only 16-39 tiles in radius: with the full clearance and lot size most of them (70 of 128 in a 16-region world)
// got no lot at all, so the nearest settlement had no buildings or search spots. Smaller lots and clearance for them.
const HAMLET_MIN_LOT = 7;
const HAMLET_CLEARANCE = 3;

/** Rectangle with inclusive start and exclusive end (x1, y1 exclusive). */
interface Rect { x0: number; y0: number; x1: number; y1: number }

interface PendingLot { x: number; y: number; w: number; h: number; block: Rect }

export function layoutCity(w: MacroWorld, nodeId: number): CityLayout {
  const n = w.nodes[nodeId];
  const rng = makeRng(mixSeed(w.spec.seed, nodeId, 0xC17E));
  const cx = Math.round(n.x);
  const cy = Math.round(n.y);
  const r = Math.round(n.radius);
  // City square, inclusive: [cx - r, cx + r] on both axes. Stored with an exclusive end.
  const sq: Rect = { x0: cx - r, y0: cy - r, x1: cx + r + 1, y1: cy + r + 1 };
  const streets: RoadEdge[] = [];

  // 1. Arterials: straight from the centre toward each macro road's next point, ending at radius r.
  for (const road of w.roads) {
    if (road.a !== nodeId && road.b !== nodeId) continue;
    const p = road.pts;
    const m = p.length;
    if (m < 4) continue;
    const towardA = road.a === nodeId;
    const nx = towardA ? p[2] : p[m - 4];
    const ny = towardA ? p[3] : p[m - 3];
    const dx = nx - cx;
    const dy = ny - cy;
    const len = Math.sqrt(dx * dx + dy * dy);
    if (len === 0) continue;
    const ex = clamp(Math.round(cx + (dx / len) * r), sq.x0, sq.x1 - 1);
    const ey = clamp(Math.round(cy + (dy / len) * r), sq.y0, sq.y1 - 1);
    const cls: RoadClass = road.cls === 'lane' ? 'lane' : 'arterial';
    streets.push({ a: nodeId, b: towardA ? road.b : road.a, cls, pts: Int32Array.of(cx, cy, ex, ey) });
  }

  // 2. Blocks: recursive binary subdivision. Every split line becomes a street.
  const blockMax = BLOCK_MAX[n.kind];
  const splitCls: RoadClass = n.kind === 'hamlet' ? 'lane' : 'street';
  const blocks: Rect[] = [];
  const subdivide = (rc: Rect): void => {
    const bw = rc.x1 - rc.x0;
    const bh = rc.y1 - rc.y0;
    if (bw < blockMax && bh < blockMax) {
      blocks.push(rc);
      return;
    }
    const frac = rng.range(0.4, 0.6);
    if (bw >= bh) {
      const s = rc.x0 + Math.round(bw * frac);
      streets.push({ a: nodeId, b: nodeId, cls: splitCls, pts: Int32Array.of(s, rc.y0, s, rc.y1 - 1) });
      subdivide({ x0: rc.x0, y0: rc.y0, x1: s, y1: rc.y1 });
      subdivide({ x0: s, y0: rc.y0, x1: rc.x1, y1: rc.y1 });
    } else {
      const s = rc.y0 + Math.round(bh * frac);
      streets.push({ a: nodeId, b: nodeId, cls: splitCls, pts: Int32Array.of(rc.x0, s, rc.x1 - 1, s) });
      subdivide({ x0: rc.x0, y0: rc.y0, x1: rc.x1, y1: s });
      subdivide({ x0: rc.x0, y0: s, x1: rc.x1, y1: rc.y1 });
    }
  };
  subdivide(sq);

  // Keep only leaf blocks whose centre lies inside the node's circle.
  const kept = blocks.filter((b) => {
    const mx = b.x0 + Math.floor((b.x1 - b.x0) / 2);
    const my = b.y0 + Math.floor((b.y1 - b.y0) / 2);
    return (mx - cx) * (mx - cx) + (my - cy) * (my - cy) <= r * r;
  });

  // 3. Lots: shrink each block by the clearance, cut along the long side.
  const pending: PendingLot[] = [];
  const small = n.kind === 'hamlet' || r < 40;
  const MIN = small ? HAMLET_MIN_LOT : MIN_LOT;
  const CLR = small ? HAMLET_CLEARANCE : CLEARANCE;
  const [lotLo, lotHi] = small ? [8, 14] : [14, 26];
  for (const b of kept) {
    const ax0 = b.x0 + CLR;
    const ay0 = b.y0 + CLR;
    const ax1 = b.x1 - CLR;
    const ay1 = b.y1 - CLR;
    const aw = ax1 - ax0;
    const ah = ay1 - ay0;
    if (aw < MIN || ah < MIN) continue;
    if (aw >= ah) {
      let cur = ax0;
      while (ax1 - cur >= MIN) {
        const rem = ax1 - cur;
        const lw = Math.min(Math.round(rng.range(lotLo, lotHi)), rem);
        pending.push({ x: cur, y: ay0, w: lw, h: ah, block: b });
        cur += lw;
      }
    } else {
      let cur = ay0;
      while (ay1 - cur >= MIN) {
        const rem = ay1 - cur;
        const lh = Math.min(Math.round(rng.range(lotLo, lotHi)), rem);
        pending.push({ x: ax0, y: cur, w: aw, h: lh, block: b });
        cur += lh;
      }
    }
  }

  // Drop lots that touch any street (arterials cross blocks). Rasterise streets into a mask over the square.
  const mw = sq.x1 - sq.x0;
  const mh = sq.y1 - sq.y0;
  const mask = new Uint8Array(mw * mh);
  const mark = (x: number, y: number): void => {
    const mx = x - sq.x0;
    const my = y - sq.y0;
    if (mx >= 0 && my >= 0 && mx < mw && my < mh) mask[my * mw + mx] = 1;
  };
  for (const s of streets) {
    const width = ROAD_WIDTH[s.cls];
    const p = s.pts;
    for (let i = 0; i + 3 < p.length; i += 2) {
      traceLine(p[i], p[i + 1], p[i + 2], p[i + 3], (x, y) => forEachRoadTile(x, y, width, mark));
    }
  }
  const clear = (p: PendingLot): boolean => {
    for (let y = p.y; y < p.y + p.h; y++) {
      for (let x = p.x; x < p.x + p.w; x++) {
        if (mask[(y - sq.y0) * mw + (x - sq.x0)]) return false;
      }
    }
    return true;
  };

  // Fallback: a settlement is never empty. When streets and arterials ate every lot, put one MIN-sized lot on the clear spot nearest the centre.
  if (pending.every((p) => !clear(p))) {
    let best: PendingLot | null = null;
    let bd = Infinity;
    for (let y = sq.y0; y + MIN <= sq.y1; y++) {
      for (let x = sq.x0; x + MIN <= sq.x1; x++) {
        const d = (x + MIN / 2 - cx) * (x + MIN / 2 - cx) + (y + MIN / 2 - cy) * (y + MIN / 2 - cy);
        if (d >= bd || d > r * r) continue;
        const cand: PendingLot = { x, y, w: MIN, h: MIN, block: { x0: x - 1, y0: y - 1, x1: x + MIN + 1, y1: y + MIN + 1 } };
        if (clear(cand)) { best = cand; bd = d; }
      }
    }
    if (best) pending.push(best);
  }

  // 4-6. Zone, door, id and seed.
  const lots: Lot[] = [];
  let k = 0;
  for (const p of pending) {
    if (!clear(p)) continue;
    const lotCx = p.x + p.w / 2;
    const lotCy = p.y + p.h / 2;
    const d = r > 0 ? Math.sqrt((lotCx - cx) * (lotCx - cx) + (lotCy - cy) * (lotCy - cy)) / r : 0;
    const lot: Lot = {
      id: nodeId * 100000 + k,
      x: p.x,
      y: p.y,
      w: p.w,
      h: p.h,
      zone: zoneFor(n.kind, d, k),
      door: doorFor(p, p.block),
      seed: mixSeed(w.spec.seed, nodeId, k),
    };
    // World revamp: a district style per settlement (per ring of a city), then the archetype picked from the zone.
    const ring = n.kind === 'city' && d >= 0.6 ? 1 : 0;
    lot.style = districtStyleFor(w.spec.seed, nodeId, n.kind, ring);
    lot.arch = archetypeForLot(lot).id;
    lots.push(lot);
    k++;
  }

  return { nodeId, streets, lots };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Zone by kind and distance (fraction of radius). `k` is the lot counter; "every Nth" means (k + 1) % N === 0. */
function zoneFor(kind: SettlementKind, d: number, k: number): Zone {
  const nth = (every: number): boolean => (k + 1) % every === 0;
  switch (kind) {
    case 'city':
      if (d < 0.35) return 'com';
      if (d < 0.75) return nth(6) ? 'park' : 'res';
      return nth(4) ? 'res' : 'ind';
    case 'town':
      if (d < 0.3) return 'com';
      return nth(8) ? 'park' : 'res';
    case 'hamlet':
      return nth(3) ? 'farm' : 'res';
    case 'military':
      return nth(5) ? 'park' : 'mil';
    case 'industrial':
      return nth(6) ? 'com' : 'ind';
  }
}

/** Door side (0 N, 1 E, 2 S, 3 W): the side with the smallest gap to the block edge; ties go to the lowest index. */
function doorFor(p: PendingLot, b: Rect): 0 | 1 | 2 | 3 {
  const gaps = [
    p.y - b.y0, // N
    b.x1 - (p.x + p.w), // E
    b.y1 - (p.y + p.h), // S
    p.x - b.x0, // W
  ];
  let best = 0;
  for (let i = 1; i < 4; i++) if (gaps[i] < gaps[best]) best = i;
  return best as 0 | 1 | 2 | 3;
}

/** Bresenham line, both ends included. */
function traceLine(x0: number, y0: number, x1: number, y1: number, visit: (x: number, y: number) => void): void {
  const dx = Math.abs(x1 - x0);
  const sx = x0 < x1 ? 1 : -1;
  const dy = -Math.abs(y1 - y0);
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    visit(x0, y0);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}
