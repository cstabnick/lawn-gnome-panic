// Homesteads (world revamp): small buildings outside settlements (farmsteads by roads, cabins in woods, ruins,
// watchtowers on hills), as Lots with an archetype from BUILDING_ARCHETYPES' wild settings.
// STUB from the foundation: the homesteads issue fills it in and stamps them in materialize.ts.
import type { Lot, MacroWorld } from './types';

/** Homestead lots of chunk (cx, cy) (1024x1024 tiles), WORLD tile coordinates, each wholly inside the chunk. */
export function homesteadLots(w: MacroWorld, cx: number, cy: number): Lot[] {
  void w; void cx; void cy;
  return [];
}
