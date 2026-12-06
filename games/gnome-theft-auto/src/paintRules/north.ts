// R2-FX01: the north paint rule (Snowcap Rise). See types.ts for the contract.
//   - The frost band round Mittenholt's and Capwood's thaws and along the region's inner border is a snow *weight* over
//     meadow (thin patchy snow that thickens into white), not the kernel's snow-or-meadow per 2 m cell.
//   - The steep cut and fill batters (gravel in the kernel) get a wavering snow line instead of a saw-tooth edge.
//   - The High Tarn's west and south-west shore gets a soft shingle (gravel) band that feathers into the snow.
// The Pinwheel Ridge crest (the east rule's WIND_SITE, grown 14 m) is left to the east rule.
import { landformInput, waterDistAt, type GroundFacts } from '../landforms';
import { frostBandAt, frostWeight } from '../landforms/northHighlands';
import { fbm, smoothstep } from '../landforms/noise';
import { regionAt } from '../worldBuild/levels';
import { inRockSite } from '../terrain/terrainPaint';
import { WIND_SITE } from './east';
import { cellSlope, forCellsIn, paintCode, setOverlay, type PaintGrids } from './types';

/** The numbers, in one place so the look can be tuned. */
export const NORTH_PAINT = {
  /** Batter snow: weight = 1 - (slope - gravelSlope) / slopeSpan - grain, wobbling with fbm at `batterScale` metres. */
  batterSpan: 0.4, batterScale: 8, batterGrain: 0.45,
  /** The High Tarn's shingle: band width range (m) along the shore, peak weight range, and the shore sides it covers. */
  tarn: { cx: 975, cz: -1610, minWidth: 4, maxWidth: 8, minWeight: 0.6, maxWeight: 0.9 },
  /** Grow the Pinwheel crest box by this much (m): the east rule owns it. */
  windMargin: 14,
} as const;

export function northPaintRule(grids: PaintGrids): void {
  const input = landformInput('north-highlands');
  if (!input) return;
  const { base, trail, raw, heights } = grids;
  const MEADOW = paintCode('meadow'), GRAVEL = paintCode('gravel');
  const facts: GroundFacts = { height: 0, slope: 0, riverDist: 0, waterDist: 0, region: 'north-highlands' };
  const N = NORTH_PAINT, M = N.windMargin;
  const inWind = (x: number, z: number): boolean =>
    x > WIND_SITE.minX - M && x < WIND_SITE.maxX + M && z > WIND_SITE.minZ - M && z < WIND_SITE.maxZ + M;

  // The region's bounding box (data/levels/north-highlands.level.json border: x -1400..1800, z -1800..-900).
  forCellsIn({ minX: -1400, maxX: 1800, minZ: -1800, maxZ: -880 }, (i, j, idx, x, z) => {
    if (trail[idx] || regionAt(x, z) !== 'north-highlands' || inWind(x, z)) return;
    const r = raw[idx];
    if (r !== MEADOW && r !== GRAVEL && r !== paintCode('snow')) return;
    const slope = cellSlope(heights, i, j);
    if (r === GRAVEL && slope > 0.45) {
      // A batter or steep face: snow thins out with slope and wobbles along it, gravel shows through.
      if (inRockSite(x, z)) return;
      const n = 0.5 + 0.5 * fbm(x / N.batterScale, z / N.batterScale, 4471, 2);
      const w = 1 - (slope - 0.45) / N.batterSpan - N.batterGrain * n;
      setOverlay(grids, idx, 'snow', smoothstep(0, 0.55, w));
      return;
    }
    facts.slope = slope;
    const s = frostBandAt(x, z, facts, input);
    if (s === null) return;
    base[idx] = MEADOW;
    setOverlay(grids, idx, 'snow', frostWeight(x, z, s));
  });

  // The High Tarn's shingle beach: gravel overlay along the west and south-west shore.
  const T = N.tarn;
  forCellsIn({ minX: T.cx - 120, maxX: T.cx + 20, minZ: T.cz - 20, maxZ: T.cz + 100 }, (_i, _j, idx, x, z) => {
    if (trail[idx]) return;
    const wd = waterDistAt(x, z);
    if (wd > T.maxWidth + 3) return;
    const ang = (Math.atan2(z - T.cz, x - T.cx) * 180) / Math.PI;      // 0 east, 90 south
    const a = ang < 0 ? ang + 360 : ang;
    const side = smoothstep(95, 125, a) * (1 - smoothstep(235, 265, a));
    if (side <= 0) return;
    const width = T.minWidth + (T.maxWidth - T.minWidth) * (0.5 + 0.5 * fbm(x / 25, z / 25, 4481, 2));
    const peak = T.minWeight + (T.maxWeight - T.minWeight) * (0.5 + 0.5 * fbm(x / 6, z / 6, 4483, 2));
    const edge = 1 - smoothstep(0, width, wd + 1.2 * fbm(x / 5, z / 5, 4485, 1));
    setOverlay(grids, idx, 'gravel', peak * edge * side);
  });
}
