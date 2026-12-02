// The shape of Hedgeworth's fairways (pure, world metres): a smooth centreline that rounds the doglegs, a half width that
// varies (a neck after the tee, landing areas, a waist, a flare into an apron round the green) and soft edge wobble.
// greens.ts draws it and course.ts plays it, so the lie is whatever the grass shows.
import { HOLES, distToLine, type HedgeworthHole } from './types';

export interface FairwaySample {
  /** Metres along the shaped centreline (from the tee side of the centreline's own start). */
  s: number;
  x: number;
  z: number;
  /** Unit normal to the left of the direction of travel: (-dz, dx). */
  nx: number;
  nz: number;
  /** Half the fairway's width at this point, metres. */
  half: number;
}

type Pt = { x: number; z: number };

/** Corner cutting: each pass replaces every corner by two points at 1/4 and 3/4 of its segments (ends stay put). */
function chaikin(pts: readonly Pt[], passes: number): Pt[] {
  let cur = pts.map((p) => ({ x: p.x, z: p.z }));
  for (let k = 0; k < passes; k++) {
    const next: Pt[] = [cur[0]];
    for (let i = 0; i < cur.length - 1; i++) {
      const a = cur[i], b = cur[i + 1];
      next.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 });
      next.push({ x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 });
    }
    next.push(cur[cur.length - 1]);
    cur = next;
  }
  return cur;
}

const smooth = (u: number): number => { const t = Math.min(1, Math.max(0, u)); return t * t * (3 - 2 * t); };

/** Half width as a fraction of fairwayWidth / 2, by how far along (0 = start, 1 = green) and the hole's par. */
const PROFILES: Record<number, readonly (readonly [number, number])[]> = {
  3: [[0, 0.45], [0.5, 1], [0.8, 0.65], [1, 0.6]],
  4: [[0, 0.4], [0.18, 0.55], [0.38, 0.95], [0.53, 1], [0.66, 0.92], [0.82, 0.6], [1, 0.6]],
  5: [[0, 0.4], [0.15, 0.95], [0.4, 1], [0.56, 0.62], [0.75, 1], [0.88, 0.6], [1, 0.6]],
};
function profile(par: number, t: number): number {
  const keys = PROFILES[par] ?? PROFILES[4];
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, v0] = keys[i], [t1, v1] = keys[i + 1];
    if (t <= t1) return v0 + (v1 - v0) * smooth((t - t0) / (t1 - t0));
  }
  return keys[keys.length - 1][1];
}

const FLARE_M = 14;

