import { describe, expect, it } from 'vitest';
import { buildMacroWorld, placeSettlementNodes } from './macro';
import { traceRoad, roadsInRect } from './roads';
import { terrainField } from './noise';
import { makeRng, mixSeed, type Rng } from './rng';
import { buildNodeGrid, nodesNearPoint } from './spatial';
import type { MacroWorld, RoadEdge, SettlementKind, SettlementNode, WorldSpec } from './types';

// Reference copy of the placement loop as it was before the spatial index (linear scan, no node cap).
function referencePlaceNode(
  spec: WorldSpec,
  size: number,
  nodes: SettlementNode[],
  radius: number,
  rng: Rng,
): { x: number; y: number } | null {
  for (let attempt = 0; attempt < 60; attempt++) {
    const x = Math.floor(rng.range(160, size - 160));
    const y = Math.floor(rng.range(160, size - 160));
    const f = terrainField(spec, x, y);
    if (f.elev < f.waterLevel + 0.06) continue;
    let ok = true;
    for (const n of nodes) {
      const need = (n.radius + radius) * 1.6 + 48;
      const dx = n.x - x;
      const dy = n.y - y;
      if (dx * dx + dy * dy < need * need) {
        ok = false;
        break;
      }
    }
    if (ok) return { x, y };
  }
  return null;
}

function referenceNodes(spec: WorldSpec, rng: Rng): SettlementNode[] {
  const RADIUS: Record<SettlementKind, [number, number]> = {
    city: [80, 140],
    military: [40, 60],
    industrial: [36, 56],
    town: [32, 56],
    hamlet: [16, 28],
  };
  const R = spec.regions;
  const size = R * 2048;
  const counts: Array<[SettlementKind, number]> = [
    ['city', Math.max(3, Math.floor((R * R) / 16))],
    ['military', Math.max(1, Math.floor((R * R) / 32))],
    ['industrial', Math.max(1, Math.floor((R * R) / 32))],
    ['town', Math.floor((R * R) / 4)],
    ['hamlet', Math.floor((R * R) / 2)],
  ];
  const nodes: SettlementNode[] = [];
  for (const [kind, count] of counts) {
    const [lo, hi] = RADIUS[kind];
    for (let i = 0; i < count; i++) {
      const radius = Math.round(rng.range(lo, hi));
      const p = referencePlaceNode(spec, size, nodes, radius, rng);
      if (p) nodes.push({ id: nodes.length, x: p.x, y: p.y, kind, radius });
    }
  }
  return nodes;
}

const SPEC: WorldSpec = { seed: 1234, regions: 16, regionSize: 2048, metersPerTile: 2, waterStyle: 0 };
const SIZE = SPEC.regions * 2048;
const CLASSES = ['highway', 'arterial', 'street', 'lane'];

function snapshot(w: MacroWorld): unknown {
  return {
    nodes: JSON.stringify(w.nodes),
    roads: w.roads.map((r) => [r.a, r.b, r.cls, Array.from(r.pts)]),
    biome: Array.from(w.regionBiome),
  };
}

function edgeBox(e: RoadEdge): [number, number, number, number] {
  let minx = Infinity;
  let miny = Infinity;
  let maxx = -Infinity;
  let maxy = -Infinity;
  for (let i = 0; i < e.pts.length; i += 2) {
    minx = Math.min(minx, e.pts[i]);
    maxx = Math.max(maxx, e.pts[i]);
    miny = Math.min(miny, e.pts[i + 1]);
    maxy = Math.max(maxy, e.pts[i + 1]);
  }
  return [minx, miny, maxx, maxy];
}

