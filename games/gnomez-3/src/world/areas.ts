// Named wild areas (world revamp): the land outside settlements is cut into large cells (Voronoi round seed points),
// each with a kind (pinewood, orchard, meadow, ...) and a gnome name, so the player can tell where they are.
// Pure and deterministic from (seed, world tile). Used by the nature view (tree mix) and the wayfinder HUD.
// STUB from the foundation: the world-areas issue fills it in. Keep every exported signature.
import type { MacroWorld, SettlementKind } from './types';

export type AreaKind = 'pinewood' | 'birch-grove' | 'oak-wood' | 'orchard' | 'meadow' | 'heath' | 'deadwood' | 'mushroom-glade' | 'rocky';
export const AREA_KINDS: readonly AreaKind[] = ['pinewood', 'birch-grove', 'oak-wood', 'orchard', 'meadow', 'heath', 'deadwood', 'mushroom-glade', 'rocky'];

export interface AreaInfo {
  /** Stable id of the area cell (same for every tile in it). */
  id: number;
  kind: AreaKind;
  /** Gnome name, e.g. "Thimble Pines". */
  name: string;
  /** The area's seed point, WORLD tiles. */
  cx: number;
  cy: number;
}

/** Mean spacing of area seed points, WORLD tiles (2 m each): about 400 m. */
export const AREA_CELL_TILES = 200;

/** The area holding WORLD tile (wx, wy). */
export function areaAt(seed: number, wx: number, wy: number): AreaInfo {
  void seed; void wx; void wy;
  return { id: 0, kind: 'meadow', name: 'The Meadow', cx: 0, cy: 0 };
}

export type Bearing = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';

/** Nearest settlement node to WORLD tile (wx, wy): its kind, distance in metres from its edge (0 inside) and compass bearing (N = -y). */
export function nearestSettlement(world: MacroWorld, wx: number, wy: number): { nodeId: number; kind: SettlementKind; distM: number; bearing: Bearing } | null {
  void world; void wx; void wy;
  return null;
}
