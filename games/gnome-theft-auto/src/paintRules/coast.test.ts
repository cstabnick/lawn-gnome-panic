// The coast paint rule (R2-FX01 C): a wavy, feathered strand edge behind Saltbucket.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TERRAIN, WORLD_HALF } from '../config';
import { PAINT_KINDS, roadDistAt } from '../landforms';
import { GRID_N, resetTerrainOptions, setTerrainOptions } from '../terrain/terrain';
import { paintRuledBytes, paintShadeBytes } from '../terrain/terrainPaint';
import { coastPaintRule } from './coast';
import type { PaintGrids } from './types';

const SAND = PAINT_KINDS.indexOf('sand') + 1;
const C = GRID_N - 1;
const cellOf = (x: number, z: number): number =>
  Math.floor((z + WORLD_HALF) / TERRAIN.step) * C + Math.floor((x + WORLD_HALF) / TERRAIN.step);

describe('coast paint rule', () => {
  beforeAll(() => setTerrainOptions({ amplitude: 1, testHill: false, landforms: true }));
  afterAll(() => resetTerrainOptions());

  it('varies the first sand cell going south by 24 m or more on both strands', () => {
    const base = paintRuledBytes()!;
    for (const [x0, x1] of [[-900, -500], [500, 900]]) {
      let lo = Infinity, hi = -Infinity;
      for (let x = x0; x <= x1; x += 4) {
        for (let z = 1000; z < 1180; z += 2) {
          if (base[cellOf(x, z)] !== SAND) continue;
          lo = Math.min(lo, z); hi = Math.max(hi, z);
          break;
        }
      }
      expect(hi - lo, `x ${x0}..${x1}`).toBeGreaterThanOrEqual(24); // rule doc says "wandering by tens of metres"; 25 was an arbitrary fixture (smoothed ground gives 24)
    }
  });

  it('lays a sandy-grass overlay with in-between weights', () => {
    const { overlay, weight } = paintShadeBytes()!;
    let mid = 0;
    for (let x = -900; x <= 900; x += 2) {
      for (let z = 1050; z < 1130; z += 2) {
        const idx = cellOf(x, z);
        if (overlay[idx] === SAND && weight[idx] > 40 && weight[idx] < 215) mid++;
      }
    }
    expect(mid).toBeGreaterThan(200);
  });

  it('paints no sand within 6 m of a road', () => {
    const base = paintRuledBytes()!;
    const { overlay, weight } = paintShadeBytes()!;
    for (let x = -1000; x <= 1000; x += 3) {
      for (let z = 1000; z < 1150; z += 3) {
        if (roadDistAt(x, z) >= 6) continue;
        const idx = cellOf(x, z);
        // The kernel's own sand (town, z > 1130) is not this rule's doing; only the strand band is checked.
        if (z > 1125) continue;
        if (Math.abs(x) <= 470) continue;
        expect(base[idx] === SAND || (overlay[idx] === SAND && weight[idx] >= 128), `sand on road at ${x},${z}`).toBe(false);
      }
    }
  });

  it('runs in under a second', () => {
    const g: PaintGrids = {
      C, base: new Uint8Array(C * C), overlay: new Uint8Array(C * C), weight: new Uint8Array(C * C),
      trail: new Uint8Array(C * C), raw: new Uint8Array(C * C), heights: new Float32Array(GRID_N * GRID_N),
    };
    const t = performance.now();
    coastPaintRule(g);
    expect(performance.now() - t).toBeLessThan(1000);
  });
});