describe('buildMacroWorld', () => {
  const world = buildMacroWorld(SPEC);

  it('is deterministic for the same seed and differs for another seed', () => {
    expect(snapshot(buildMacroWorld(SPEC))).toEqual(snapshot(world));
    const other = buildMacroWorld({ ...SPEC, seed: 999 });
    expect(JSON.stringify(other.nodes)).not.toBe(JSON.stringify(world.nodes));
  });

  it('connects every node into one component through the roads', () => {
    const parent = world.nodes.map((_, i) => i);
    const find = (i: number): number => {
      while (parent[i] !== i) i = parent[i];
      return i;
    };
    for (const r of world.roads) parent[find(r.a)] = find(r.b);
    const roots = new Set(world.nodes.map((_, i) => find(i)));
    expect(roots.size).toBe(1);
  });

  it('places nodes inside the margin and off the water', () => {
    for (const n of world.nodes) {
      expect(n.x).toBeGreaterThanOrEqual(160);
      expect(n.x).toBeLessThanOrEqual(SIZE - 160);
      expect(n.y).toBeGreaterThanOrEqual(160);
      expect(n.y).toBeLessThanOrEqual(SIZE - 160);
      const f = terrainField(SPEC, n.x, n.y);
      expect(f.elev).toBeGreaterThanOrEqual(f.waterLevel);
    }
  });

  it('has road endpoints on the node centres and valid classes', () => {
    for (const r of world.roads) {
      const A = world.nodes[r.a];
      const B = world.nodes[r.b];
      expect(r.a).toBeLessThan(r.b);
      const p = r.pts;
      expect([p[0], p[1]]).toEqual([A.x, A.y]);
      expect([p[p.length - 2], p[p.length - 1]]).toEqual([B.x, B.y]);
      expect(CLASSES).toContain(r.cls);
    }
  });

  it('builds at least 30 nodes for 16 regions within the time budget', () => {
    expect(world.nodes.length).toBeGreaterThanOrEqual(30);
    const t0 = performance.now();
    buildMacroWorld(SPEC);
    expect(performance.now() - t0).toBeLessThan(1500);
  });
});

describe('settlement placement at scale', () => {
  it('keeps the node list for 4, 8 and 16 regions identical to the linear-scan placement', () => {
    for (const regions of [4, 8, 16]) {
      for (const seed of [4242, 77]) {
        const spec: WorldSpec = { seed, regions, regionSize: 2048, metersPerTile: 2, waterStyle: 0 };
        const got = placeSettlementNodes(spec, makeRng(mixSeed(seed, 0xa11ce)));
        const want = referenceNodes(spec, makeRng(mixSeed(seed, 0xa11ce)));
        expect(got).toEqual(want);
      }
    }
  });

  it('places at least 2500 nodes on 64 regions quickly, with every pair at the minimum distance', () => {
    const spec: WorldSpec = { seed: 4242, regions: 64, regionSize: 2048, metersPerTile: 2, waterStyle: 0 };
    const t0 = performance.now();
    const nodes = placeSettlementNodes(spec, makeRng(mixSeed(spec.seed, 0xa11ce)));
    expect(performance.now() - t0).toBeLessThan(1500);
    expect(nodes.length).toBeGreaterThanOrEqual(2500);

    const grid = buildNodeGrid(nodes);
    const maxR = grid.maxRadius;
    const step = Math.max(1, Math.floor(nodes.length / 200));
    for (let s = 0; s < nodes.length && s / step < 200; s += step) {
      const a = nodes[s];
      const reach = Math.ceil(maxR * 2 * 1.6 + 48);
      for (const id of nodesNearPoint(grid, a.x, a.y, reach)) {
        if (id === a.id) continue;
        const b = nodes[id];
        const need = (a.radius + b.radius) * 1.6 + 48;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        expect(dx * dx + dy * dy).toBeGreaterThanOrEqual(need * need);
      }
    }
  });

  it('builds more than 400 nodes for 32 regions (no node cap)', () => {
    const spec: WorldSpec = { seed: 4242, regions: 32, regionSize: 2048, metersPerTile: 2, waterStyle: 0 };
    expect(buildMacroWorld(spec).nodes.length).toBeGreaterThan(400);
  }, 60000);
});

describe('traceRoad and roadsInRect', () => {
  it('traceRoad visits at least max(|dx|,|dy|) tiles on a two-point edge', () => {
    const edge: RoadEdge = { a: 0, b: 1, cls: 'street', pts: Int32Array.from([0, 0, 10, 3]) };
    const visited: Array<[number, number]> = [];
    traceRoad(edge, (x, y) => visited.push([x, y]));
    expect(visited.length).toBeGreaterThanOrEqual(10);
    expect(visited[0]).toEqual([0, 0]);
    expect(visited[visited.length - 1]).toEqual([10, 3]);
  });

  it('roadsInRect returns the edge through the rect and omits a far-away one', () => {
    const world = buildMacroWorld(SPEC);
    const e = world.roads[0];
    const x = e.pts[0];
    const y = e.pts[1];
    const hits = roadsInRect(world, x - 1, y - 1, x + 1, y + 1);
    expect(hits).toContain(e);
    const far = world.roads.find((r) => {
      const [minx, miny, maxx, maxy] = edgeBox(r);
      return !(maxx >= x - 1 && minx <= x + 1 && maxy >= y - 1 && miny <= y + 1);
    });
    expect(far).toBeDefined();
    expect(hits).not.toContain(far);
  });
});
