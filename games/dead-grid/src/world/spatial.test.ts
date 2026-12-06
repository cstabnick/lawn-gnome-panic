import { describe, expect, it } from 'vitest';
import { makeRng } from './rng';
import { buildNodeGrid, nearestK, nodesInRect, nodesNearPoint, getNodeGrid } from './spatial';
import type { MacroWorld, SettlementNode, WorldSpec } from './types';

const AREA = 64 * 1024;

function randomNodes(count: number, seed: number): SettlementNode[] {
  const rng = makeRng(seed);
  const out: SettlementNode[] = [];
  for (let i = 0; i < count; i++) {
    out.push({
      id: i,
      x: Math.floor(rng.range(80, AREA - 80)),
      y: Math.floor(rng.range(80, AREA - 80)),
      kind: 'hamlet',
      radius: Math.round(rng.range(8, 70)),
    });
  }
  return out;
}

function bruteNear(nodes: SettlementNode[], x: number, y: number, r: number): number[] {
  return nodes.filter((n) => Math.abs(n.x - x) <= r && Math.abs(n.y - y) <= r).map((n) => n.id);
}

function bruteNearestK(nodes: SettlementNode[], i: number, k: number): number[] {
  const me = nodes[i];
  return nodes
    .filter((n) => n.id !== me.id)
    .sort((a, b) => {
      const da = (a.x - me.x) ** 2 + (a.y - me.y) ** 2;
      const db = (b.x - me.x) ** 2 + (b.y - me.y) ** 2;
      return da - db || a.id - b.id;
    })
    .slice(0, k)
    .map((n) => n.id);
}

function bruteRect(nodes: SettlementNode[], x0: number, y0: number, x1: number, y1: number): number[] {
  return nodes
    .filter((n) => {
      const r = n.radius;
      return n.x + r >= x0 && n.x - r <= x1 && n.y + r >= y0 && n.y - r <= y1;
    })
    .map((n) => n.id);
}

function worldOf(nodes: SettlementNode[]): MacroWorld {
  const spec: WorldSpec = { seed: 1, regions: 64, regionSize: 1024, metersPerTile: 4, waterStyle: 0 };
  return { spec, nodes, roads: [], regionBiome: new Uint8Array(0) };
}

for (const count of [300, 3000]) {
  describe(`spatial index with ${count} nodes`, () => {
    const nodes = randomNodes(count, 0x5eed + count);
    const grid = buildNodeGrid(nodes);

    it('nodesNearPoint equals brute force, ascending ids', () => {
      const rng = makeRng(77);
      for (let t = 0; t < 200; t++) {
        const x = rng.range(0, AREA);
        const y = rng.range(0, AREA);
        const r = rng.range(0, 3000);
        const got = nodesNearPoint(grid, x, y, r);
        expect(got).toEqual(bruteNear(nodes, x, y, r).sort((a, b) => a - b));
        for (let j = 1; j < got.length; j++) expect(got[j]).toBeGreaterThan(got[j - 1]);
      }
    });

    it('nearestK equals brute force', () => {
      const rng = makeRng(99);
      for (let t = 0; t < 120; t++) {
        const i = rng.int(nodes.length);
        const k = 1 + rng.int(12);
        expect(nearestK(grid, i, k)).toEqual(bruteNearestK(nodes, i, k));
      }
    });

    it('nodesInRect equals brute force, ascending ids', () => {
      const w = worldOf(nodes);
      const rng = makeRng(123);
      for (let t = 0; t < 120; t++) {
        const x0 = rng.range(0, AREA);
        const y0 = rng.range(0, AREA);
        const x1 = x0 + rng.range(0, 6000);
        const y1 = y0 + rng.range(0, 6000);
        const got = nodesInRect(w, x0, y0, x1, y1).map((n) => n.id);
        expect(got).toEqual(bruteRect(nodes, x0, y0, x1, y1));
      }
    });

    it('getNodeGrid is cached per world', () => {
      const w = worldOf(nodes);
      expect(getNodeGrid(w)).toBe(getNodeGrid(w));
    });
  });
}
