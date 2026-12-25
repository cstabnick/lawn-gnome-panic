// Big-map legend filter: pure, no DOM. A "legend key" names one kind of marker on the big map; the player can hide a key.
import type { Blip } from '../types';

/** The legend key of the route line (not a blip). */
export const ROUTE_KEY = 'route';
/** Legend key of an other-player dot. */
export const PLAYER_KEY = 'player';
/** Legend key of a plain dot with no kind (a parked vehicle). */
export const VEHICLE_KEY = 'vehicle';

/** The legend key of one blip: its `kind`, else 'player' (b.player) else 'vehicle'. */
export function legendKeyOf(b: Blip): string {
  if (b.kind) return b.kind;
  if (b.player) return PLAYER_KEY;
  return VEHICLE_KEY;
}

/** The blips whose legend key is not in `hidden`, in the original order. Returns `blips` itself when `hidden` is empty. */
export function filterBlips(blips: readonly Blip[], hidden: ReadonlySet<string>): readonly Blip[] {
  if (hidden.size === 0) return blips;
  return blips.filter((b) => !hidden.has(legendKeyOf(b)));
}

/** Returns a new set with `key` removed if present, added if absent (the input is not changed). */
export function toggleHidden(hidden: ReadonlySet<string>, key: string): Set<string> {
  const next = new Set(hidden);
  if (next.has(key)) next.delete(key);
  else next.add(key);
  return next;
}
