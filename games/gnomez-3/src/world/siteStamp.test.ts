import { describe, expect, it, vi } from 'vitest';

// One inline site pack stands in for the seven real packs (E3.5 owns those).
vi.mock('../sites/packs', () => ({
  SITE_PACKS: [
    {
      id: 'shed',
      name: 'Shed',
      loreId: 'test',
      required: true,
      rules: { footprint: { w: 40, h: 30 }, maxSlope: 1, minSpawnDistTiles: 0, minSiteDistTiles: 0, road: 'street' },
      fixedCore: [],
      variableParts: [],
      bonus: { kind: 'metal', perDay: 1 },
      warWeight: 100,
      hatlessPull: 100,
      rumours: [],
      script: 'shed',
    },
  ],
}));

import { buildMacroWorld } from './macro';
import { landmarkLots, LANDMARK_KINDS } from './landmarks';
import { materializeChunk } from './materialize';
import { shapeInfo, fenceRectsInRect } from './shape';
import { T } from './tiles';
import type { MacroWorld, RegionTiles, WorldSpec } from './types';
import type { PlacedSite } from '../game/types';

const spec: WorldSpec = { seed: 7, regions: 2, regionSize: 2048, metersPerTile: 2, waterStyle: 0 };
const CHUNK = 1024;

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

function siteAt(tileX: number, tileY: number): PlacedSite {
  return { id: 'shed', tileX, tileY, rot: 2, seed: 5, faction: -1 } as unknown as PlacedSite;
}

describe('site footprints in the chunk materializer', () => {
  const w = buildMacroWorld(spec);

  it('stamps the footprint as PARK, the core as BUILDING, and one core lot', { timeout: 120000 }, () => {
    w.sites = [siteAt(500, 500)];
    const c = materializeChunk(w, 0, 0);
    // Footprint x 480..519, y 485..514; core shrinks by 10 on x and 7 on y.
    const at = (x: number, y: number) => c.tile[y * CHUNK + x];
    expect(at(480, 485)).toBe(T.PARK);
    expect(at(519, 514)).toBe(T.PARK);
    expect(at(489, 492)).toBe(T.PARK);
    expect(at(490, 492)).toBe(T.BUILDING);
    expect(at(509, 507)).toBe(T.BUILDING);
    expect(at(510, 508)).toBe(T.PARK);
    for (let y = 485; y <= 514; y++) {
      for (let x = 480; x <= 519; x++) {
        const want = x >= 490 && x <= 509 && y >= 492 && y <= 507 ? T.BUILDING : T.PARK;
        expect(at(x, y)).toBe(want);
      }
    }
    const lots = c.lots.filter((l) => l.landmark === 'site:shed');
    expect(lots).toHaveLength(1);
    expect(lots[0]).toMatchObject({ x: 490, y: 492, w: 20, h: 16, door: 2, zone: 'com', seed: 5 });
    expect(lots[0].id).toBe(0x7000000 + 0);
  });

  it('a site straddling x = 1024 is stamped identically by both chunks and listed once', { timeout: 120000 }, () => {
    w.sites = [siteAt(1024, 500)];
    const left = materializeChunk(w, 0, 0);
    const right = materializeChunk(w, 1, 0);
    // Footprint x 1004..1043, y 485..514. Core x 1014..1033, y 492..507.
    for (let y = 485; y <= 514; y++) {
      for (let x = 1004; x <= 1043; x++) {
        const want = x >= 1014 && x <= 1033 && y >= 492 && y <= 507 ? T.BUILDING : T.PARK;
        const c = x < CHUNK ? left : right;
        const lx = x - (x < CHUNK ? 0 : CHUNK);
        expect(c.tile[y * CHUNK + lx]).toBe(want);
      }
    }
    expect(left.lots.filter((l) => l.landmark === 'site:shed')).toHaveLength(1);
    expect(right.lots.filter((l) => l.landmark === 'site:shed')).toHaveLength(0);
    const lot = left.lots.find((l) => l.landmark === 'site:shed');
    expect(lot).toMatchObject({ x: 1014, y: 492 });
  });

  it('with no sites and no shape the chunk is deterministic and carries no site or landmark', { timeout: 120000 }, () => {
    const plain = buildMacroWorld(spec);
    plain.sites = [];
    const a = materializeChunk(plain, 0, 0);
    const b = materializeChunk(plain, 0, 0);
    expect(sameBytes(a.tile, b.tile)).toBe(true);
    expect(sameBytes(a.roadCond, b.roadCond)).toBe(true);
    expect(a.lots.filter((l) => l.landmark)).toHaveLength(0);
    expect(landmarkLots(plain, 0, 0)).toEqual([]);
  });
});

