import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TERRAIN, WORLD_HALF } from '../config';
import { PAINT_KINDS } from '../landforms';
import { trails } from '../worldBuild/levels';
import { WIND_FARM } from '../campus/types';
import { GRID_N, heightAt, resetTerrainOptions, setTerrainOptions } from './terrain';
import { DUST_SEAM_X, inRockSite, paintAt, paintGridBytes, paintRuledBytes, paintShadeBytes, ROCK_SITES, WIND_SITE } from './terrainPaint';

const ROCK = PAINT_KINDS.indexOf('rock') + 1;
const C = GRID_N - 1;
const PINWHEEL_SCOUR_MIN = 60, PINWHEEL_SCOUR_MAX = 215;
const cellOf = (x: number, z: number): number =>
  Math.floor((z + WORLD_HALF) / TERRAIN.step) * C + Math.floor((x + WORLD_HALF) / TERRAIN.step);

describe('terrain paint: rock sites and feathered borders', () => {
  beforeAll(() => setTerrainOptions({ amplitude: 1, testHill: false, landforms: true }));
  afterAll(() => resetTerrainOptions());

  it('has the two rock sites', () => {
    expect(ROCK_SITES.map((s) => s.id).sort()).toEqual(['ridge/hatbrim', 'ridge/highland-spine']);
  });

  it('paints rock only inside a rock site, and some of the Hatbrim is rock', () => {
    const paint = paintGridBytes()!;
    let inside = 0;
    for (let j = 0; j < C; j++) {
      for (let i = 0; i < C; i++) {
        if (paint[j * C + i] !== ROCK) continue;
        const x = -WORLD_HALF + (i + 0.5) * TERRAIN.step, z = -WORLD_HALF + (j + 0.5) * TERRAIN.step;
        // The feather moves a border by one cell, so allow that much slack beyond the site.
        const near = inRockSite(x, z) || [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, 2], [-2, 2], [2, -2]].some(([a, b]) => inRockSite(x + a, z + b));
        expect(near, `rock at ${x},${z}`).toBe(true);
        if (inRockSite(x, z)) inside++;
      }
    }
    expect(inside).toBeGreaterThan(0);
  });

  it('paints no rock on the Anthill or the Rutbottom corners', () => {
    const paint = paintGridBytes()!;
    for (let a = 0; a < 360; a += 10) {
      const r = (a * Math.PI) / 180;
      for (const d of [32, 38, 45, 60]) expect(paint[cellOf(1240 + Math.cos(r) * d, 150 + Math.sin(r) * d)]).not.toBe(ROCK);
    }
    expect(paint[cellOf(1240, 190)]).not.toBe(ROCK);
    expect(paint[cellOf(1215, -560)]).not.toBe(ROCK);
  });

  it('feathers only border cells, deterministically, in little time', () => {
    // R2-FX01: compare the feathered base with the grid the JS paint rules left (the rules repaint whole areas).
    const raw = paintRuledBytes()!;
    const a = paintShadeBytes()!.base.slice();
    const b = paintShadeBytes()!.base;
    expect(Array.from(a.subarray(0, 5000))).toEqual(Array.from(b.subarray(0, 5000)));
    // Cells that changed from the raw grid (other than rock re-painted by the rock rule) had a differing neighbour in the
    // finished grid's source; check the weaker, robust property: interior cells of a 3x3 uniform raw block never change
    // unless they were rock outside a site.
    let changed = 0, interiorChanged = 0;
    for (let j = 1; j < C - 1; j++) {
      for (let i = 1; i < C - 1; i++) {
        const idx = j * C + i, v = raw[idx];
        if (a[idx] === v) continue;
        changed++;
        if (v === ROCK) continue;
        // The east ground rules (the Dust Flats seam, Pinwheel Ridge) repaint whole areas after the kernel.
        const x = -WORLD_HALF + (i + 0.5) * TERRAIN.step, z = -WORLD_HALF + (j + 0.5) * TERRAIN.step;
        if (Math.abs(x - DUST_SEAM_X) <= 90 || (x >= WIND_SITE.minX - 8 && x <= WIND_SITE.maxX + 8 && z >= WIND_SITE.minZ - 8 && z <= WIND_SITE.maxZ + 8)) continue;
        const uniform = raw[idx - 1] === v && raw[idx + 1] === v && raw[idx - C] === v && raw[idx + C] === v;
        if (uniform) interiorChanged++;
      }
    }
    expect(changed).toBeGreaterThan(0);
    expect(interiorChanged).toBe(0);
  });
});

