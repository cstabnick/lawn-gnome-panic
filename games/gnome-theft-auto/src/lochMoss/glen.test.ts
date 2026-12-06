// The Loch Moss glen (W3-3): road reachability, house clearance, prop novelty, the glen's events and its residents.
// Pure: no three.js scene. The road graph is a small one built from highways(), the same way src/worldBuild/world.ts does it
// (a node per vertex, keyed by rounded coordinates, consecutive vertices linked).
import { describe, expect, it } from 'vitest';
import { getPrefab } from '@lawn/prefabs';
import { highways } from '../worldBuild/levels';
import { siteRect } from '../worldBuild/sites';
import { STREET_EVENTS } from '../events/catalog';
import { LIFE_EVENTS } from '../events/catalog/life';
import type { SpawnContext } from '../events/types';
import { GLEN_LANE_ID, GLEN_ROAD_ID, GLEN_SLOT, STAITHE_SLOT, inGlen } from './glen';
import { GLEN_GREEN, GLEN_HOUSE_RADIUS, GLEN_HOUSES, glenPlacements } from './layout';
import { GLEN_RESIDENTS } from './residents';

type Pt = readonly [number, number];

const key = (p: Pt): string => `${Math.round(p[0] * 100)},${Math.round(p[1] * 100)}`;

function highwayNamed(id: string): { id: string; points: [number, number][]; width: number } {
  const hw = highways().find((h) => h.id === id);
  if (!hw) throw new Error(`no highway "${id}"`);
  return hw;
}

/** Adjacency over every highway vertex, keyed as src/worldBuild/world.ts keys its road nodes. */
function roadGraph(): Map<string, Set<string>> {
  const adj = new Map<string, Set<string>>();
  const add = (a: string, b: string): void => {
    if (a === b) return;
    if (!adj.has(a)) adj.set(a, new Set());
    if (!adj.has(b)) adj.set(b, new Set());
    adj.get(a)!.add(b);
    adj.get(b)!.add(a);
  };
  for (const hw of highways()) {
    for (let k = 0; k + 1 < hw.points.length; k++) add(key(hw.points[k]), key(hw.points[k + 1]));
  }
  return adj;
}

function reachableFrom(adj: Map<string, Set<string>>, start: string): Set<string> {
  const seen = new Set<string>([start]);
  const queue = [start];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const next of adj.get(cur) ?? []) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}

/** A SpawnContext at (x, z) on the loch biome, nothing else going on. */
function ctxAt(x: number, z: number): SpawnContext {
  return { px: x, pz: z, biome: 'loch', district: null, night: 0, heat: 0, inVehicle: false, onQuest: false };
}

const GREEN = GLEN_GREEN;
const GLEN_EVENT_IDS = ['glen-tangled-line', 'glen-goose-gate'];
const NEW_PREFABS = ['loch-fishing-hut', 'eel-smoker', 'net-drying-rack', 'sunken-rowing-boat'];

describe('glen roads', () => {
  it.each([GLEN_ROAD_ID, GLEN_LANE_ID])('%s is reachable by road from the loch spur, and joins it at the spur end', (id) => {
    const spur = highwayNamed('loch-spur');
    const road = highwayNamed(id);
    expect(key(road.points[0])).toBe(key(spur.points[spur.points.length - 1]));

    const reach = reachableFrom(roadGraph(), key(spur.points[0]));
    expect(reach.has(key(road.points[road.points.length - 1]))).toBe(true);
  });

  it('the coil ends in the meadow slot and the lane ends in the staithe slot', () => {
    const coil = highwayNamed(GLEN_ROAD_ID);
    const lane = highwayNamed(GLEN_LANE_ID);
    const [cx, cz] = coil.points[coil.points.length - 1];
    const [lx, lz] = lane.points[lane.points.length - 1];
    const inRect = (id: Parameters<typeof siteRect>[0], x: number, z: number): boolean => {
      const r = siteRect(id);
      return x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ;
    };
    expect(inRect(GLEN_SLOT, cx, cz)).toBe(true);
    expect(inRect(STAITHE_SLOT, lx, lz)).toBe(true);
    expect(inGlen(cx, cz) && inGlen(lx, lz)).toBe(true);
  });
});