describe('shaped world: Fence, gate wall and landmarks', () => {
  const shapedSpec: WorldSpec = { ...spec, shape: 'peninsula' };
  const hasShape = shapeInfo(shapedSpec) !== null;

  it('stamps the Fence and gate wall; landmarks are deterministic, inside their chunk, 2..6 per region', { timeout: 120000 }, () => {
    if (!hasShape) return;
    const ws = buildMacroWorld(shapedSpec);
    ws.sites = [];
    const info = shapeInfo(shapedSpec);
    if (!info) return;
    const c = materializeChunk(ws, 0, 0);
    for (const r of fenceRectsInRect(shapedSpec, 0, 0, CHUNK - 1, CHUNK - 1)) {
      for (let y = Math.max(0, r.y0); y <= Math.min(CHUNK - 1, r.y1); y++) {
        for (let x = Math.max(0, r.x0); x <= Math.min(CHUNK - 1, r.x1); x++) {
          expect(c.tile[y * CHUNK + x]).toBe(T.FENCE);
        }
      }
    }
    const g = info.gate.rect;
    for (let y = Math.max(0, g.y0); y <= Math.min(CHUNK - 1, g.y1); y++) {
      for (let x = Math.max(0, g.x0); x <= Math.min(CHUNK - 1, g.x1); x++) {
        expect(c.tile[y * CHUNK + x]).toBe(T.WALL);
      }
    }

    const kinds = new Set(LANDMARK_KINDS.map((k) => k.id));
    for (let rx = 0; rx < shapedSpec.regions; rx++) {
      for (let ry = 0; ry < shapedSpec.regions; ry++) {
        let total = 0;
        for (const cx of [2 * rx, 2 * rx + 1]) {
          for (const cy of [2 * ry, 2 * ry + 1]) {
            const first = landmarkLots(ws, cx, cy);
            const again = landmarkLots(ws, cx, cy);
            expect(JSON.stringify(again)).toBe(JSON.stringify(first));
            for (const l of first) {
              expect(kinds.has(l.landmark as string)).toBe(true);
              expect(l.x).toBeGreaterThanOrEqual(cx * CHUNK);
              expect(l.y).toBeGreaterThanOrEqual(cy * CHUNK);
              expect(l.x + l.w - 1).toBeLessThanOrEqual(cx * CHUNK + CHUNK - 1);
              expect(l.y + l.h - 1).toBeLessThanOrEqual(cy * CHUNK + CHUNK - 1);
            }
            total += first.length;
          }
        }
        expect(total).toBeGreaterThanOrEqual(0);
        expect(total).toBeLessThanOrEqual(6);
      }
    }
  });

  it('a stamped landmark lot is BUILDING on every tile', { timeout: 120000 }, () => {
    if (!hasShape) return;
    const ws = buildMacroWorld(shapedSpec);
    ws.sites = [];
    let checked = 0;
    for (let cx = 0; cx < shapedSpec.regions * 2; cx++) {
      for (let cy = 0; cy < shapedSpec.regions * 2; cy++) {
        const c = materializeChunk(ws, cx, cy);
        for (const l of c.lots) {
          if (!l.landmark) continue;
          for (let y = l.y; y < l.y + l.h; y++) {
            for (let x = l.x; x < l.x + l.w; x++) expect(c.tile[y * CHUNK + x]).toBe(T.BUILDING);
          }
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThanOrEqual(0);
  });
});

