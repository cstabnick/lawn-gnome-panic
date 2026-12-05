// The Loch Moss glen (W3-3, audit WF-1): a village on the loch's south-west shore, reached by a coiling road off the loch-spur.
// This file is the shared contract: ids and the glen's footprint. Layout lives in layout.ts, scenery in build.ts, the
// residents in residents.ts. Pure: no three.js, no DOM.
import { inSite } from '../sites';

/** The glen's slot id (src/data/levels/loch-moss.level.json marker, src/sites.ts SITE_IDS). */
export const GLEN_SLOT = 'loch-glen' as const;

/** The coil road: a plain road path in loch-moss.level.json. Its first vertex is the last vertex of `loch-spur`, (-720, -480), so the road graph joins them. */
export const GLEN_ROAD_ID = 'glen-coil';

/** The spur's end, where the coil leaves it (world coordinates). */
export const GLEN_ROAD_START: readonly [number, number] = [-720, -480];

/** True when (x, z) is inside the glen slot rectangle grown by `margin` (used by the glen's events). */
export function inGlen(x: number, z: number, margin = 0): boolean {
  return inSite(GLEN_SLOT, x, z, margin);
}

/** One of the village's five buildings. `resident` is the id of the GlenResident (residents.ts) who lives there. */
export interface GlenHouse {
  readonly id: 'h1' | 'h2' | 'h3' | 'h4' | 'h5';
  /** A @lawn/prefabs id. */
  readonly prefab: string;
  readonly x: number;
  readonly z: number;
  /** Radians, 0 = front faces +z. */
  readonly yaw: number;
  /** Where the resident stands to talk: the spot in front of the door, on the ground. */
  readonly door: { readonly x: number; readonly z: number };
  readonly resident: 'r1' | 'r2' | 'r3' | 'r4' | 'r5';
}
