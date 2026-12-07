// Gnome Theft Auto HUD minimap: pure pin and place selection. Moved verbatim from hud.ts.
import { Blip } from '../types';
import { isPlace, RIM_PLACES } from '../map/mapIcons';

/** The minimap's side, CSS px: 96 on a phone (narrow, or short like a landscape phone), else 128. */
export function minimapPx(): number {
  return window.innerWidth < 420 || window.innerHeight <= 500 ? 96 : 128;
}

/** How many ordinary places the minimap shows at most (G9#15); services and quest pins are on top of this. */
export const MINIMAP_PLACES = 5;
/** How many services (RIM_PLACES) the minimap shows at most, nearest first. */
export const MINIMAP_SERVICES = 4;

/**
 * The places the minimap draws (G9#15): the MINIMAP_SERVICES nearest services (RIM_PLACES) in range, then the
 * MINIMAP_PLACES nearest other places in range. Never a `tower` (downtown's skyline would fill the map). `range`: world units from the player to the edge.
 * Returned nearest first, each with its distance (the larger of |dx| and |dz|, the minimap's square measure).
 */
export function minimapPlaces<B extends Blip>(blips: readonly B[], px: number, pz: number, range: number): { b: B; d: number }[] {
  const services: { b: B; d: number }[] = [];
  const others: { b: B; d: number }[] = [];
  for (const b of blips) {
    if (!isPlace(b) || b.kind === 'tower') continue;
    const d = Math.max(Math.abs(b.x - px), Math.abs(b.z - pz));
    if (d >= range) continue;
    (RIM_PLACES.has(b.kind) ? services : others).push({ b, d });
  }
  others.sort((a, c) => a.d - c.d);
  services.sort((a, c) => a.d - c.d);
  return [...services.slice(0, MINIMAP_SERVICES), ...others.slice(0, MINIMAP_PLACES)].sort((a, c) => a.d - c.d);
}

/** How many quest-giver / living pins the minimap draws at full strength (G9#15). */
export const MINIMAP_PINS = 3;

/**
 * The minimap's non-place pins that stay at full strength (G9#15): the nearest `max` that are neither an objective
 * (`quest`) nor a player. Those two, and places, are never capped; the caller draws the rest dimmed.
 */
export function capMinimapPins<B extends { x: number; z: number; quest?: unknown; player?: unknown }>(
  blips: readonly B[], px: number, pz: number, max = MINIMAP_PINS,
): Set<B> {
  const cand: { b: B; d: number }[] = [];
  for (const b of blips) {
    if (b.quest || b.player) continue;
    cand.push({ b, d: Math.max(Math.abs(b.x - px), Math.abs(b.z - pz)) });
  }
  cand.sort((a, c) => a.d - c.d);
  return new Set(cand.slice(0, max).map((c) => c.b));
}