describe('glen houses', () => {
  it('there are five houses h1..h5 with five different prefabs', () => {
    expect(GLEN_HOUSES.map((h) => h.id)).toEqual(['h1', 'h2', 'h3', 'h4', 'h5']);
    const prefabs = new Set(GLEN_HOUSES.map((h) => h.prefab));
    expect(prefabs.size).toBe(5);
    expect([...prefabs].sort()).toEqual(
      ['gnome-cottage', 'loch-fishing-hut', 'stilt-cottage', 'tarn-bothy', 'thatched-cottage'].sort(),
    );
  });

  it('no two houses overlap', () => {
    for (let i = 0; i < GLEN_HOUSES.length; i++) {
      for (let j = i + 1; j < GLEN_HOUSES.length; j++) {
        const a = GLEN_HOUSES[i];
        const b = GLEN_HOUSES[j];
        const dist = Math.hypot(a.x - b.x, a.z - b.z);
        const need = GLEN_HOUSE_RADIUS[a.id] + GLEN_HOUSE_RADIUS[b.id];
        expect(dist, `${a.id} vs ${b.id}`).toBeGreaterThanOrEqual(need);
      }
    }
  });

  it('every house stands inside the meadow slot or the staithe slot (h1-h3 meadow, h4-h5 staithe)', () => {
    for (const h of GLEN_HOUSES) {
      const r = siteRect(h.id <= 'h3' ? GLEN_SLOT : STAITHE_SLOT);
      expect(h.x, h.id).toBeGreaterThanOrEqual(r.minX);
      expect(h.x, h.id).toBeLessThanOrEqual(r.maxX);
      expect(h.z, h.id).toBeGreaterThanOrEqual(r.minZ);
      expect(h.z, h.id).toBeLessThanOrEqual(r.maxZ);
    }
  });
});

describe('glen props and novelty', () => {
  const placements = glenPlacements();
  const counts = new Map<string, number>();
  for (const p of placements) counts.set(p.id, (counts.get(p.id) ?? 0) + 1);

  it('no prefab appears more than three times', () => {
    const over = [...counts].filter(([, n]) => n > 3);
    expect(over).toEqual([]);
  });

  it('the glen uses at least 25 distinct prefabs', () => {
    expect(counts.size).toBeGreaterThanOrEqual(25);
  });

  it('the four new prefabs are placed in the glen', () => {
    for (const id of NEW_PREFABS) expect(counts.get(id), id).toBeGreaterThan(0);
  });

  it('every placed id resolves to a prefab', () => {
    for (const id of counts.keys()) expect(getPrefab(id), id).toBeTruthy();
  });
});

describe('glen events', () => {
  const byId = (id: string) => {
    const ev = STREET_EVENTS.find((e) => e.id === id);
    if (!ev) throw new Error(`no event "${id}"`);
    return ev;
  };

  it('the two glen events spawn at the green and not away from it', () => {
    for (const id of GLEN_EVENT_IDS) {
      const ev = byId(id);
      expect(ev.when?.(ctxAt(GREEN.x, GREEN.z)), `${id} at the green`).toBe(true);
      expect(ev.when?.(ctxAt(-720, -100)), `${id} at (-720,-100)`).toBe(false);
      expect(ev.when?.(ctxAt(0, 0)), `${id} at (0,0)`).toBe(false);
    }
  });

  it('no other scripted life event spawns at the green on the loch', () => {
    const others = LIFE_EVENTS
      .filter((e) => !GLEN_EVENT_IDS.includes(e.id))
      .filter((e) => e.when?.(ctxAt(GREEN.x, GREEN.z)) === true)
      .map((e) => e.id);
    expect(others).toEqual([]);
  });
});

describe('glen residents', () => {
  it('there are five residents r1..r5 with unique names', () => {
    expect(GLEN_RESIDENTS.map((r) => r.id)).toEqual(['r1', 'r2', 'r3', 'r4', 'r5']);
    expect(new Set(GLEN_RESIDENTS.map((r) => r.name)).size).toBe(5);
  });

  it('every house has a resident who exists', () => {
    const ids = new Set(GLEN_RESIDENTS.map((r) => r.id));
    for (const h of GLEN_HOUSES) expect(ids.has(h.resident), h.id).toBe(true);
  });
});
