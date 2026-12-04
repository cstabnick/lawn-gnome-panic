// The east's ground rules (FX14 A7, moved here from terrainPaint.ts by R2-FX01). See types.ts for the contract.
//   - The Dust Flats seam (G5#5): the sand / grass border sits near x 905 (a straight line between two regions). Round it
//     into a ragged band about 60 m wide: a wandering edge, a dry-dirt step, and patches of sand and grass either side.
//   - Pinwheel Ridge (G5#27): the wind-farm site (x 700..1000, z -1245..-1155, +10 m) is grass (and meadow patches)
//     where the ground is gentle, dirt where it is steep; never gravel, snow or ice on the 24 m crest.
import { TERRAIN, WORLD_HALF } from '../config';
import { PAINT_KINDS, type PaintKind } from '../landforms';
import { valueNoise } from '../landforms/noise';
import { inRockSite } from '../terrainPaint';
import type { PaintGrids } from './types';

export const DUST_SEAM_X = 905;
export const WIND_SITE = { minX: 690, maxX: 1010, minZ: -1255, maxZ: -1145, steep: 0.5 } as const;

export function eastPaintRule(grids: PaintGrids): void {
  const { base, heights: g, trail: trailMask, C } = grids;
  const N = C + 1, S = TERRAIN.step, H = WORLD_HALF;
  const kind = (k: PaintKind): number => PAINT_KINDS.indexOf(k) + 1;
  const GRASS = kind('grass'), SAND = kind('sand'), DIRT = kind('dirt'), MEADOW = kind('meadow');
  const BAD = new Set([kind('gravel'), kind('snow'), kind('ice'), kind('rock')]);
  const cellRange = (lo: number, hi: number): [number, number] =>
    [Math.max(0, Math.floor((lo + H) / S)), Math.min(C - 1, Math.ceil((hi + H) / S))];

  // The Dust Flats seam.
  const [si0, si1] = cellRange(DUST_SEAM_X - 75, DUST_SEAM_X + 75);
  for (let j = 0; j < C; j++) {
    const z = -H + (j + 0.5) * S;
    // The edge wanders by tens of metres along z, so no stretch of the border runs straight for long.
    const edge = DUST_SEAM_X + 26 * valueNoise(z / 90, 7, 3301) + 12 * valueNoise(z / 33, 3, 3302);
    for (let i = si0; i <= si1; i++) {
      const idx = j * C + i;
      if (trailMask[idx]) continue;
      const v = base[idx];
      if (v !== 0 && v !== GRASS) continue;
      const x = -H + (i + 0.5) * S;
      const u = 0.5 * valueNoise(x / 14, z / 14, 3303) + 0.5 * valueNoise(x / 6, z / 6, 3304);
      const t = (x - edge) / 36 + 0.9 * u;
      const w = valueNoise(x / 9, z / 9, 3305);
      if (t < -0.7) { if (v === GRASS) base[idx] = SAND; }
      else if (t < -0.25) { if (w > 0.1) base[idx] = DIRT; else if (v === GRASS) base[idx] = SAND; }
      else if (t < 0.3) base[idx] = w > 0.35 ? DIRT : w < -0.35 && v === GRASS ? SAND : GRASS;
      else base[idx] = t < 0.8 && w > 0.3 ? MEADOW : GRASS;
    }
  }

  // Pinwheel Ridge.
  const [wi0, wi1] = cellRange(WIND_SITE.minX, WIND_SITE.maxX), [wj0, wj1] = cellRange(WIND_SITE.minZ, WIND_SITE.maxZ);
  for (let j = wj0; j <= wj1; j++) {
    const z = -H + (j + 0.5) * S;
    for (let i = wi0; i <= wi1; i++) {
      const idx = j * C + i;
      if (trailMask[idx] || !BAD.has(base[idx])) continue;
      const x = -H + (i + 0.5) * S;
      if (inRockSite(x, z) && base[idx] === kind('rock')) continue;
      const h00 = g[j * N + i], h10 = g[j * N + i + 1], h01 = g[(j + 1) * N + i], h11 = g[(j + 1) * N + i + 1];
      const slope = Math.hypot((h10 - h00 + h11 - h01) / (2 * S), (h01 - h00 + h11 - h10) / (2 * S));
      base[idx] = slope >= WIND_SITE.steep ? DIRT : valueNoise(x / 18, z / 18, 4410) > 0.35 ? MEADOW : GRASS;
    }
  }
}
