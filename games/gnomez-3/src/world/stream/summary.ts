// Far-world population summaries (E4a): a seed-derived baseline per chunk, the awake set, and the cold sweep.
// Pure integer math. Same input, identical output. No randomness, no wall clock.
import type { MacroWorld } from '../types';
import { nodesInRect } from '../spatial';
import { hash2, mixSeed } from '../rng';
import { CHUNK, SWEEP_TICKS, chunkXY, chunksPerSide } from './types';
import type { ChunkId, ChunkStore, ChunkSummary, PopulationDensity, WindowState } from './types';

// Animal carrying-capacity weights per Biome (WATER, GRASS, FOREST, HILLS, MOUNTAIN, SWAMP).
const ANIMAL_W = [5, 100, 130, 60, 20, 60];
const FOOD_B = [10, 80, 100, 50, 20, 70];
const WATER_B = [255, 120, 140, 100, 80, 200];
const BIRTH_CAP = 20000;   // per-chunk human guard for births
export const AWAKE_RANGE = 4;     // Chebyshev distance (in chunks) from the window that counts as awake
const CHUNK_AREA = CHUNK * CHUNK; // 262144

/** Settlement share of one chunk, 0..1000 (overlap of its area with settlement circles), plus its military count. */
function chunkShare(w: MacroWorld, cx: number, cy: number): { share: number; military: number } {
  const x0 = cx * CHUNK, y0 = cy * CHUNK;
  const x1 = x0 + CHUNK - 1, y1 = y0 + CHUNK - 1;
  let overlap = 0;
  let military = 0;
  for (const n of nodesInRect(w, x0, y0, x1, y1)) {
    const r = n.radius;
    const ox = Math.min(n.x + r, x1) - Math.max(n.x - r, x0) + 1;
    const oy = Math.min(n.y + r, y1) - Math.max(n.y - r, y0) + 1;
    if (ox > 0 && oy > 0) overlap += ox * oy;
    if (n.kind === 'military') military++;
  }
  return { share: Math.min(1000, Math.floor((overlap * 1000) / CHUNK_AREA)), military };
}

interface RegionWeights { h: number[]; z: number[]; hSum: number; zSum: number } // four chunks in order (0,0) (1,0) (0,1) (1,1)
const weightCache = new WeakMap<MacroWorld, Map<number, RegionWeights>>();

/**
 * Human and zombie weights of a region's four chunks, normalised over the region so that the four
 * chunk totals sum to the preset density exactly (up to floor rounding). Settlement share raises a
 * chunk's weight; an empty chunk still gets 1000 so no chunk is zeroed out.
 */
function regionWeights(w: MacroWorld, rx: number, ry: number): RegionWeights {
  const regions = w.spec.regions;
  let perWorld = weightCache.get(w);
  if (!perWorld) {
    perWorld = new Map();
    weightCache.set(w, perWorld);
  }
  const key = ry * regions + rx;
  const hit = perWorld.get(key);
  if (hit) return hit;
  const h: number[] = [];
  const z: number[] = [];
  for (let sub = 0; sub < 4; sub++) {
    const { share } = chunkShare(w, rx * 2 + (sub & 1), ry * 2 + (sub >> 1));
    h.push(1000 + 3 * share);
    z.push(1000 + 2 * share);
  }
  const rw: RegionWeights = { h, z, hSum: h[0] + h[1] + h[2] + h[3], zSum: z[0] + z[1] + z[2] + z[3] };
  perWorld.set(key, rw);
  return rw;
}

export function baselineSummary(w: MacroWorld, id: ChunkId, density: PopulationDensity): ChunkSummary {
  const regions = w.spec.regions;
  const { cx, cy } = chunkXY(id, regions);
  const rx = cx >> 1, ry = cy >> 1;
  const b = w.regionBiome[ry * regions + rx];
  const sub = (cy & 1) * 2 + (cx & 1);
  const { share, military } = chunkShare(w, cx, cy);
  const rw = regionWeights(w, rx, ry);

  // Region-normalised totals: the four chunks of a region sum to density.humans / density.zombies.
  const humans = Math.floor((density.humans * rw.h[sub]) / rw.hSum);
  const zombies = Math.floor((density.zombies * rw.z[sub]) / rw.zSum);

  // Animals keep their biome-weighted carrying capacity (not normalised per region by design).
  const a4 = Math.floor(density.animals / 4);
  const total = Math.floor((a4 * ANIMAL_W[b] * (1000 - share)) / 100000);
  const deer = Math.floor((total * 50) / 100);
  const wolves = Math.floor((total * 20) / 100);
  const boars = total - deer - wolves;

  return {
    id,
    humans,
    zombies,
    infected: 0,
    deer,
    wolves,
    boars,
    food: FOOD_B[b],
    water: WATER_B[b],
    gear: Math.min(255, (share >> 2) + 40 * military),
    factions: [],
    lastSweep: 0,
    touched: false,
  };
}