/** The fairway's samples every `step` metres from the hole's fairwayStart to the green's apron. */
export function fairwaySamples(h: HedgeworthHole, step = 1.5): FairwaySample[] {
  const line = chaikin(h.path, 5);
  const cum: number[] = [0];
  for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].z - line[i - 1].z));
  const L = cum[cum.length - 1];
  const at = (s: number): Pt => {
    const c = Math.min(L, Math.max(0, s));
    let i = 1;
    while (i < cum.length - 1 && cum[i] < c) i++;
    const seg = cum[i] - cum[i - 1] || 1;
    const t = (c - cum[i - 1]) / seg;
    return { x: line[i - 1].x + (line[i].x - line[i - 1].x) * t, z: line[i - 1].z + (line[i].z - line[i - 1].z) * t };
  };

  const H = h.fairwayWidth / 2;
  const r = h.green.r;
  const apronR = r + 2.5; // the apron hugs the fringe on the approach side
  const dEnd = 0.35 * apronR; // the strip stops this far short of the green's centre
  const W = 0.7 * apronR;
  const dStar = Math.sqrt(apronR * apronR - W * W); // where the apron's circle meets the flare
  const sStart = Math.min(h.fairwayStart, L * 0.5);
  const sEnd = L - dEnd;
  const phase = h.number * 1.7;
  const amp = Math.min(2, 0.1 * H);
  const lambda = 70;

  const ss: number[] = [];
  for (let s = sStart; s < sEnd - 0.5 * step; s += step) ss.push(s);
  ss.push(sEnd);

  // Centreline with a gentle sway (zero at both ends), then normals from its own direction.
  const centre = ss.map((s) => {
    const p = at(s);
    const a = at(s - 0.5), b = at(s + 0.5);
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const t = (s - sStart) / Math.max(1, sEnd - sStart);
    const off = amp * Math.sin((2 * Math.PI * s) / lambda + phase) * Math.sin(Math.PI * t);
    return { x: p.x + (-(b.z - a.z) / l) * off, z: p.z + ((b.x - a.x) / l) * off };
  });
  const out: FairwaySample[] = centre.map((p, i) => {
    const a = centre[Math.max(0, i - 1)], b = centre[Math.min(centre.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { s: ss[i], x: p.x, z: p.z, nx: -(b.z - a.z) / l, nz: (b.x - a.x) / l, half: 0 };
  });

  // Raw half widths: the par's profile, the apron at the green, a little edge wobble.
  const raw = out.map((p) => {
    const t = (p.s - sStart) / Math.max(1, sEnd - sStart);
    let half = profile(h.par, t) * H;
    half *= 1 + 0.04 * Math.sin(0.23 * p.s + phase) + 0.02 * Math.sin(0.61 * p.s + 2 * phase);
    const d = L - p.s;
    if (d < dStar) return Math.sqrt(apronR * apronR - d * d);
    const f = smooth((d - dStar) / FLARE_M);
    return W + (half - W) * f;
  });

  // Keep every edge inside the band scenery avoids (outside the green's zone), then soften what the clamp left rough.
  const inBand = (p: FairwaySample, half: number): boolean =>
    [-1, 1].every((sg) => distToLine(h.path, p.x + p.nx * half * sg, p.z + p.nz * half * sg).dist <= H);
  const clamp = out.map((p, i) => {
    if (Math.hypot(p.x - h.green.x, p.z - h.green.z) < r + 3) return raw[i];
    if (inBand(p, raw[i])) return raw[i];
    let lo = 0, hi = raw[i];
    for (let k = 0; k < 14; k++) { const mid = (lo + hi) / 2; if (inBand(p, mid)) lo = mid; else hi = mid; }
    return lo;
  });
  out.forEach((p, i) => {
    const a = clamp[Math.max(0, i - 1)], b = clamp[Math.min(clamp.length - 1, i + 1)];
    p.half = Math.min(clamp[i], (a + 2 * clamp[i] + b) / 4);
  });
  return out;
}

// ---- Membership ---------------------------------------------------------------------------------------------------------
interface Cached { samples: FairwaySample[]; x0: number; x1: number; z0: number; z1: number }
const cache = new Map<number, Cached>();
function cached(h: HedgeworthHole): Cached {
  let c = cache.get(h.index);
  if (!c) {
    const samples = fairwaySamples(h);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const s of samples) {
      x0 = Math.min(x0, s.x - s.half); x1 = Math.max(x1, s.x + s.half);
      z0 = Math.min(z0, s.z - s.half); z1 = Math.max(z1, s.z + s.half);
    }
    c = { samples, x0: x0 - 1, x1: x1 + 1, z0: z0 - 1, z1: z1 + 1 };
    cache.set(h.index, c);
  }
  return c;
}

/** True when world (x, z) is inside this hole's fairway shape (the nearest centreline segment, half width interpolated). */
export function inFairway(h: HedgeworthHole, x: number, z: number): boolean {
  const c = cached(h);
  if (x < c.x0 || x > c.x1 || z < c.z0 || z > c.z1) return false;
  const P = c.samples;
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const l2 = dx * dx + dz * dz || 1;
    const t = ((x - a.x) * dx + (z - a.z) * dz) / l2;
    if (t < 0 && i > 0) continue; // the previous segment owns it
    if (t > 1 && i < P.length - 2) continue;
    if (t < 0 || t > 1) return false; // past the flat ends
    const px = a.x + dx * t, pz = a.z + dz * t;
    const half = a.half + (b.half - a.half) * t;
    const d = Math.hypot(x - px, z - pz);
    if (d <= half) return true;
  }
  return false;
}

/** True when world (x, z) is inside any hole's fairway shape. */
export function fairwayAt(x: number, z: number): boolean {
  for (const h of HOLES) if (inFairway(h, x, z)) return true;
  return false;
}
