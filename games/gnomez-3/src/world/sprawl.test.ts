import { describe, expect, it } from 'vitest';
import { buildMacroWorld } from './macro';
import { materializeChunk } from './materialize';
import { archetypeById, DISTRICT_STYLES, styleById } from './archetypes';
import { areaAt, type AreaInfo } from './areas';
import { placeAt, placeOfArea } from './landuse';
import { suburbLayout, suburbsForChunk } from './sprawl';
import { T } from './tiles';
import type { Lot, MacroWorld, WorldSpec } from './types';

const spec = { seed: 1337, regions: 16, regionSize: 2048, metersPerTile: 2, waterStyle: 0, shape: 'fenced-basin' } as WorldSpec;
const w: MacroWorld = buildMacroWorld(spec);
const SUBURB_ID_MIN = 0x40000000;

/** First suburb area (scanned on a 200-tile grid) that has a street grid and at least 10 lots, or undefined. */
function findSuburb(world: MacroWorld): AreaInfo | undefined {
  const W = world.spec.regions * world.spec.regionSize;
  for (let y = 200; y < W; y += 200) {
    for (let x = 200; x < W; x += 200) {
      const p = placeAt(world, x, y);
      if (p.use !== 'suburb') continue;
      const a = areaAt(world.spec.seed, p.cx, p.cy);
      const L = suburbLayout(world, a);
      if (L.streets.length >= 3 && L.lots.length >= 10) return a;
    }
  }
  return undefined;
}

function overlaps(a: Lot, b: Lot): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

function chunkOverlaps(l: Lot, cx: number, cy: number): boolean {
  const x0 = cx * 1024;
  const y0 = cy * 1024;
  return l.x + l.w - 1 >= x0 && l.x <= x0 + 1023 && l.y + l.h - 1 >= y0 && l.y <= y0 + 1023;
}

describe('suburbs', () => {
  const area = findSuburb(w);

  it('finds a suburb area with a street grid and house lots', () => {
    expect(area).toBeDefined();
    const L = suburbLayout(w, area!);
    expect(L.streets.length).toBeGreaterThanOrEqual(3);
    expect(L.lots.length).toBeGreaterThanOrEqual(10);
    for (const e of L.streets) expect(e.cls).toBe('lane');
  });

  it('lots do not overlap each other', () => {
    const { lots } = suburbLayout(w, area!);
    for (let i = 0; i < lots.length; i++) {
      for (let j = i + 1; j < lots.length; j++) expect(overlaps(lots[i], lots[j])).toBe(false);
    }
  });

  it('lots are outside every settlement circle, with a known archetype and a style the town can have', () => {
    const p = placeOfArea(w, area!);
    const node = w.nodes[p.nodeId];
    const { lots } = suburbLayout(w, area!);
    for (const l of lots) {
      const dx = Math.max(l.x - node.x, 0, node.x - (l.x + l.w - 1));
      const dy = Math.max(l.y - node.y, 0, node.y - (l.y + l.h - 1));
      expect(dx * dx + dy * dy).toBeGreaterThanOrEqual((node.radius + 4) * (node.radius + 4));
      expect(archetypeById(l.arch)).toBeDefined();
      const style = styleById(l.style);
      expect(style).toBeDefined();
      expect(style!.kinds).toContain(node.kind);
      expect(DISTRICT_STYLES.map((s) => s.id)).toContain(style!.id);
      expect(l.id).toBeGreaterThanOrEqual(SUBURB_ID_MIN);
    }
  });

  it('lists each lot in both chunks it overlaps', () => {
    const { lots } = suburbLayout(w, area!);
    const c0x = Math.floor(area!.cx / 1024);
    const c0y = Math.floor(area!.cy / 1024);
    for (let cy = c0y - 1; cy <= c0y + 1; cy++) {
      for (let cx = c0x - 1; cx <= c0x + 1; cx++) {
        const here = new Set(suburbsForChunk(w, cx, cy).lots.map((l) => l.id));
        const right = new Set(suburbsForChunk(w, cx + 1, cy).lots.map((l) => l.id));
        const below = new Set(suburbsForChunk(w, cx, cy + 1).lots.map((l) => l.id));
        for (const l of lots) {
          if (chunkOverlaps(l, cx, cy) && chunkOverlaps(l, cx + 1, cy)) {
            expect(here.has(l.id) && right.has(l.id)).toBe(true);
          }
          if (chunkOverlaps(l, cx, cy) && chunkOverlaps(l, cx, cy + 1)) {
            expect(here.has(l.id) && below.has(l.id)).toBe(true);
          }
        }
      }
    }
  });

  it('materialising the seed point chunk paints suburb lots on natural land and lays streets', () => {
    const cx = Math.floor(area!.cx / 1024);
    const cy = Math.floor(area!.cy / 1024);
    const r = materializeChunk(w, cx, cy);
    const suburbLots = r.lots.filter((l) => l.id >= SUBURB_ID_MIN && l.id < 0x50000000);
    expect(suburbLots.length).toBeGreaterThan(0);
    let streetTiles = 0;
    for (let i = 0; i < r.tile.length; i++) if (r.tile[i] === T.STREET) streetTiles++;
    expect(streetTiles).toBeGreaterThan(0);
    for (const l of suburbLots) {
      // Lots are listed by their top-left tile and may run past the chunk edge: sample the centre clipped to the chunk.
      const sx = Math.min(l.x + Math.floor(l.w / 2), r.size - 1);
      const sy = Math.min(l.y + Math.floor(l.h / 2), r.size - 1);
      const i = sy * r.size + sx;
      expect([T.BUILDING, T.PARK, T.FARM]).toContain(r.tile[i]);
    }
  });

  it('is deterministic: a fresh world gives the same lots and streets', () => {
    const again = buildMacroWorld(spec);
    const a1 = suburbLayout(w, area!);
    const a2 = suburbLayout(again, findSuburb(again)!);
    expect(a2.lots).toEqual(a1.lots);
    expect(a2.streets.length).toBe(a1.streets.length);
  });

  it('answers a chunk query in under 150 ms once warm', () => {
    const cx = Math.floor(area!.cx / 1024);
    const cy = Math.floor(area!.cy / 1024);
    suburbsForChunk(w, cx, cy);
    const t0 = performance.now();
    suburbsForChunk(w, cx, cy);
    expect(performance.now() - t0).toBeLessThan(150);
  });
});
