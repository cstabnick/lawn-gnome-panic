// R2-FX01 north rule: the frost band is a snow weight, not a switch; the greens stay green; trails stay clear; it is fast.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TERRAIN, WORLD_HALF } from '../config';
import { PAINT_KINDS } from '../landforms';
import { GRID_N, heightGrid, resetTerrainOptions, setTerrainOptions } from '../terrain/terrain';
import { paintAt, paintRawBytes, paintShadeBytes } from '../terrain/terrainPaint';
import { northPaintRule } from './north';
import type { PaintGrids } from './types';

const C = GRID_N - 1;
const SNOW = PAINT_KINDS.indexOf('snow') + 1;
const GRAVEL = PAINT_KINDS.indexOf('gravel') + 1;
const cellOf = (x: number, z: number): number =>
  Math.floor((z + WORLD_HALF) / TERRAIN.step) * C + Math.floor((x + WORLD_HALF) / TERRAIN.step);

function freshGrids(): PaintGrids {
  return {
    C, base: new Uint8Array(C * C), overlay: new Uint8Array(C * C), weight: new Uint8Array(C * C),
    trail: new Uint8Array(C * C), raw: paintRawBytes()!, heights: heightGrid()!,
  };
}

describe('north paint rule', () => {
  beforeAll(() => setTerrainOptions({ amplitude: 1, testHill: false, landforms: true }));
  afterAll(() => resetTerrainOptions());

  it('lays a real transition of snow weights over the frost band', () => {
    const { overlay, weight } = paintShadeBytes()!;
    let mid = 0, any = 0;
    // Mittenholt's green and the frost round it.
    for (let z = -1400; z <= -1250; z += 2) {
      for (let x = 440; x <= 600; x += 2) {
        const k = cellOf(x, z);
        if (overlay[k] !== SNOW) continue;
        any++;
        if (weight[k] > 40 && weight[k] < 215) mid++;
      }
    }
    expect(any).toBeGreaterThan(50);
    expect(mid).toBeGreaterThan(30);
  });

  it('keeps Mittenholt and Capwood green', () => {
    expect(paintAt(550, -1375)).toBe('meadow');
    expect(paintAt(250, -1180)).toBe('meadow');
  });

  it('lays no overlay and repaints nothing on trail cells', () => {
    const grids = freshGrids();
    grids.trail.fill(1);
    northPaintRule(grids);
    expect(grids.overlay.some((v) => v !== 0)).toBe(false);
    expect(grids.base.some((v) => v !== 0)).toBe(false);
  });

  it('puts a gravel shingle band on the tarn shore', () => {
    const { overlay } = paintShadeBytes()!;
    let n = 0;
    for (let z = -1640; z <= -1560; z += 2) for (let x = 870; x <= 915; x += 2) if (overlay[cellOf(x, z)] === GRAVEL) n++;
    expect(n).toBeGreaterThan(10);
  });

  it('runs in under 1.5 s', () => {
    const grids = freshGrids();
    const t0 = performance.now();
    northPaintRule(grids);
    expect(performance.now() - t0).toBeLessThan(1500);
  });
});
