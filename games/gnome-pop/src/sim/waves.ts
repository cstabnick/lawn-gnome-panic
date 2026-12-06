import type { SpawnEvent } from './types';
import type { DrifterTier } from '../config';
import { WAVE_COUNT } from '../config';

/**
 * Wave design. Tune here, not in the code below.
 *
 * Each wave is a list of groups. A group releases `count` drifters of one `tier`,
 * the first at `startMs` and then one every `gapMs` (all times are ms from the wave start).
 * Keep two groups of the SAME tier from overlapping in time, and keep every gap >= 80 ms.
 * Waves are sorted by time when they are spawned, so the order of the groups does not matter.
 *
 * Layer totals per drifter (see layerTotal in config.ts): red 1, blue 2, green 3, yellow 4,
 * pink 5, bunch 26, big float 304.
 */
interface Group {
  tier: DrifterTier;
  count: number;
  gapMs: number;
  startMs: number;
}

const WAVES: readonly (readonly Group[])[] = [
  // 1: red only, the easy opener
  [{ tier: 0, count: 20, gapMs: 700, startMs: 0 }],
  // 2: a long line of reds
  [{ tier: 0, count: 30, gapMs: 500, startMs: 0 }],
  // 3: first blues join
  [
    { tier: 0, count: 20, gapMs: 700, startMs: 0 },
    { tier: 1, count: 5, gapMs: 1500, startMs: 2000 },
  ],
  // 4: more blues
  [
    { tier: 0, count: 20, gapMs: 600, startMs: 0 },
    { tier: 1, count: 10, gapMs: 1000, startMs: 1000 },
  ],
  // 5: first greens
  [
    { tier: 0, count: 15, gapMs: 600, startMs: 0 },
    { tier: 1, count: 12, gapMs: 900, startMs: 500 },
    { tier: 2, count: 3, gapMs: 1800, startMs: 4000 },
  ],
  // 6: blues and greens grow
  [
    { tier: 0, count: 10, gapMs: 600, startMs: 0 },
    { tier: 1, count: 14, gapMs: 800, startMs: 400 },
    { tier: 2, count: 6, gapMs: 1500, startMs: 3000 },
  ],
  // 7: greens and blues in bulk
  [
    { tier: 1, count: 16, gapMs: 700, startMs: 0 },
    { tier: 2, count: 12, gapMs: 600, startMs: 300 },
  ],
  // 8
  [
    { tier: 0, count: 10, gapMs: 500, startMs: 0 },
    { tier: 1, count: 18, gapMs: 600, startMs: 0 },
    { tier: 2, count: 14, gapMs: 550, startMs: 200 },
  ],
  // 9: first yellows
  [
    { tier: 1, count: 16, gapMs: 600, startMs: 0 },
    { tier: 2, count: 16, gapMs: 500, startMs: 150 },
    { tier: 3, count: 4, gapMs: 2000, startMs: 5000 },
  ],
  // 10
  [
    { tier: 1, count: 16, gapMs: 600, startMs: 0 },
    { tier: 2, count: 16, gapMs: 500, startMs: 150 },
    { tier: 3, count: 8, gapMs: 1200, startMs: 3000 },
  ],
  // 11: yellows take over
  [
    { tier: 1, count: 10, gapMs: 700, startMs: 0 },
    { tier: 2, count: 16, gapMs: 500, startMs: 150 },
    { tier: 3, count: 14, gapMs: 900, startMs: 0 },
  ],
  // 12: first pinks
  [
    { tier: 2, count: 14, gapMs: 500, startMs: 200 },
    { tier: 3, count: 18, gapMs: 800, startMs: 0 },
    { tier: 4, count: 3, gapMs: 2500, startMs: 3000 },
  ],
  // 13
  [
    { tier: 2, count: 12, gapMs: 500, startMs: 100 },
    { tier: 3, count: 20, gapMs: 700, startMs: 0 },
    { tier: 4, count: 4, gapMs: 2000, startMs: 2000 },
  ],
  // 14: first Drifter Bunches (2)
  [
    { tier: 3, count: 20, gapMs: 650, startMs: 0 },
    { tier: 4, count: 5, gapMs: 1800, startMs: 1500 },
    { tier: 5, count: 2, gapMs: 6000, startMs: 4000 },
  ],
  // 15: rush of reds
  [
    { tier: 4, count: 8, gapMs: 1200, startMs: 0 },
    { tier: 3, count: 20, gapMs: 600, startMs: 1000 },
    { tier: 5, count: 4, gapMs: 4000, startMs: 3000 },
    { tier: 0, count: 30, gapMs: 100, startMs: 20000 },
  ],
  // 16: rush of blues
  [
    { tier: 4, count: 10, gapMs: 1000, startMs: 0 },
    { tier: 3, count: 22, gapMs: 550, startMs: 800 },
    { tier: 5, count: 5, gapMs: 3500, startMs: 2000 },
    { tier: 1, count: 24, gapMs: 110, startMs: 18000 },
  ],
  // 17
  [
    { tier: 4, count: 12, gapMs: 900, startMs: 0 },
    { tier: 3, count: 24, gapMs: 500, startMs: 500 },
    { tier: 5, count: 6, gapMs: 3200, startMs: 1500 },
    { tier: 0, count: 30, gapMs: 90, startMs: 19000 },
    { tier: 1, count: 20, gapMs: 120, startMs: 21000 },
  ],
  // 18
  [
    { tier: 4, count: 12, gapMs: 850, startMs: 0 },
    { tier: 3, count: 26, gapMs: 480, startMs: 300 },
    { tier: 5, count: 7, gapMs: 3000, startMs: 1000 },
    { tier: 0, count: 30, gapMs: 100, startMs: 20000 },
    { tier: 1, count: 24, gapMs: 100, startMs: 22500 },
  ],
  // 19
  [
    { tier: 4, count: 14, gapMs: 800, startMs: 0 },
    { tier: 3, count: 26, gapMs: 450, startMs: 200 },
    { tier: 5, count: 8, gapMs: 2800, startMs: 800 },
    { tier: 0, count: 36, gapMs: 90, startMs: 19000 },
    { tier: 1, count: 28, gapMs: 110, startMs: 21500 },
  ],
  // 20: bunches, then one The Big Float near the end
  [
    { tier: 5, count: 8, gapMs: 2500, startMs: 0 },
    { tier: 4, count: 14, gapMs: 800, startMs: 500 },
    { tier: 3, count: 24, gapMs: 500, startMs: 1000 },
    { tier: 6, count: 1, gapMs: 2000, startMs: 33000 },
  ],
];

/** Shortest allowed gap between two spawns of the same tier, ms. */
const MIN_GAP_MS = 80;

/** Freeplay (waves past WAVE_COUNT): wave 20's groups, counts scaled up, gaps scaled down to keep the wave length. */
function freeplayGroups(wave: number): Group[] {
  const factor = 1 + (wave - WAVE_COUNT) * 0.25;
  return WAVES[WAVE_COUNT - 1].map((g) => ({
    ...g,
    count: Math.round(g.count * factor),
    gapMs: Math.max(MIN_GAP_MS, Math.round(g.gapMs / factor)),
  }));
}

function expand(groups: readonly Group[]): SpawnEvent[] {
  const out: SpawnEvent[] = [];
  for (const g of groups) {
    for (let i = 0; i < g.count; i++) {
      out.push({ atMs: g.startMs + i * g.gapMs, tier: g.tier });
    }
  }
  return out.sort((a, b) => a.atMs - b.atMs);
}

/** The drifters of wave `wave` (1-based), sorted by atMs. */
export function waveSpawns(wave: number): SpawnEvent[] {
  const n = Math.max(1, Math.floor(wave));
  const groups = n <= WAVE_COUNT ? WAVES[n - 1] : freeplayGroups(n);
  return expand(groups);
}
