import { describe, expect, it } from 'vitest';
import { makeRng } from './rng';
import { buildRoadGraph, buildRoadGraphNaive, roadsInRect, roadsInRectNaive } from './roads';
import { shapeInfo } from './shape';
import type { MacroWorld, RoadEdge, SettlementKind, SettlementNode, WorldSpec } from './types';

const KINDS: SettlementKind[] = ['hamlet', 'town', 'city', 'military', 'industrial'];

/** A jittered grid of `count` nodes filling a square `spacing * side` tiles wide. */
function gridNodes(count: number, spacing: number, seed: number): SettlementNode[] {
  const rng = makeRng(seed);
  const side = Math.ceil(Math.sqrt(count));
  const nodes: SettlementNode[] = [];
  for (let i = 0; i < count; i++) {
    const gx = i % side;
    const gy = Math.floor(i / side);
    nodes.push({
      id: i,
      x: Math.round(gx * spacing + spacing / 2 + rng.range(-0.3, 0.3) * spacing),
      y: Math.round(gy * spacing + spacing / 2 + rng.range(-0.3, 0.3) * spacing),
      kind: KINDS[i % KINDS.length],
      radius: 60 + rng.int(120),
    });
  }
  return nodes;
}

/** Nodes spread over `regions` x `regions` regions (1024 tiles each). */
function regionNodes(count: number, regions: number, seed: number): SettlementNode[] {
  const side = Math.ceil(Math.sqrt(count));
  return gridNodes(count, (regions * 1024) / side, seed);
}

const spec = (regions: number): WorldSpec => ({ seed: 7, regions, regionSize: 2048, metersPerTile: 2, waterStyle: 1 });

function worldOf(regions: number, nodes: SettlementNode[], roads: RoadEdge[]): MacroWorld {
  return { spec: spec(regions), nodes, roads, regionBiome: new Uint8Array(regions * regions) };
}

function connected(n: number, roads: RoadEdge[]): boolean {
  const parent = Array.from({ length: n }, (_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  for (const e of roads) parent[find(e.a)] = find(e.b);
  const root = find(0);
  for (let i = 1; i < n; i++) if (find(i) !== root) return false;
  return true;
}

describe('buildRoadGraph', () => {
  for (const count of [40, 200, 900]) {
    it(`matches the naive reference for ${count} nodes`, () => {
      const nodes = regionNodes(count, 16, count);
      const fast = buildRoadGraph(nodes, spec(16), makeRng(99));
      const naive = buildRoadGraphNaive(nodes, spec(16), makeRng(99));
      expect(fast).toEqual(naive);
      expect(connected(count, fast)).toBe(true);
    });
  }

  it('builds 3600 nodes in under 2000 ms and connects them', () => {
    const nodes = gridNodes(3600, 1000, 3600);
    const t0 = performance.now();
    const roads = buildRoadGraph(nodes, spec(64), makeRng(5));
    const ms = performance.now() - t0;
    expect(ms).toBeLessThan(2000);
    expect(connected(3600, roads)).toBe(true);
  });

  it('never produces NaN road points', () => {
    const nodes = regionNodes(200, 16, 11);
    for (const e of buildRoadGraph(nodes, spec(16), makeRng(1))) {
      for (const v of e.pts) expect(Number.isNaN(v)).toBe(false);
    }
  });
});

describe('roadsInRect', () => {
  it('matches the naive loop for 50 random rects on a 16-region graph', () => {
    const nodes = regionNodes(300, 16, 21);
    const roads = buildRoadGraph(nodes, spec(16), makeRng(2));
    const w = worldOf(16, nodes, roads);
    const rng = makeRng(77);
    const size = 16 * 1024;
    for (let i = 0; i < 50; i++) {
      const x0 = rng.int(size);
      const y0 = rng.int(size);
      const x1 = x0 + rng.int(3000);
      const y1 = y0 + rng.int(3000);
      expect(roadsInRect(w, x0, y0, x1, y1)).toEqual(roadsInRectNaive(w, x0, y0, x1, y1));
    }
  });
});

describe('shape clamping', () => {
  it('keeps intermediate points inside the interior and both builders identical', () => {
    const sp: WorldSpec = { ...spec(4), shape: 'fenced-basin' };
    const nodes = regionNodes(30, 4, 3);
    const fast = buildRoadGraph(nodes, sp, makeRng(4));
    const naive = buildRoadGraphNaive(nodes, sp, makeRng(4));
    expect(fast.map((e) => Array.from(e.pts))).toEqual(naive.map((e) => Array.from(e.pts)));
    const info = shapeInfo(sp);
    if (!info) return;
    for (const e of fast) {
      for (let i = 2; i < 8; i += 2) {
        expect(e.pts[i]).toBeGreaterThanOrEqual(info.interior.x0 + 12);
        expect(e.pts[i]).toBeLessThanOrEqual(info.interior.x1 - 12);
      }
    }
  });
});
