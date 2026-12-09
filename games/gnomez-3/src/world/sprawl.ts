// Suburbs (world revamp 2): lanes and house lots spreading out of towns and cities into 'suburb' areas.
// STUB from the foundation: the sprawl issue fills it in. Keep the signatures.
import type { Lot, MacroWorld, RoadEdge } from './types';

/**
 * Suburb streets and lots overlapping chunk (cx, cy) (1024x1024 tiles), WORLD tile coordinates. Streets may cross the
 * chunk edge, and so may lots: materializeChunk paints every returned lot clipped to the chunk and lists it only in the
 * chunk holding its top-left tile, so the result must not depend on the chunk asked for (compute per area, then filter).
 * materializeChunk paints streets on GRASS/FOREST/HILL tiles only and paints lots unconditionally, so lots must already
 * be clear of roads, settlement circles, sites, landmark lots, the Fence and water (homesteads are placed after and avoid them).
 */
export function suburbsForChunk(w: MacroWorld, cx: number, cy: number): { streets: RoadEdge[]; lots: Lot[] } {
  void w; void cx; void cy;
  return { streets: [], lots: [] };
}
