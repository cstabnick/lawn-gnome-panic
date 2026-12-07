import { describe, expect, it } from 'vitest';
import type { PlacedSite } from '../game/types';
import { SITE_PACKS } from '../sites/packs';
import { makeRng } from '../world/rng';
import type { MacroWorld, WorldSpec } from '../world/types';
import {
  createMapKnowledge,
  deserializeKnowledge,
  hearRumour,
  inkAround,
  rumourLine,
  serializeKnowledge,
} from './rumours';

/** The rng the rumour functions take: a plain [0,1) function. */
const rnd = (seed: number): (() => number) => makeRng(seed).next;

// A hand-made world: cheap, and enough for everything rumours.ts reads (spec, sites).
function world(sites: PlacedSite[], seed = 99, regions = 4): MacroWorld {
  const spec: WorldSpec = { seed, regions, regionSize: 2048, metersPerTile: 2, waterStyle: 0, shape: 'fenced-basin' };
  return { spec, nodes: [], roads: [], regionBiome: new Uint8Array(regions * regions), sites };
}

const SIZE = 4 * 2048; // 8192 tiles, 8 chunks per side
const SITES: PlacedSite[] = [
  { id: 'glasshouse', tileX: 2000, tileY: 6000, rot: 0, seed: 1, faction: -1 },
  { id: 'shed', tileX: 6500, tileY: 2500, rot: 1, seed: 2, faction: -1 },
];

describe('createMapKnowledge', () => {
  it('sizes the map from the world and makes one circle per site', () => {
    const k = createMapKnowledge(world(SITES));
    expect(k.size).toBe(SIZE);
    expect(k.side).toBe(SIZE / 1024);
    expect(k.inked.length).toBe(k.side * k.side);
    expect(k.sites.map((s) => s.id)).toEqual(['glasshouse', 'shed']);
  });

  it('every circle contains its true site at creation', () => {
    const k = createMapKnowledge(world(SITES));
    for (const s of k.sites) {
      const site = SITES.find((p) => p.id === s.id)!;
      expect(Math.hypot(s.x - site.tileX, s.y - site.tileY)).toBeLessThanOrEqual(s.radius);
      expect(s.x).toBeGreaterThanOrEqual(0);
      expect(s.x).toBeLessThan(SIZE);
      expect(s.y).toBeGreaterThanOrEqual(0);
      expect(s.y).toBeLessThan(SIZE);
    }
  });

  it('is deterministic for the same world', () => {
    expect(createMapKnowledge(world(SITES))).toEqual(createMapKnowledge(world(SITES)));
  });

  it('inks chunks near the start', () => {
    const k = createMapKnowledge(world([]));
    expect(k.inked.some((v) => v > 0)).toBe(true);
    expect(k.inked.some((v) => v === 0)).toBe(true);
  });
});

describe('inkAround', () => {
  it('reports change on the first touch and none on a repeat that adds nothing', () => {
    const k = createMapKnowledge(world([]));
    k.inked.fill(0);
    // Chunk centres sit at x.5 * 1024; a 1000-tile circle at (4096, 4096) covers the four chunks around it.
    expect(inkAround(k, 4096, 4096, 1000)).toBe(true);
    const centre = 4 * k.side + 4; // chunk (4,4), centre (4608, 4608): 724 tiles away
    expect(k.inked[centre]).toBe(128);
    // Inking again raises the value, until it is capped at 255.
    for (let i = 0; i < 10; i++) inkAround(k, 4096, 4096, 1000);
    expect(k.inked[centre]).toBe(255);
    expect(inkAround(k, 4096, 4096, 1000)).toBe(false);
  });

  it('inks nothing for a radius that reaches no chunk centre', () => {
    const k = createMapKnowledge(world([]));
    k.inked.fill(0);
    expect(inkAround(k, 0, 0, 1)).toBe(false);
    expect(k.inked.every((v) => v === 0)).toBe(true);
  });
});

describe('hearRumour', () => {
  it('shrinks the radius and moves the centre toward the truth', () => {
    const k = createMapKnowledge(world(SITES));
    const before = { ...k.sites[0] };
    hearRumour(k, SITES[0], 1, rnd(5));
    const after = k.sites[0];
    expect(after.radius).toBeLessThan(before.radius);
    const d0 = Math.hypot(before.x - SITES[0].tileX, before.y - SITES[0].tileY);
    const d1 = Math.hypot(after.x - SITES[0].tileX, after.y - SITES[0].tileY);
    expect(d1).toBeLessThan(d0);
  });

  it('never shrinks a circle below 40 tiles', () => {
    const k = createMapKnowledge(world(SITES));
    const rng = rnd(1);
    for (let i = 0; i < 50; i++) hearRumour(k, SITES[0], 1, rng);
    expect(k.sites[0].radius).toBe(40);
  });

  it('ignores a site that has no circle', () => {
    const k = createMapKnowledge(world([]));
    const snapshot = serializeKnowledge(k);
    hearRumour(k, SITES[0], 1, rnd(1));
    expect(serializeKnowledge(k)).toBe(snapshot);
  });

  it('is deterministic with a seeded rng', () => {
    const a = createMapKnowledge(world(SITES));
    const b = createMapKnowledge(world(SITES));
    hearRumour(a, SITES[1], 0.6, rnd(42));
    hearRumour(b, SITES[1], 0.6, rnd(42));
    expect(a).toEqual(b);
  });

  it('inks around the circle at high quality only', () => {
    const low = createMapKnowledge(world(SITES));
    const high = createMapKnowledge(world(SITES));
    low.inked.fill(0);
    high.inked.fill(0);
    hearRumour(low, SITES[0], 0.2, rnd(3));
    hearRumour(high, SITES[0], 0.9, rnd(3));
    expect(low.inked.every((v) => v === 0)).toBe(true);
    expect(high.inked.some((v) => v > 0)).toBe(true);
  });
});

describe('serializeKnowledge / deserializeKnowledge', () => {
  it('round trips', () => {
    const w = world(SITES);
    const k = createMapKnowledge(w);
    hearRumour(k, SITES[0], 0.8, rnd(7));
    const back = deserializeKnowledge(w, serializeKnowledge(k));
    expect(back).toEqual(k);
  });

  it('falls back to a fresh map for empty, malformed or mismatched text', () => {
    const w = world(SITES);
    const fresh = createMapKnowledge(w);
    expect(deserializeKnowledge(w, '')).toEqual(fresh);
    expect(deserializeKnowledge(w, 'not json {')).toEqual(fresh);
    expect(deserializeKnowledge(w, '42')).toEqual(fresh);
    expect(deserializeKnowledge(w, 'null')).toEqual(fresh);
    expect(deserializeKnowledge(w, JSON.stringify({ v: 1, size: 1, side: 1, inked: [0], sites: [] }))).toEqual(fresh);
    const bad = JSON.parse(serializeKnowledge(fresh));
    bad.inked[0] = 999;
    expect(deserializeKnowledge(w, JSON.stringify(bad))).toEqual(fresh);
    const other = createMapKnowledge(world(SITES, 99, 8));
    expect(deserializeKnowledge(w, serializeKnowledge(other))).toEqual(fresh);
  });
});

describe('rumourLine', () => {
  it('returns a line from the pack list for the site', () => {
    for (const pack of SITE_PACKS) {
      const line = rumourLine(pack.id, rnd(11));
      expect(pack.rumours).toContain(line);
    }
  });

  it('is deterministic with a seeded rng', () => {
    expect(rumourLine('shed', rnd(4))).toBe(rumourLine('shed', rnd(4)));
  });
});