const GOBLIN_MIN = 0.05, GOBLIN_MAX = 0.40; // goblin share of humans, by region
const GOBLIN_SALT = 0x60b1;

/**
 * Goblin share of the humans in region (rx, ry), in [0.05, 0.40]. Smooth region noise: bilinear
 * interpolation of hash values on a lattice of 2-region cells. Pure and deterministic.
 */
export function goblinShare(seed: number, rx: number, ry: number): number {
  const s = mixSeed(seed, GOBLIN_SALT);
  const gx = rx / 2, gy = ry / 2;
  const x0 = Math.floor(gx), y0 = Math.floor(gy);
  const fx = gx - x0, fy = gy - y0;
  const v00 = hash2(x0, y0, s), v10 = hash2(x0 + 1, y0, s);
  const v01 = hash2(x0, y0 + 1, s), v11 = hash2(x0 + 1, y0 + 1, s);
  const top = v00 + (v10 - v00) * fx;
  const bottom = v01 + (v11 - v01) * fx;
  const t = Math.min(1, Math.max(0, top + (bottom - top) * fy));
  return Math.min(GOBLIN_MAX, Math.max(GOBLIN_MIN, GOBLIN_MIN + (GOBLIN_MAX - GOBLIN_MIN) * t));
}

/** Awake chunks: every touched chunk plus every chunk within AWAKE_RANGE of the window, minus the window's own four. */
export function awakeChunks(s: ChunkStore, regions: number, win: WindowState): ChunkId[] {
  const side = chunksPerSide(regions);
  const wx0 = Math.floor(win.originX / CHUNK);
  const wy0 = Math.floor(win.originY / CHUNK);
  const set = new Set<ChunkId>(s.touchedIds());

  const cyLo = Math.max(0, wy0 - AWAKE_RANGE), cyHi = Math.min(side - 1, wy0 + 1 + AWAKE_RANGE);
  const cxLo = Math.max(0, wx0 - AWAKE_RANGE), cxHi = Math.min(side - 1, wx0 + 1 + AWAKE_RANGE);
  for (let cy = cyLo; cy <= cyHi; cy++) {
    for (let cx = cxLo; cx <= cxHi; cx++) {
      const dx = Math.max(0, wx0 - cx, cx - (wx0 + 1));
      const dy = Math.max(0, wy0 - cy, cy - (wy0 + 1));
      if (Math.max(dx, dy) <= AWAKE_RANGE) set.add(cy * side + cx);
    }
  }
  for (let cy = wy0; cy <= wy0 + 1; cy++) {
    for (let cx = wx0; cx <= wx0 + 1; cx++) {
      if (cx >= 0 && cy >= 0 && cx < side && cy < side) set.delete(cy * side + cx);
    }
  }
  return [...set].sort((a, b) => a - b);
}

// Tiered sweep cadence (E7): a chunk's population step runs every `period` sweeps, where the period
// grows with its Chebyshev distance from the window. Near chunks run every sweep; far chunks run less often.
export const TIER_MID_RANGE = 16; // chunks: up to this distance the mid period applies
const TIER_MID_PERIOD = 4;
const TIER_FAR_PERIOD = 16;

/** Sweep period (in SWEEP_TICKS units) for a chunk at Chebyshev distance `dist` from the window. */
export function sweepPeriod(dist: number): number {
  if (dist <= AWAKE_RANGE) return 1;
  if (dist <= TIER_MID_RANGE) return TIER_MID_PERIOD;
  return TIER_FAR_PERIOD;
}

/**
 * Chunks due for a population sweep at `tick`. Every chunk in the world is eligible (touched or not),
 * except the window's own four chunks (kernel-resident) and chunks whose agents sit in warm records.
 * Each chunk runs when `(tick / SWEEP_TICKS + id) % period === 0`, so due chunks are spread across sweeps.
 * Pure integer math: same inputs, same output.
 */
