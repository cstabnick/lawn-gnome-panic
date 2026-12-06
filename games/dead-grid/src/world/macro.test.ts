import { describe, expect, it } from 'vitest';
import { buildMacroWorld } from './macro';
import { traceRoad, roadsInRect } from './roads';
import { terrainField } from './noise';
import type { MacroWorld, RoadEdge, WorldSpec } from './types';

const SPEC: WorldSpec = { seed: 1234, regions: 16, regionSize: 1024, metersPerTile: 4, waterStyle: 0 };
const SIZE = SPEC.regions * 1024;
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
      expect(n.x).toBeGreaterThanOrEqual(80);
      expect(n.x).toBeLessThanOrEqual(SIZE - 80);
      expect(n.y).toBeGreaterThanOrEqual(80);
      expect(n.y).toBeLessThanOrEqual(SIZE - 80);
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
