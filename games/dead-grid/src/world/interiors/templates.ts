// Room templates per zone: which room kinds a building of that zone holds, and how many rooms it gets.
// Pure data plus one pure helper (the optional rng only spreads the count inside its band).
import type { Rng } from '../rng';
import type { RoomKind, Zone } from '../types';

/** Ordered room kinds per zone. Each list is one template; the first kind is the most important. */
export const ZONE_TEMPLATES: Record<Zone, RoomKind[][]> = {
  res: [['living', 'kitchen', 'bed', 'bed', 'bath'], ['living', 'kitchen', 'bed', 'bath'], ['living', 'bed']],
  com: [['store', 'store', 'office'], ['store', 'office']],
  ind: [['workshop', 'workshop', 'store', 'office'], ['workshop', 'store']],
  mil: [['barracks', 'barracks', 'office', 'store'], ['barracks', 'office']],
  park: [['store']],
  farm: [['store', 'workshop'], ['store']],
};

/**
 * Room count for a lot of w x h tiles. Bands by area in tiles:
 * < 40 -> 1 (park/farm: 1..2), < 70 -> 2..3, < 110 -> 3..4, else 4 up to the longest template.
 * Never more than the longest template of the zone, never less than 1.
 * With an rng the count is drawn inside the band; without one the band's low end is returned.
 */
export function roomCountFor(zone: Zone, w: number, h: number, rng?: Rng): number {
  const longest = Math.max(...ZONE_TEMPLATES[zone].map((t) => t.length));
  const area = w * h;
  let lo: number;
  let hi: number;
  if (area < 40) {
    lo = 1;
    hi = zone === 'park' || zone === 'farm' ? 2 : 1;
  } else if (area < 70) {
    lo = 2;
    hi = 3;
  } else if (area < 110) {
    lo = 3;
    hi = 4;
  } else {
    lo = 4;
    hi = longest;
  }
  hi = Math.min(hi, longest);
  lo = Math.max(1, Math.min(lo, hi));
  return rng ? lo + rng.int(hi - lo + 1) : lo;
}
