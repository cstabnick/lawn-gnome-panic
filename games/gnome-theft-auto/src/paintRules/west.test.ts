import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { BED, BEDS, CROFT } from '../farm/types';
import { PAINT_KINDS } from '../landforms';
import { spitRadius } from '../societies/flock/spit';
import { WADERS_REST } from '../societies/config';
import { GRID_N, resetTerrainOptions, setTerrainOptions } from '../terrain/terrain';
import { paintRuledBytes, paintShadeBytes } from '../terrain/terrainPaint';
import { DRY_RING, westPaintRule } from './west';
import { forCellsIn, type PaintGrids } from './types';

const C = GRID_N - 1;
const code = (k: (typeof PAINT_KINDS)[number]): number => PAINT_KINDS.indexOf(k) + 1;

describe('west paint rule', () => {
  beforeAll(() => setTerrainOptions({ amplitude: 1, testHill: false, landforms: true }));
  afterAll(() => resetTerrainOptions());

  it('has no farm stripes inside the croft fence except on the beds', () => {
    const { base } = paintShadeBytes()!;
    const farm = code('farm');
    let bad = 0, inside = 0;
    const s = CROFT.site;
    forCellsIn({ minX: s.minX + 0.5, maxX: s.maxX - 0.5, minZ: s.minZ + 0.5, maxZ: s.maxZ - 0.5 }, (_i, _j, idx, x, z) => {
      inside++;
      const onBed = BEDS.some((b) => Math.abs(x - b.x) <= BED.w / 2 + 1.2 && Math.abs(z - b.z) <= BED.d / 2 + 1.2);
      if (!onBed && base[idx] === farm) bad++;
    });
    expect(inside).toBeGreaterThan(500);
    expect(bad).toBe(0);
  });

  it('roughens the west fields with straw overlay', () => {
    const { overlay } = paintShadeBytes()!;
    const straw = code('straw');
    let n = 0, hit = 0;
    forCellsIn({ minX: -1380, maxX: -1100, minZ: 120, maxZ: 380 }, (_i, _j, idx) => { n++; if (overlay[idx] === straw) hit++; });
    expect(hit / n).toBeGreaterThan(0.4);
  });

  it("breaks up Wader's Rest's spit and keeps the circle dry", () => {
    const { overlay } = paintShadeBytes()!;
    const mud = code('mud'), c = WADERS_REST.centre, ring = WADERS_REST.circle;
    let n = 0, hit = 0, dry = 0;
    forCellsIn({ minX: c.x - 60, maxX: c.x + 60, minZ: c.z - 60, maxZ: c.z + 60 }, (_i, _j, idx, x, z) => {
      if (Math.hypot(x - c.x, z - c.z) > spitRadius(Math.atan2(z - c.z, x - c.x)) - 2) return;
      n++;
      if (overlay[idx] === mud) hit++;
      if (Math.hypot(x - ring.x, z - ring.z) < Math.min(8, DRY_RING) && overlay[idx] !== 0) dry++;
    });
    expect(hit / n).toBeGreaterThan(0.2);
    expect(dry).toBe(0);
  });

  it('leaves trail cells alone and runs fast', () => {
    const ruled = paintRuledBytes()!;
    expect(ruled.length).toBe(C * C);
    const trail = new Uint8Array(C * C), base = new Uint8Array(C * C), overlay = new Uint8Array(C * C), weight = new Uint8Array(C * C);
    // Every cell is a trail cell: the rule must paint nothing.
    trail.fill(1);
    const grids: PaintGrids = { C, base, overlay, weight, trail, raw: new Uint8Array(C * C), heights: new Float32Array(GRID_N * GRID_N) };
    const t0 = performance.now();
    westPaintRule(grids);
    expect(performance.now() - t0).toBeLessThan(1500);
    expect(base.some((v) => v !== 0)).toBe(false);
    expect(weight.some((v) => v !== 0)).toBe(false);
  });
});
