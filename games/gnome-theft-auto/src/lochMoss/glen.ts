// The Loch Moss glen village, Eelwick (W3-3, audit WF-1): a spiral lane and a green on the flat meadow east of the loch-spur's
// end, and the staithe (jetty, hut, smoker) on the loch's south-west shore strip, joined by a lane. This file is the shared
// contract: ids and the footprints. Layout lives in layout.ts, scenery in build.ts, the residents in residents.ts.
// Pure: no three.js, no DOM.
import { inSite } from '../worldBuild/sites';

/** The green's slot (the meadow, x -735..-609, z -510..-396) and the staithe's slot (x -823..-739, z -559..-525). */
export const GLEN_SLOT = 'loch-glen' as const;
export const STAITHE_SLOT = 'loch-staithe' as const;

/** The coil road (a spiral round the green) and the lane (to the staithe): plain road paths in loch-moss.level.json. Both start at
 * the last vertex of `loch-spur`, (-720, -480), so the road graph joins them. */
export const GLEN_ROAD_ID = 'glen-coil';
export const GLEN_LANE_ID = 'glen-lane';

/** The spur's end, where both leave it (world coordinates). */
export const GLEN_ROAD_START: readonly [number, number] = [-720, -480];

/** True when (x, z) is inside the green's or the staithe's slot rectangle grown by `margin` (used by the village's events). */
export function inGlen(x: number, z: number, margin = 0): boolean {
  return inSite(GLEN_SLOT, x, z, margin) || inSite(STAITHE_SLOT, x, z, margin);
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
