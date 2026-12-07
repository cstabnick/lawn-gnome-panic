// The east's ground rules (FX14 A7, moved here from terrainPaint.ts by R2-FX01). See types.ts for the contract.
//   - The Dust Flats seam (G5#5): the sand / grass border sits near x 905 (a straight line between two regions). Round it
//     into a ragged band about 60 m wide: a wandering edge, a dry-dirt step, and patches of sand and grass either side.
//   - Pinwheel Ridge (G5#27, D68): the crest is wind-scoured snow: thin snow over grass and earth, feathered over 8-12 m
//     into the Rise's full snow; bare dirt only round the plinths, along the cable trench and the track; never grey scree.
import { TERRAIN, WORLD_HALF } from '../config';
import { PAINT_KINDS, type PaintKind } from '../landforms';
import { WIND_FARM } from '../campus/types';
import { distToPolyline, smoothstep, valueNoise } from '../landforms/noise';
import { inRockSite } from '../terrain/terrainPaint';
import { cellSlope, forCellsIn, setOverlay, type PaintGrids } from './types';

export const DUST_SEAM_X = 905;
export const WIND_SITE = { minX: 690, maxX: 1010, minZ: -1255, maxZ: -1145, steep: 0.5 } as const;

export function eastPaintRule(grids: PaintGrids): void {
  const { base, heights: g, trail: trailMask, C } = grids;
  const N = C + 1, S = TERRAIN.step, H = WORLD_HALF;
  const kind = (k: PaintKind): number => PAINT_KINDS.indexOf(k) + 1;
  const GRASS = kind('grass'), SAND = kind('sand'), DIRT = kind('dirt'), MEADOW = kind('meadow');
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

  // Pinwheel Ridge (D68): a wind-scoured snowy crest. Grass and earth show through a thin snow overlay, which thickens
  // into the Rise's full snow over 8-12 m beyond the site; bare dirt rings the plinths and follows the cable trench.
  const GRAVEL = kind('gravel'), ROCK = kind('rock');
  const SCOUR = PINWHEEL_SCOUR;
  const crestZ = (x: number): number => {
    const ps = WIND_FARM.pinwheels;
    if (x <= ps[0].x) return ps[0].z;
    for (let n = 1; n < ps.length; n++) {
      if (x <= ps[n].x) return ps[n - 1].z + ((ps[n].z - ps[n - 1].z) * (x - ps[n - 1].x)) / (ps[n].x - ps[n - 1].x);
    }
    return ps[ps.length - 1].z;
  };
  const trench: [number, number][] = WIND_FARM.pinwheels.map((p): [number, number] => [p.x, p.z + SCOUR.trenchZ]);
  const nearMast = WIND_FARM.pinwheels.reduce((a, b) => (Math.abs(b.x - WIND_FARM.substation.x) < Math.abs(a.x - WIND_FARM.substation.x) ? b : a));
  const branch: [number, number][] = [[nearMast.x, nearMast.z + SCOUR.trenchZ], [WIND_FARM.substation.x - 4, WIND_FARM.substation.z + 1.5]];
  const grow = SCOUR.grow;
  forCellsIn({ minX: WIND_SITE.minX - grow, maxX: WIND_SITE.maxX + grow, minZ: WIND_SITE.minZ - grow, maxZ: WIND_SITE.maxZ + grow },
    (i, j, idx, x, z) => {
      if (trailMask[idx]) return;
      const v = base[idx];
      if (v === ROCK && inRockSite(x, z)) return;
      const dx = Math.max(WIND_SITE.minX - x, 0, x - WIND_SITE.maxX), dz = Math.max(WIND_SITE.minZ - z, 0, z - WIND_SITE.maxZ);
      const dEdge = Math.hypot(dx, dz);
      // A wandering feather edge, 8-12 m wide.
      const wob = valueNoise(x / 22, z / 22, 4421);
      const f = 1 - smoothstep(0, SCOUR.featherMin + (SCOUR.featherMax - SCOUR.featherMin) * (0.5 + 0.5 * wob), dEdge);
      if (f <= 0) { if (v === GRAVEL || v === ROCK) base[idx] = DIRT; return; }
      const slope = cellSlope(g, i, j);
      // Distance to the nearest plinth (a 4 m square) and to the cable trench.
      let dPlinth = Infinity;
      for (const p of WIND_FARM.pinwheels) {
        const ex = Math.max(Math.abs(x - p.x) - SCOUR.plinthHalf, 0), ez = Math.max(Math.abs(z - p.z) - SCOUR.plinthHalf, 0);
        dPlinth = Math.min(dPlinth, Math.hypot(ex, ez));
      }
      const dTrench = Math.min(distToPolyline(x, z, trench), distToPolyline(x, z, branch));
      const n = valueNoise(x / 4, z / 4, 4423);
      const bare = dPlinth + 0.5 * n < SCOUR.bareRing || dTrench + 0.4 * n < SCOUR.bareTrench;
      // Thin on the top of the crest, thicker down the north (lee) flank, in clumps.
      const lee = Math.max(-1, Math.min(1, (crestZ(x) - z) / 14));
      let scoured = SCOUR.scoured + SCOUR.leeGain * lee + SCOUR.patch * (0.7 * valueNoise(x / 9, z / 9, 4424) + 0.3 * valueNoise(x / 3.5, z / 3.5, 4425));
      if (slope >= WIND_SITE.steep) scoured *= 0.9;
      let w = f * scoured + (1 - f);
      // Soft rim round the bare rings, so the plinth sits in a ring that fades into snow instead of a hard disc.
      if (bare) w = 0;
      else w *= smoothstep(SCOUR.bareRing - 0.4, SCOUR.bareRing + 1.6, dPlinth + 0.5 * n);
      if (f > SCOUR.baseFrom + 0.1 * wob || bare) {
        base[idx] = bare || slope >= WIND_SITE.steep ? DIRT : valueNoise(x / 18, z / 18, 4410) > 0.35 ? MEADOW : GRASS;
      } else if (v === GRAVEL || v === ROCK) base[idx] = DIRT;
      if (w <= 0.01) { grids.overlay[idx] = 0; grids.weight[idx] = 0; } else setOverlay(grids, idx, 'snow', w);
    });
}

/** The numbers of the Pinwheel Ridge scoured-snow paint (metres unless noted), shared with the tests. */
export const PINWHEEL_SCOUR = {
  grow: 14, featherMin: 8, featherMax: 12, plinthHalf: 2, bareRing: 3, bareTrench: 1.5, trenchZ: -3,
  scoured: 0.64, leeGain: 0.1, patch: 0.12, baseFrom: 0.1,
} as const;
