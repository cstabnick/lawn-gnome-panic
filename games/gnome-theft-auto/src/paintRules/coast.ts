// The coast's ground rules (R2-FX01 C, G3 N2): outside Saltbucket the kernel paints a ruler-straight sand edge at z 1130
// (and a straight rectangle round the town at |x| 460, z 1000). Here the sand line becomes a wavy band 20-40 m wider than
// the kernel's, fading into the grass through a sandy-grass overlay, with grass islands inside the sand near the line.
// The town's sand rectangle gets the same feathering on its sides and its north edge.
import { regionAt } from '../worldBuild/levels';
import { fbm, valueNoise } from '../landforms/noise';
import { roadDistAt } from '../landforms';
import { waterDepthAt } from '../water/water';
import { forCellsIn, paintCode, setOverlay, type PaintGrids } from './types';

const SAND = paintCode('sand'), GRASS = paintCode('grass');
const KERNEL_LINE = 1130, TOWN_HALF = 460, TOWN_NORTH = 1000;

/** North edge of the strand sand at world x: 20-40 m north of the kernel's line, wandering by tens of metres. */
export function strandEdgeZ(x: number): number {
  const widen = 30 + 10 * valueNoise(x / 130, 1.7, 5101);
  return KERNEL_LINE - widen + 34 * valueNoise(x / 110, 3.1, 5102) + 12 * valueNoise(x / 37, 5.3, 5103);
}

/** Half-width of the town's sand at z (x edge of the rectangle, wobbled). */
function townEdgeX(z: number): number {
  return TOWN_HALF + 16 * valueNoise(z / 45, 2.3, 5111) + 6 * valueNoise(z / 17, 4.1, 5112);
}

export function coastPaintRule(grids: PaintGrids): void {
  const { base, trail } = grids;
  forCellsIn({ minX: -1800, maxX: 1800, minZ: 985, maxZ: 1150 }, (_i, _j, idx, x, z) => {
    if (trail[idx]) return;
    const v = base[idx];
    if (v !== 0 && v !== SAND && v !== GRASS) return;
    // Positive = on sand: the strand (south of the wavy edge) or the town (inside its wobbled rectangle).
    const dStrand = z - strandEdgeZ(x);
    const dTownX = townEdgeX(z) - Math.abs(x);
    const dTownN = z - (TOWN_NORTH + 7 * valueNoise(x / 60, 6.1, 5121) + 3 * valueNoise(x / 19, 1.3, 5122));
    const d = Math.max(dStrand, Math.min(dTownX, dTownN));
    // Far from every edge nothing changes (the kernel's sand stays, the lawn stays).
    if (d > 14 || d < -22) return;
    if (regionAt(x, z) !== 'south-shore') return;
    if (roadDistAt(x, z) < 6 || waterDepthAt(x, z) > 0) return;
    const band = 12 + 5 * valueNoise(x / 55, z / 55, 5131);
    const grain = 0.5 * valueNoise(x / 9, z / 9, 5132) + 0.5 * fbm(x / 20, z / 20, 5133, 2);
    if (d > 0) {
      // Grass islands (with their own sandy rim) sit inside the sand just south of the edge.
      const island = d < 11 && grain + 0.6 * valueNoise(x / 24, z / 24, 5134) > 0.62;
      if (island) { base[idx] = GRASS; setOverlay(grids, idx, 'sand', 0.35); return; }
      base[idx] = SAND;
      grids.overlay[idx] = 0; grids.weight[idx] = 0;
      return;
    }
    // North of the line: grass with sand blended over it, weight 0.9 at the line down to nothing at the band's far side.
    base[idx] = GRASS;
    const w = 0.9 * (1 + d / band) + 0.25 * grain;
    if (w > 0.04) setOverlay(grids, idx, 'sand', Math.min(0.95, w));
    else { grids.overlay[idx] = 0; grids.weight[idx] = 0; }
  });
}
