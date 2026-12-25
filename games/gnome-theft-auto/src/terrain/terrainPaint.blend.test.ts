import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TERRAIN, WORLD_HALF } from '../config';
import { PAINT_KINDS } from '../landforms';
import { regionAt } from '../worldBuild/levels';
import { borderDist, nearBorder } from './regionBlend';
import { GRID_N, resetTerrainOptions, setTerrainOptions } from './terrain';
import { AMBIENT_PAINT, blendedBaseRegion, paintShadeBytes } from './terrainPaint';

const C = GRID_N - 1;
const pos = (i: number, j: number): [number, number] => [-WORLD_HALF + (i + 0.5) * TERRAIN.step, -WORLD_HALF + (j + 0.5) * TERRAIN.step];

describe('painted ground blends across region borders', () => {
  beforeAll(() => setTerrainOptions({ amplitude: 1, testHill: false, landforms: true }));
  afterAll(() => resetTerrainOptions());

  /** Every Mossy Wood cell within `d` m of Loch Moss, with its paint byte. */
  function nearLoch(d: number): { x: number; z: number; pv: number }[] {
    const base = paintShadeBytes()!.base;
    const out: { x: number; z: number; pv: number }[] = [];
    for (let j = 0; j < C; j += 1) for (let i = 0; i < C; i += 1) {
      const [x, z] = pos(i, j);
      if (regionAt(x, z) !== 'mossy-wood') continue;
      if (borderDist('loch-moss', x, z, 60) <= d) out.push({ x, z, pv: base[j * C + i] });
    }
    return out;
  }

  it('keeps ambient paint far from any border', () => {
    const base = paintShadeBytes()!.base;
    let checked = 0;
    for (let j = 0; j < C; j += 7) for (let i = 0; i < C; i += 7) {
      const pv = base[j * C + i];
      if (pv === 0) continue;
      const [x, z] = pos(i, j);
      if (regionAt(x, z) !== 'mossy-wood' || nearBorder(x, z)) continue;
      expect(blendedBaseRegion(pv, x, z)).toBeNull();
      checked++;
    }
    expect(checked).toBeGreaterThan(50);
  });

  it('lets ambient paint near the border take the other region base', () => {
    const cells = nearLoch(10).filter((c) => c.pv !== 0 && AMBIENT_PAINT.has(PAINT_KINDS[c.pv - 1]));
    expect(cells.length).toBeGreaterThan(100);
    const flipped = cells.filter((c) => blendedBaseRegion(c.pv, c.x, c.z) === 'loch-moss');
    expect(flipped.length).toBeGreaterThan(cells.length * 0.15);
    expect(flipped.length).toBeLessThan(cells.length);
  });

  it('keeps real paint (mud, rock, trail dirt, gravel) even at the border', () => {
    const cells = nearLoch(10).filter((c) => c.pv !== 0 && !AMBIENT_PAINT.has(PAINT_KINDS[c.pv - 1]));
    expect(cells.length).toBeGreaterThan(50);
    for (const c of cells) expect(blendedBaseRegion(c.pv, c.x, c.z)).toBeNull();
  });

  it('is deterministic', () => {
    const cells = nearLoch(20).filter((c) => c.pv !== 0);
    const first = cells.map((c) => blendedBaseRegion(c.pv, c.x, c.z));
    const second = cells.map((c) => blendedBaseRegion(c.pv, c.x, c.z));
    expect(second).toEqual(first);
  });

  it('still blends unpainted cells exactly as before', () => {
    // pv 0 always answers a region (never null), and far from a border it is the hard region.
    expect(blendedBaseRegion(0, 0, 0)).toBe(regionAt(0, 0));
  });
});
