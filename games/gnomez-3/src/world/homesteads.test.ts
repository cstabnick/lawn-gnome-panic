import { describe, expect, it } from 'vitest';
import { buildMacroWorld } from './macro';
import { materializeChunk } from './materialize';
import { homesteadLots, homesteadsOfRegion } from './homesteads';
import { archetypeById } from './archetypes';
import { T } from './tiles';
import type { Lot, MacroWorld, WorldSpec } from './types';

const CHUNK = 1024;
const shaped: WorldSpec = { seed: 1337, regions: 16, regionSize: 2048, metersPerTile: 2, waterStyle: 0, shape: 'fenced-basin' };

/** Regions 0..3 in each direction: 16 regions, enough to see every setting and farmstead in a world. */
function sampleRegions(): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let ry = 0; ry < 4; ry++) for (let rx = 0; rx < 4; rx++) out.push([rx, ry]);
  return out;
}

function allLots(w: MacroWorld): Lot[] {
  const out: Lot[] = [];
  for (const [rx, ry] of sampleRegions()) out.push(...homesteadsOfRegion(w, rx, ry));
  return out;
}

function inChunk(l: Lot, cx: number, cy: number): boolean {
  const x0 = cx * CHUNK;
  const y0 = cy * CHUNK;
  return l.x >= x0 && l.y >= y0 && l.x + l.w - 1 <= x0 + CHUNK - 1 && l.y + l.h - 1 <= y0 + CHUNK - 1;
}

describe('homesteads', () => {
  const w = buildMacroWorld(shaped);
  const lots = allLots(w);

  it('is deterministic: the same world gives equal lists', () => {
    const again = buildMacroWorld(shaped);
    for (const [rx, ry] of sampleRegions()) {
      expect(JSON.stringify(homesteadsOfRegion(again, rx, ry))).toEqual(JSON.stringify(homesteadsOfRegion(w, rx, ry)));
    }
  });

  it('places homesteads, each wholly inside one chunk', () => {
    expect(lots.length).toBeGreaterThan(0);
    for (const l of lots) {
      const cx = Math.floor(l.x / CHUNK);
      const cy = Math.floor(l.y / CHUNK);
      expect(inChunk(l, cx, cy), `lot ${l.id}`).toBe(true);
    }
  });

  it('no two lots overlap', () => {
    for (let i = 0; i < lots.length; i++) {
      for (let j = i + 1; j < lots.length; j++) {
        const a = lots[i];
        const b = lots[j];
        const apart = a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
        expect(apart, `lots ${a.id} and ${b.id}`).toBe(true);
      }
    }
  });

  it('keeps every lot outside the settlement circles', () => {
    for (const l of lots) {
      for (const n of w.nodes) {
        const dx = Math.max(0, l.x - n.x, n.x - (l.x + l.w - 1));
        const dy = Math.max(0, l.y - n.y, n.y - (l.y + l.h - 1));
        expect(Math.hypot(dx, dy) > n.radius, `lot ${l.id} vs node ${n.id}`).toBe(true);
      }
    }
  });

  it('gives every lot a known archetype with a wild setting, and a style and id in range', () => {
    for (const l of lots) {
      const a = archetypeById(l.arch);
      expect(a, `lot ${l.id} arch ${l.arch}`).toBeDefined();
      expect(a!.wild.length, `${a!.id} wild`).toBeGreaterThan(0);
      expect(l.style).toBeTruthy();
      expect(l.id).toBeGreaterThanOrEqual(0x6800000);
      expect(l.id).toBeLessThanOrEqual(0x6ffffff);
    }
  });

  it('uses at least 3 distinct archetypes over the world', () => {
    const arches = new Set(lots.map((l) => l.arch));
    expect(arches.size).toBeGreaterThanOrEqual(3);
  });

  it('homesteadLots of a chunk equals its region list filtered to the chunk', () => {
    for (const [rx, ry] of sampleRegions().slice(0, 6)) {
      for (let cy = ry * 2; cy <= ry * 2 + 1; cy++) {
        for (let cx = rx * 2; cx <= rx * 2 + 1; cx++) {
          const expected = homesteadsOfRegion(w, rx, ry).filter((l) => inChunk(l, cx, cy));
          expect(JSON.stringify(homesteadLots(w, cx, cy))).toEqual(JSON.stringify(expected));
        }
      }
    }
  });

  it('a materialised chunk lists homestead lots on building or farm tiles', () => {
    let checked = 0;
    for (const [rx, ry] of sampleRegions()) {
      for (let cy = ry * 2; cy <= ry * 2 + 1 && checked < 6; cy++) {
        for (let cx = rx * 2; cx <= rx * 2 + 1 && checked < 6; cx++) {
          if (homesteadLots(w, cx, cy).length === 0) continue;
          const t = materializeChunk(w, cx, cy);
          for (const l of t.lots) {
            if (l.id < 0x6800000 || l.id > 0x6ffffff) continue;
            const tile = t.tile[l.y * t.size + l.x];
            expect([T.BUILDING, T.FARM], `lot ${l.id} tile`).toContain(tile);
            checked++;
          }
        }
      }
    }
    expect(checked).toBeGreaterThan(0);
  }, 60000);
});
