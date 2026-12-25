// Tile ids. Must mirror the TILE_* constants in assembly/sim.ts (this game's own kernel). Ids 0..13 are the classic set;
// 14..18 are added by the Open World epic (18 = BRIDGE, a passable road tile over shallow water);
// 19 = FENCE is GnomeZ 3's (impassable, never burns, floods or converts). Owned by the E0/E1 foundation.
import type { RoadClass } from './types';

export const T = {
  WATER: 0, BEACH: 1, SWAMP: 2, GRASS: 3, FOREST: 4, HILL: 5, MOUNTAIN: 6, ROAD: 7, TOWN: 8, CITY: 9,
  MILITARY: 10, FARM: 11, INDUSTRIAL: 12, WALL: 13, TREE: 14, BUILDING: 15, STREET: 16, PARK: 17,
  BRIDGE: 18, FENCE: 19,
} as const;
export const TILE_COUNT = 20;
/** Road tile laid over shallow water (must match TILE_BRIDGE in assembly/sim.ts). */
export const BRIDGE_TILE = T.BRIDGE;
/** Road classes whose crossings over water become bridges. */
const BRIDGED_CLASSES: ReadonlySet<RoadClass> = new Set<RoadClass>(['highway', 'arterial', 'street']);

/**
 * The tile a road stamps on `current`. Water becomes a BRIDGE for the bridged classes, and an
 * existing bridge stays a bridge (road widths overlap, so a tile is stamped more than once).
 * Every other tile takes the road's own `road` id.
 */
export function stampRoadTile(current: number, cls: RoadClass, road: number): number {
  if (current === BRIDGE_TILE) return BRIDGE_TILE;
  if (current === T.WATER && BRIDGED_CLASSES.has(cls)) return BRIDGE_TILE;
  return road;
}
export const REGION_SIZE = 2048; // tiles per region side; 1 tile = 2 m (was 4 m)
export const METERS_PER_TILE = 2;
// Road widths in tiles: doubled with the tile size so roads keep their physical width (2 m tiles).
export const ROAD_WIDTH: Record<RoadClass, number> = { highway: 6, arterial: 4, street: 2, lane: 2 };
/** Values of MacroWorld.regionBiome. */
export const Biome = { WATER: 0, GRASS: 1, FOREST: 2, HILLS: 3, MOUNTAIN: 4, SWAMP: 5 } as const;

/** True for WATER..MOUNTAIN (0..6): the terrain tiles the kernel generates. */
export function isNaturalTile(t: number): boolean {
  return t >= 0 && t <= 6;
}

/** Stamps a width x width square centred on (x,y): offsets -floor((width-1)/2) .. +floor(width/2). */
export function forEachRoadTile(x: number, y: number, width: number, put: (x: number, y: number) => void): void {
  const lo = -Math.floor((width - 1) / 2);
  const hi = Math.floor(width / 2);
  for (let dy = lo; dy <= hi; dy++) {
    for (let dx = lo; dx <= hi; dx++) put(x + dx, y + dy);
  }
}