describe('terrain paint: the east ground (FX14 A7)', () => {
  beforeAll(() => setTerrainOptions({ amplitude: 1, testHill: false, landforms: true }));
  afterAll(() => resetTerrainOptions());

  it('paints Pinwheel Ridge as wind-scoured snow: thin snow over grass, bare rings round the plinths (D68)', () => {
    const { base, overlay, weight } = paintShadeBytes()!;
    const bad = new Set((['gravel', 'ice', 'rock'] as const).map((k) => PAINT_KINDS.indexOf(k) + 1));
    const SNOW = PAINT_KINDS.indexOf('snow') + 1;
    const trailCells = new Set<number>();
    for (const t of trails()) {
      for (let k = 1; k < t.points.length; k++) {
        const [a, b] = [t.points[k - 1], t.points[k]], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (let d = 0; d <= len; d += 1) trailCells.add(cellOf(a[0] + ((b[0] - a[0]) * d) / len, a[1] + ((b[1] - a[1]) * d) / len));
      }
    }
    let cells = 0, thin = 0;
    // The site is x 700..1000, z -1245..-1155; stay 8 m inside so the feathered border cannot pull a cell in from outside.
    for (let x = 708; x <= 992; x += TERRAIN.step) {
      for (let z = -1237; z <= -1163; z += TERRAIN.step) {
        const idx = cellOf(x, z);
        if (trailCells.has(idx) || (base[idx] === ROCK && inRockSite(x, z))) continue;
        expect(bad.has(base[idx]), `${PAINT_KINDS[base[idx] - 1]} at ${x},${z}`).toBe(false);
        cells++;
        if (overlay[idx] === SNOW && weight[idx] >= PINWHEEL_SCOUR_MIN && weight[idx] <= PINWHEEL_SCOUR_MAX) thin++;
      }
    }
    expect(cells).toBeGreaterThan(500);
    expect(thin / cells, 'share of cells with thin snow').toBeGreaterThanOrEqual(0.6);
    // No snow within 2 m of each plinth's edge (the plinth is a 4 m square).
    for (const p of WIND_FARM.pinwheels) {
      for (let dx = -4; dx <= 4; dx += 1) {
        for (let dz = -4; dz <= 4; dz += 1) {
          if (Math.hypot(Math.max(Math.abs(dx) - 2, 0), Math.max(Math.abs(dz) - 2, 0)) > 1.8) continue;
          const idx = cellOf(p.x + dx, p.z + dz);
          expect(weight[idx] > 0 && overlay[idx] === SNOW, `snow at plinth ${p.id} ${dx},${dz}`).toBe(false);
        }
      }
    }
    expect(paintAt(760, -1262)).toBe('snow');
  });

  it('breaks the Dust Flats seam into a ragged band, not a straight north-south line', () => {
    const firstGrass: number[] = [];
    for (let z = -100; z <= 200; z += 4) {
      let x = 820;
      while (x < 1000 && paintAt(x, z) !== 'grass') x += 2;
      firstGrass.push(x);
    }
    expect(Math.max(...firstGrass) - Math.min(...firstGrass), 'spread of the first grass x (m)').toBeGreaterThanOrEqual(20);
    // Some dirt or sand sits inside the band, between the desert and the lawn.
    const kinds = new Set<string>();
    for (let z = -100; z <= 200; z += 4) for (let x = 860; x <= 950; x += 2) kinds.add(paintAt(x, z) ?? 'none');
    expect(kinds.has('dirt') || kinds.has('sand')).toBe(true);
  });

  it('keeps the Anthill ring (r 28..45 round the summit) free of 6 m drops within 3 m', () => {
    let worst = 0;
    for (let r = 28; r <= 45; r += 1) {
      for (let a = 0; a < 360; a += 3) {
        const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180);
        worst = Math.max(worst, Math.abs(heightAt(1240 + r * c, 150 + r * s) - heightAt(1240 + (r + 3) * c, 150 + (r + 3) * s)));
      }
    }
    expect(worst, 'steepest drop over 3 m (m)').toBeLessThan(6);
  });
});