export function sweepDue(regions: number, win: WindowState, tick: number, warm: ReadonlySet<ChunkId>): ChunkId[] {
  const side = chunksPerSide(regions);
  const wx0 = Math.floor(win.originX / CHUNK);
  const wy0 = Math.floor(win.originY / CHUNK);
  const index = Math.floor(tick / SWEEP_TICKS);
  const out: ChunkId[] = [];
  for (let cy = 0; cy < side; cy++) {
    const dy = Math.max(0, wy0 - cy, cy - (wy0 + 1));
    for (let cx = 0; cx < side; cx++) {
      const dx = Math.max(0, wx0 - cx, cx - (wx0 + 1));
      const dist = Math.max(dx, dy);
      if (dist === 0) continue; // resident in the kernel window
      const id = cy * side + cx;
      if (warm.has(id)) continue;
      const period = sweepPeriod(dist);
      if ((index + id) % period === 0) out.push(id);
    }
  }
  return out;
}

function grow(n: number, cap: number): number {
  if (n < cap) return Math.min(cap, n + Math.max(1, (cap - n) >> 4));
  return n - ((n - cap) >> 4);
}

/** One population step for every awake chunk not yet swept at `tick`: infection, births, animals, then diffusion. */
export function sweepSummaries(
  s: ChunkStore,
  w: MacroWorld,
  tick: number,
  awake: ChunkId[],
  opts?: { births?: boolean },
): void {
  const births = opts?.births !== false;

  // Sorted, de-duplicated, skipping chunks already swept at this tick. Snapshot copies carry the step.
  const ids = [...new Set(awake)].sort((a, b) => a - b);
  const snap: ChunkSummary[] = [];
  for (const id of ids) {
    const cur = s.summary(id);
    if (cur.lastSweep >= tick) continue;
    snap.push({ ...cur, factions: cur.factions.map((f) => ({ ...f })) });
  }
  const n = snap.length;
  const idx = new Map<ChunkId, number>();
  for (let i = 0; i < n; i++) idx.set(snap[i].id, i);

  // 1. Local step per chunk.
  for (let i = 0; i < n; i++) {
    const c = snap[i];
    const bites = Math.min(c.humans, Math.floor((c.zombies * c.humans) / (c.humans + c.zombies + 1)) >> 4);
    c.humans -= bites;
    c.infected += bites;
    const turned = (c.infected + 1) >> 1;
    c.infected -= turned;
    c.zombies += turned;

    if (births) {
      if (c.food > 20 && c.humans < BIRTH_CAP) {
        c.humans = Math.min(BIRTH_CAP, c.humans + (c.humans >> 7));
      }
      const cap = s.baseline(c.id);
      c.deer = grow(c.deer, cap.deer);
      c.wolves = grow(c.wolves, cap.wolves);
      c.boars = grow(c.boars, cap.boars);
    }
  }

  // 2. Diffusion on the post-step values. Flows are computed first and applied after, so order does not matter.
  const side = chunksPerSide(w.spec.regions);
  const dH = new Float64Array(n);
  const dZ = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const A = snap[i];
    const cx = A.id % side;
    const cy = Math.floor(A.id / side);
    const nbrs: Array<[number, number]> = [
      [cx, cy - 1], // N
      [cx + 1, cy], // E
      [cx, cy + 1], // S
      [cx - 1, cy], // W
    ];
    for (const [nx, ny] of nbrs) {
      if (nx < 0 || ny < 0 || nx >= side || ny >= side) continue;
      const j = idx.get(ny * side + nx);
      if (j === undefined) continue;
      const B = snap[j];
      if (B.humans > A.humans) {
        const mz = A.zombies >> 6;
        dZ[i] -= mz;
        dZ[j] += mz;
      }
      if (B.food > A.food) {
        const mh = A.humans >> 6;
        dH[i] -= mh;
        dH[j] += mh;
      }
    }
  }
  for (let i = 0; i < n; i++) {
    snap[i].humans += dH[i];
    snap[i].zombies += dZ[i];
  }

  // 3. Write back.
  for (let i = 0; i < n; i++) {
    s.setSummary({ ...snap[i], lastSweep: tick, touched: true });
  }
}
