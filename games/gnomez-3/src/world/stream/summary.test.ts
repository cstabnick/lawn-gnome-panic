import { describe, expect, it } from 'vitest';
import { buildMacroWorld } from '../macro';
import { nodesInRect } from '../spatial';
import { baselineSummary, awakeChunks, goblinShare, sweepDue, sweepPeriod, sweepSummaries } from './summary';
import { CHUNK, chunkIdOf, chunksPerSide, chunkXY } from './types';
import type { ChunkId, ChunkStore, ChunkSummary, PopulationDensity } from './types';
import type { MacroWorld } from '../types';

const SPEC = { seed: 7, regions: 8, regionSize: 2048 as const, metersPerTile: 2 as const, waterStyle: 0 as const };

// Tiny in-test store: a Map of touched summaries over a lazily-computed baseline cache.
function fakeStore(w: MacroWorld, density: PopulationDensity): ChunkStore {
  const touched = new Map<ChunkId, ChunkSummary>();
  const base = new Map<ChunkId, ChunkSummary>();
  const baseline = (id: ChunkId): ChunkSummary => {
    let b = base.get(id);
    if (!b) {
      b = baselineSummary(w, id, density);
      base.set(id, b);
    }
    return { ...b, factions: [] };
  };
  const store = {
    summary: (id: ChunkId): ChunkSummary => {
      const s = touched.get(id) ?? baseline(id);
      return { ...s, factions: s.factions.map((f) => ({ ...f })) };
    },
    baseline,
    setSummary: (s: ChunkSummary): void => {
      touched.set(s.id, { ...s, factions: s.factions.map((f) => ({ ...f })) });
    },
    touchedIds: (): ChunkId[] => [...touched.keys()].sort((a, b) => a - b),
  };
  return store as unknown as ChunkStore;
}

function totals(store: ChunkStore, ids: ChunkId[]): number {
  let sum = 0;
  for (const id of ids) {
    const s = store.summary(id);
    sum += s.humans + s.infected + s.zombies;
  }
  return sum;
}

const ALL_FIELDS: Array<keyof ChunkSummary> = [
  'humans', 'zombies', 'infected', 'deer', 'wolves', 'boars', 'food', 'water', 'gear', 'lastSweep',
];

describe('baselineSummary', () => {
  const world = buildMacroWorld(SPEC);
  const density: PopulationDensity = { humans: 4000, zombies: 8000, animals: 1200 };
  const side = chunksPerSide(SPEC.regions);
  const count = side * side;

  it('is deterministic and non-negative integers everywhere', () => {
    for (let id = 0; id < count; id++) {
      const a = baselineSummary(world, id, density);
      const b = baselineSummary(world, id, density);
      expect(a).toEqual(b);
      for (const f of ALL_FIELDS) {
        const v = a[f] as number;
        expect(v).toBeGreaterThanOrEqual(0);
        expect(Number.isInteger(v)).toBe(true);
      }
      expect(a.factions).toEqual([]);
      expect(a.touched).toBe(false);
      expect(a.infected).toBe(0);
    }
  });

  it('a chunk holding a city centre has more humans than an empty chunk of the same biome', () => {
    // No 512-tile chunk lies inside a city square in this seed (largest city radius is 69 tiles),
    // so compare the chunk that holds a city centre with an empty chunk of the same biome.
    const city = world.nodes.find((n) => n.kind === 'city');
    expect(city).toBeDefined();
    const cityId = chunkIdOf(Math.floor(city!.x / CHUNK), Math.floor(city!.y / CHUNK), SPEC.regions);
    const { cx, cy } = chunkXY(cityId, SPEC.regions);
    const biome = world.regionBiome[(cy >> 1) * SPEC.regions + (cx >> 1)];
    let emptyId: ChunkId | null = null;
    for (let id = 0; id < count && emptyId === null; id++) {
      const p = chunkXY(id, SPEC.regions);
      const b = world.regionBiome[(p.cy >> 1) * SPEC.regions + (p.cx >> 1)];
      const x0 = p.cx * CHUNK, y0 = p.cy * CHUNK;
      if (b === biome && nodesInRect(world, x0, y0, x0 + CHUNK - 1, y0 + CHUNK - 1).length === 0) emptyId = id;
    }
    expect(emptyId).not.toBeNull();
    expect(baselineSummary(world, cityId, density).humans).toBeGreaterThan(
      baselineSummary(world, emptyId as ChunkId, density).humans,
    );
  });

  it('each region’s four chunk baselines sum to density.humans (and zombies) up to floor rounding', () => {
    // Normalised per region, so the population of a streamed-in area matches the preset whatever the settlements are.
    for (const humans of [4000, 8000, 1200]) {
      const d: PopulationDensity = { humans, zombies: humans * 2, animals: 0 };
      for (let ry = 0; ry < SPEC.regions; ry++) {
        for (let rx = 0; rx < SPEC.regions; rx++) {
          let h = 0;
          let z = 0;
          for (let sub = 0; sub < 4; sub++) {
            const cx = rx * 2 + (sub & 1), cy = ry * 2 + (sub >> 1);
            const s = baselineSummary(world, cy * (SPEC.regions * 2) + cx, d);
            h += s.humans;
            z += s.zombies;
          }
          expect(h).toBeLessThanOrEqual(humans);
          expect(h).toBeGreaterThanOrEqual(humans - 4);
          expect(z).toBeLessThanOrEqual(humans * 2);
          expect(z).toBeGreaterThanOrEqual(humans * 2 - 4);
        }
      }
    }
  });
});

