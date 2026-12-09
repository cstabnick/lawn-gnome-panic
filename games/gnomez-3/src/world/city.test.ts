import { describe, expect, it } from 'vitest';
import { layoutCity } from './city';
import { archetypeById, styleById } from './archetypes';
import { ROAD_WIDTH, forEachRoadTile } from './tiles';
import type { MacroWorld, RoadEdge, SettlementNode } from './types';

const nodes: SettlementNode[] = [
  { id: 0, x: 1000, y: 1000, kind: 'hamlet', radius: 90 },
  { id: 1, x: 1500, y: 1500, kind: 'town', radius: 140 },
  { id: 2, x: 2000, y: 1500, kind: 'city', radius: 200 },
  { id: 3, x: 1500, y: 2100, kind: 'military', radius: 120 },
  { id: 4, x: 2100, y: 2100, kind: 'industrial', radius: 120 },
];

const roads: RoadEdge[] = [
  { a: 0, b: 1, cls: 'street', pts: Int32Array.of(1000, 1000, 1250, 1250, 1500, 1500) },
  { a: 1, b: 2, cls: 'arterial', pts: Int32Array.of(1500, 1500, 1750, 1500, 2000, 1500) },
  { a: 1, b: 3, cls: 'lane', pts: Int32Array.of(1500, 1500, 1500, 1800, 1500, 2100) },
  { a: 2, b: 4, cls: 'highway', pts: Int32Array.of(2000, 1500, 2050, 1800, 2100, 2100) },
];

const world: MacroWorld = {
  spec: { seed: 7, regions: 4, regionSize: 2048, metersPerTile: 2, waterStyle: 0 },
  nodes,
  roads,
  regionBiome: new Uint8Array(16),
};

/** Bresenham line, both ends included. */
function line(x0: number, y0: number, x1: number, y1: number, visit: (x: number, y: number) => void): void {
  const dx = Math.abs(x1 - x0);
  const sx = x0 < x1 ? 1 : -1;
  const dy = -Math.abs(y1 - y0);
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    visit(x0, y0);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

function streetTiles(streets: RoadEdge[]): Set<string> {
  const set = new Set<string>();
  for (const s of streets) {
    const width = ROAD_WIDTH[s.cls];
    for (let i = 0; i + 3 < s.pts.length; i += 2) {
      line(s.pts[i], s.pts[i + 1], s.pts[i + 2], s.pts[i + 3], (x, y) =>
        forEachRoadTile(x, y, width, (tx, ty) => set.add(`${tx},${ty}`)),
      );
    }
  }
  return set;
}

describe('layoutCity', () => {
  it('is deterministic and differs per node', () => {
    const a = layoutCity(world, 2);
    const b = layoutCity(world, 2);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    const c = layoutCity(world, 1);
    expect(JSON.stringify(c.lots.map((l) => [l.x, l.y, l.w, l.h]))).not.toBe(
      JSON.stringify(a.lots.map((l) => [l.x, l.y, l.w, l.h])),
    );
  });

  it('never overlaps lots with each other or with any street', () => {
    for (let id = 0; id < nodes.length; id++) {
      const layout = layoutCity(world, id);
      const lots = layout.lots;
      for (let i = 0; i < lots.length; i++) {
        const a = lots[i];
        for (let j = i + 1; j < lots.length; j++) {
          const b = lots[j];
          const overlap =
            a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
          expect(overlap, `lots ${a.id} and ${b.id} overlap`).toBe(false);
        }
      }
      const tiles = streetTiles(layout.streets);
      for (const l of lots) {
        for (let y = l.y; y < l.y + l.h; y++) {
          for (let x = l.x; x < l.x + l.w; x++) {
            expect(tiles.has(`${x},${y}`), `lot ${l.id} touches a street at ${x},${y}`).toBe(false);
          }
        }
      }
    }
  });

  it('keeps every lot at least 5x5, inside the square, with a valid door and unique id', () => {
    for (let id = 0; id < nodes.length; id++) {
      const n = nodes[id];
      const layout = layoutCity(world, id);
      const ids = new Set<number>();
      for (const l of layout.lots) {
        expect(l.w).toBeGreaterThanOrEqual(5);
        expect(l.h).toBeGreaterThanOrEqual(5);
        expect(l.x).toBeGreaterThanOrEqual(n.x - n.radius);
        expect(l.y).toBeGreaterThanOrEqual(n.y - n.radius);
        expect(l.x + l.w - 1).toBeLessThanOrEqual(n.x + n.radius);
        expect(l.y + l.h - 1).toBeLessThanOrEqual(n.y + n.radius);
        expect([0, 1, 2, 3]).toContain(l.door);
        expect(ids.has(l.id)).toBe(false);
        ids.add(l.id);
      }
    }
  });

  it('places the expected zones per settlement kind', () => {
    const city = layoutCity(world, 2);
    const zones = new Set(city.lots.map((l) => l.zone));
    expect(zones.has('com')).toBe(true);
    expect(zones.has('res')).toBe(true);
    expect(city.lots.length).toBeGreaterThanOrEqual(20);

    const military = layoutCity(world, 3);
    for (const l of military.lots) expect(['mil', 'park']).toContain(l.zone);

    const hamlet = layoutCity(world, 0);
    expect(hamlet.lots.length).toBeGreaterThanOrEqual(3);
  });

  it('lays out all five nodes in under 200 ms', () => {
    const t0 = performance.now();
    for (let id = 0; id < nodes.length; id++) layoutCity(world, id);
    expect(performance.now() - t0).toBeLessThan(200);
  });
});

describe('lot archetypes and district styles', () => {
  it('gives every lot a known archetype and style, one style per settlement ring', () => {
    const styles = new Set<string>();
    for (const n of nodes) {
      const layout = layoutCity(world, n.id);
      const nodeStyles = new Set<string>();
      for (const l of layout.lots) {
        expect(archetypeById(l.arch)).toBeDefined();
        expect(styleById(l.style)).toBeDefined();
        if (n.kind !== 'city') nodeStyles.add(l.style!);
        styles.add(l.style!);
      }
      if (n.kind !== 'city') expect(nodeStyles.size).toBeLessThanOrEqual(1);
    }
    expect(styles.size).toBeGreaterThanOrEqual(2);
  });
});
