// Furnishing plan (world revamp): which prefabs stand in each room of a building, picked by tags from @lawn/prefabs
// with stablePick, so adding prefabs to the library moves few existing pieces. Pure (no three.js scene work).
// STUB from the foundation: the furnishing issue fills it in. Keep every exported signature.
import type { FloorPlan, Lot } from '../world/types';

export interface FurniturePlacement {
  /** @lawn/prefabs id. */
  prefab: string;
  /** Scene metres, same frame as buildings.ts (window-local tile * 2 + cell * 0.5). */
  x: number;
  z: number;
  /** Radians; 0 = the prefab's front faces +z. */
  yaw: number;
  /** Room id in plan.rooms. */
  room: number;
  /** A container (chest, crate, barrel, shelf): a storage piece. */
  storage: boolean;
  /** Collider radius in metres (from the prefab footprint), or 0 for walk-through pieces. */
  solidR: number;
  /** Collider height in metres (0 when solidR is 0). */
  solidH: number;
}

/** Furniture for one lot's building. Deterministic in (lot, plan). Empty for landmarks and open/ruined shells without rooms. */
export function furnishLot(lot: Lot, plan: FloorPlan): FurniturePlacement[] {
  void lot; void plan;
  return [];
}