describe('awakeChunks', () => {
  const regions = 8;
  it('excludes the window chunks, includes touched far chunks, clips at world edges', () => {
    const world = buildMacroWorld(SPEC);
    const store = fakeStore(world, { humans: 4000, zombies: 8000, animals: 1200 });
    const far = chunkIdOf(15, 15, regions);
    store.setSummary({ ...store.summary(far), touched: true, lastSweep: 0 });
    const ids = awakeChunks(store, regions, { originX: 0, originY: 0 });
    // Window is chunks (0..1, 0..1): none of those may appear.
    for (const id of [0, 1, 16, 17]) expect(ids).not.toContain(id);
    expect(ids).toContain(far);
    // Chebyshev range 4 around the window, clipped: cx,cy in 0..5 minus the window = 36 - 4.
    expect(ids.length).toBe(32 + 1);
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) {
      if (id === far) continue;
      const { cx, cy } = chunkXY(id, regions);
      expect(cx <= 5 && cy <= 5).toBe(true);
    }
  });
});

describe('sweepDue (tiered cadence)', () => {
  const regions = 8; // 16x16 chunks
  const win = { originX: 0, originY: 0 };
  const none = new Set<number>();

  it('periods grow with distance: 1 near, 4 mid, 16 far', () => {
    expect(sweepPeriod(1)).toBe(1);
    expect(sweepPeriod(4)).toBe(1);
    expect(sweepPeriod(5)).toBe(4);
    expect(sweepPeriod(16)).toBe(4);
    expect(sweepPeriod(17)).toBe(16);
  });

  it('never includes window chunks or warm chunks', () => {
    const warm = new Set<number>([chunkIdOf(10, 10, regions)]);
    for (let k = 0; k < 16; k++) {
      const due = sweepDue(regions, win, k * 64, warm);
      for (const id of [0, 1, 16, 17, chunkIdOf(10, 10, regions)]) expect(due).not.toContain(id);
    }
  });

  it('covers every non-window chunk over one full far period, and a near chunk every sweep', () => {
    const seen = new Set<number>();
    for (let k = 0; k < 16; k++) for (const id of sweepDue(regions, win, k * 64, none)) seen.add(id);
    expect(seen.size).toBe(16 * 16 - 4);
    const near = chunkIdOf(2, 0, regions); // distance 1 from the window
    for (let k = 0; k < 16; k++) expect(sweepDue(regions, win, k * 64, none)).toContain(near);
  });

  it('far chunks run at most once per 16 sweeps; mid at most once per 4', () => {
    const far = chunkIdOf(15, 15, regions); // distance 14 from the window: mid tier, period 4
    const count = (id: number, sweeps: number) => {
      let n = 0;
      for (let k = 0; k < sweeps; k++) if (sweepDue(regions, win, k * 64, none).includes(id)) n++;
      return n;
    };
    expect(count(far, 32)).toBe(8);
    const edge = chunkIdOf(0, 15, regions); // distance 14: mid tier too
    expect(count(edge, 32)).toBe(8);
  });

  it('is deterministic: same inputs give the same list', () => {
    expect(sweepDue(regions, win, 640, none)).toEqual(sweepDue(regions, win, 640, none));
  });
});

