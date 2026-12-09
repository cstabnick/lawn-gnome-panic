// Land-use tile stamping (world revamp 2): turns the natural tiles of farmland, pasture, golf, allotment and common
// areas into fields (FARM), hedgerows (TREE), farm tracks (ROAD), mown grass (PARK), bunkers (BEACH) and ponds (WATER).
// STUB from the foundation: the land-stamp issue fills it in. Keep the signature.
import type { MacroWorld, RegionTiles } from './types';

/**
 * Stamps land use into chunk `out` (WORLD origin out.originX/originY, size out.size). Called by materializeChunk after
 * homesteads and before placeTrees. Only touches natural tiles (GRASS, FOREST, HILL); never roads, lots or sites.
 */
export function stampLandUse(w: MacroWorld, out: RegionTiles): void {
  void w; void out;
}
