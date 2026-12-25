// Open World terrain: fills one region's natural tiles, elevation and water depth.
// Pure function of (spec, tile coordinates). Ports the kernel's topography thresholds
// (assembly/sim.ts generateWorld step 1) and river pass, per tile, so regions line up without seams.
import { fbm } from './noise';
import { mixSeed } from './rng';
import { isFenceTile, shapeInfo, shapedField } from './shape';
import { T } from './tiles';
import type { MacroWorld, RegionTiles } from './types';

const RIVER_SCALE = 1400; // tiles (2 m each): same physical river width as 700 at 4 m

/** Fills out.tile, out.elevation and out.water for the region at out.originX/originY. roadCond, lots, trees, herds are untouched. */
export function sampleTerrain(w: MacroWorld, out: RegionTiles): void {
  const spec = w.spec;
  const size = out.size;
  const riverSeed = mixSeed(spec.seed, 991);
  const gl = shapeInfo(spec)?.gateLand ?? null;
  const riverOn = spec.waterStyle !== 2;
  const rw = spec.waterStyle === 1 ? 0.012 : spec.waterStyle === 0 ? 0.008 : 0.005;

  for (let y = 0; y < size; y++) {
    const wy = out.originY + y;
    for (let x = 0; x < size; x++) {
      const wx = out.originX + x;
      const f = shapedField(spec, wx, wy);
      const elev = f.elev;
      const moisture = f.moisture;
      const waterLevel = f.waterLevel;
      const i = y * size + x;

      out.elevation[i] = Math.min(255, Math.max(0, Math.round(elev * 255)));

      let tile: number;
      if (elev < waterLevel) tile = T.WATER;
      else if (elev < waterLevel + 0.035) tile = T.BEACH;
      else if (elev < waterLevel + 0.085 && moisture > 0.58) tile = T.SWAMP;
      else if (elev > 0.79) tile = T.MOUNTAIN;
      else if (elev > 0.65) tile = T.HILL;
      else if (moisture > 0.54 || (elev > 0.52 && moisture > 0.46)) tile = T.FOREST;
      else tile = T.GRASS;

      const inGate = gl !== null && wx >= gl.x0 && wx <= gl.x1 && wy >= gl.y0 && wy <= gl.y1;
      if (riverOn && !inGate && elev <= 0.79 && Math.abs(fbm(wx / RIVER_SCALE, wy / RIVER_SCALE, riverSeed) - 0.5) < rw) {
        tile = T.WATER;
      }

      if (gl !== null && isFenceTile(spec, wx, wy)) tile = T.FENCE;

      out.tile[i] = tile;
      out.water[i] = tile === T.WATER ? 85 : tile === T.SWAMP ? 14 : 0;
    }
  }
}