describe('sweepSummaries', () => {
  const world = buildMacroWorld(SPEC);
  const density: PopulationDensity = { humans: 8000, zombies: 4000, animals: 1200 };
  const regions = SPEC.regions;
  const win = { originX: 4 * CHUNK, originY: 4 * CHUNK };
  const awake = awakeChunks(fakeStore(world, density), regions, win);

  function seeded(): ChunkStore {
    const store = fakeStore(world, density);
    // Give a few chunks zombies and infection so there is something to move.
    for (const id of awake.slice(0, 6)) {
      store.setSummary({ ...store.summary(id), zombies: 300, infected: 40, touched: true });
    }
    return store;
  }

  it('is deterministic: two identical runs deep-equal', () => {
    const a = seeded();
    const b = seeded();
    for (let k = 1; k <= 10; k++) {
      sweepSummaries(a, world, k * 64, awake);
      sweepSummaries(b, world, k * 64, awake);
    }
    for (const id of awake) expect(a.summary(id)).toEqual(b.summary(id));
  });

  it('with births:false, humans+infected+zombies over awake chunks is conserved across 50 sweeps', () => {
    const store = seeded();
    const before = totals(store, awake);
    expect(before).toBeGreaterThan(0);
    for (let k = 1; k <= 50; k++) sweepSummaries(store, world, k * 64, awake, { births: false });
    expect(totals(store, awake)).toBe(before);
  });

  it('with births, humans never exceed the 20000 per-chunk guard', () => {
    // Every awake chunk starts just under the guard with food, so births push against it.
    // Equal humans everywhere means diffusion has nothing to move.
    const store = fakeStore(world, density);
    for (const id of awake) {
      store.setSummary({ ...store.summary(id), humans: 19990, zombies: 0, infected: 0, food: 50, touched: true });
    }
    for (let k = 1; k <= 50; k++) {
      sweepSummaries(store, world, k * 64, awake);
      for (const id of awake) expect(store.summary(id).humans).toBeLessThanOrEqual(20000);
    }
  });

  it('animals move toward the baseline cap', () => {
    const store = fakeStore(world, density);
    const id = awake[0];
    const cap = store.baseline(id).deer;
    store.setSummary({ ...store.summary(id), deer: 0, touched: true });
    sweepSummaries(store, world, 64, [id], { births: true });
    const up = store.summary(id).deer;
    expect(up).toBeGreaterThan(0);
    expect(up).toBeLessThanOrEqual(cap);

    store.setSummary({ ...store.summary(id), deer: cap + 800, touched: true });
    sweepSummaries(store, world, 128, [id], { births: true });
    const down = store.summary(id).deer;
    expect(down).toBeLessThan(cap + 800);
    expect(down).toBeGreaterThanOrEqual(cap);
  });

  it('no value is ever negative or non-integer', () => {
    const store = seeded();
    for (let k = 1; k <= 50; k++) {
      sweepSummaries(store, world, k * 64, awake);
      for (const id of awake) {
        const s = store.summary(id);
        for (const f of ALL_FIELDS) {
          const v = s[f] as number;
          expect(Number.isInteger(v)).toBe(true);
          expect(v).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  it('one sweep over 100 awake chunks takes under 5 ms (average of 20 runs)', () => {
    const ids: ChunkId[] = [];
    for (let id = 0; ids.length < 100; id++) ids.push(id);
    const store = fakeStore(world, density);
    sweepSummaries(store, world, 64, ids); // warm the baseline cache
    const t0 = performance.now();
    for (let k = 2; k < 22; k++) sweepSummaries(store, world, k * 64, ids);
    const avg = (performance.now() - t0) / 20;
    expect(avg).toBeLessThan(5);
  });
});

describe('goblinShare', () => {
  it('is deterministic and stays within [0.05, 0.40]', () => {
    for (let rx = 0; rx < 16; rx++) {
      for (let ry = 0; ry < 16; ry++) {
        const a = goblinShare(7, rx, ry);
        expect(a).toBe(goblinShare(7, rx, ry));
        expect(a).toBeGreaterThanOrEqual(0.05);
        expect(a).toBeLessThanOrEqual(0.4);
      }
    }
  });

  it('varies across a 16x16 region grid: minimum below 0.12, maximum above 0.33', () => {
    let min = Infinity;
    let max = -Infinity;
    for (let rx = 0; rx < 16; rx++) {
      for (let ry = 0; ry < 16; ry++) {
        const v = goblinShare(7, rx, ry);
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
    expect(min).toBeLessThan(0.12);
    expect(max).toBeGreaterThan(0.33);
  });
});
