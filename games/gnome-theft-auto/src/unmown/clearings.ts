// The Unmown's named areas and the spots its long grass must keep clear of (FX15, D16). Pure data, no three.js.
// The tall-grass field (tallGrass.ts) reads these; the vignettes, Oldroot Wood and Reedmere place their props inside
// them. World metres (+x east, +z south, north is -z).

export interface Rect { x0: number; x1: number; z0: number; z1: number }
export interface Clearing { id: string; x: number; z: number; r: number }

/** The Long Meadow: the waist-high grass (lore). */
export const LONG_MEADOW: Rect = { x0: -780, x1: -340, z0: -1760, z1: -1520 };
/** Oldroot Wood (south edge pulled to z -1360 by FX15 so the Wood Hide looks into it). Its floor is 'forest' paint. */
export const OLDROOT: Rect = { x0: -1800, x1: -1540, z0: -1730, z1: -1360 };
/** Reedmere's open water (water/reedmere). */
export const MARSH_WATER: Rect = { x0: -1260, x1: -1040, z0: -1705, z1: -1605 };
/** The whole preserve (the-unmown region's land): x -1800..-200, z -1800..-1400, plus x -1800..-1400, z -1400..-900. */
export const PRESERVE: readonly Rect[] = [
  { x0: -1800, x1: -200, z0: -1800, z1: -1400 },
  { x0: -1800, x1: -1400, z0: -1400, z1: -900 },
];

/**
 * Round clearings in the grass: story vignettes the player must see, and spots where people stand. The survey that
 * never came back is deliberately NOT here (the grass swallowed it); the mower's stripe is MOWER_STRIPE.
 */
export const CLEARINGS: readonly Clearing[] = [
  { id: 'last-dandelion', x: -600, z: -1658, r: 8 },
  { id: 'picnic', x: -470, z: -1500, r: 3.5 },
  { id: 'birdwatchers', x: -1180, z: -1590, r: 4.5 },
  // FX15 moves the fairy ring 70 m in front of the Wood Hide, so the hide frames it (G6#9).
  { id: 'fairy-ring', x: -1695, z: -1400, r: 6 },
  { id: 'ranger-hat', x: -1622, z: -1366, r: 4 },
  { id: 'mower', x: -600, z: -1590, r: 2.2 },
];

/** The one-metre stripe the mower cut behind itself before it gave up: 1 m wide, z -1597..-1583 at x -600. Kept short. */
export const MOWER_STRIPE: Rect = { x0: -600.6, x1: -599.4, z0: -1597.5, z1: -1582.5 };

/** Half-width of the mown strip either side of a trail's edge (D16: "a mown 2 m strip runs only along the trails"). */
export const MOWN_STRIP = 2;

export function inRect(r: Rect, x: number, z: number): boolean {
  return x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
}
