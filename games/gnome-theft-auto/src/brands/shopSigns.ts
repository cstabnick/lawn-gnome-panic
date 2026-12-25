// W4-17: brand signs on the food shops, cafes and bakeries that exist in the world. Pure data (no three.js, no DOM).
// Positions are read from the world's own data (Pebblewick COUNTERS, the Pardonlin plan, the coast stalls, BODEGA, the
// Acorn Diner stage); shopSigns.test.ts checks the Pardonlin ones against the real plan so they cannot drift.
// Import files in this folder by name (./table), never './brands' (the old Turfton brands module).
import { BODEGA, HIGHWAYS } from '../config';
import { COAST } from '../coast/config';
import { COUNTERS } from '../outskirts/town';
import type { BrandSignPlacement } from './types';

export interface ShopSign {
  /** Unique, kebab-case. */
  readonly id: string;
  /** Brand id from table.ts. */
  readonly brand: string;
  /** District or region the sign counts against (a brand at most 3 times per district). */
  readonly district: string;
  /** Wall mount: the point on the wall face. Pole / roof mount: the foot of the pole. */
  readonly x: number;
  readonly z: number;
  /** Direction the sign face looks (three.js rotation.y; local +z is the front). */
  readonly yaw: number;
  /** Top of the sign above ground, metres. */
  readonly height: number;
  readonly mount: 'wall' | 'pole' | 'roof';
  /** Sign width in metres (the height is 0.4 x width). */
  readonly width: number;
  /** Pole and roof signs: the road it stands by and the distance to its centre line, metres. */
  readonly road?: { readonly id: string; readonly dist: number };
  /** What the sign advertises, for tests and notes. */
  readonly shop: string;
  /** Ground-level base of a roof sign above ground (metres), for signs standing on a roof. */
  readonly base?: number;
}

type Raw = Omit<ShopSign, 'road'> & { readonly roadId?: string };

const PI = Math.PI;
const bw = COAST.boardwalk;
const stall = (id: string): { x: number; z: number } => {
  const s = bw.stalls.find((q) => q.id === id);
  if (!s) throw new Error(`no stall ${id}`);
  return s;
};
const counter = (id: string): { x: number; z: number } => {
  const c = COUNTERS.find((q) => q.id === id);
  if (!c) throw new Error(`no counter ${id}`);
  return c;
};
/** The pole line in front of Pebblewick's west-side shops (the street verge). */
const VERGE_X = 646.3;

const RAW: readonly Raw[] = [
  // ---- Roadside and outer-region businesses: big pole signs, top >= 6 m, within 10 m of the road ----
  { id: 'acorn-diner-pole', shop: 'Route South Acorn Diner', brand: 'route-south-acorn-diner', district: 'cloverfield-farms', x: 8, z: 246, yaw: 0, height: 6.8, mount: 'pole', width: 3.6, roadId: 'south' },
  { id: 'dry-spoon-pole', shop: 'The Dry Spoon', brand: 'the-dry-spoon', district: 'pebblewick', x: VERGE_X, z: counter('diner').z, yaw: 0, height: 6.4, mount: 'pole', width: 3.0, roadId: 'street/pebblewick-main' },
  { id: 'twines-pole', shop: "Twine's General", brand: 'twines-general', district: 'pebblewick', x: VERGE_X, z: counter('store').z, yaw: 0, height: 6.4, mount: 'pole', width: 3.0, roadId: 'street/pebblewick-main' },
  { id: 'ratchets-pole', shop: "Ratchet's Mower & Dew", brand: 'ratchets-mower-and-dew', district: 'pebblewick', x: VERGE_X, z: counter('workshop').z, yaw: 0, height: 6.6, mount: 'pole', width: 3.0, roadId: 'street/pebblewick-main' },
  // ---- Turfton: Bodega & Sons (storefront faces +x, awnings at 3.2 m; the pole stands clear east of the awning poles) ----
  { id: 'bodega-pole', shop: 'Bodega & Sons', brand: 'acorn-cola', district: 'turfton', x: BODEGA.x + 13.5, z: BODEGA.z, yaw: PI / 2, height: 5.6, mount: 'pole', width: 2.4 },
  // ---- Saltbucket Shore: drink brands on the kiosk roofs, 0.3 m behind each name board ----
  { id: 'kiosk-sal-roof', shop: "Spun Sugar Sal's", brand: 'dandelion-fizz', district: 'south-shore', x: stall('spun-sugar-sal').x, z: stall('spun-sugar-sal').z - 0.9, yaw: 0, height: 6.6, mount: 'roof', width: 2.6, base: 4.4 },
  { id: 'kiosk-pickle-roof', shop: 'Plank & Pickle', brand: 'acorn-cola', district: 'south-shore', x: stall('plank-and-pickle').x, z: stall('plank-and-pickle').z - 0.9, yaw: 0, height: 6.6, mount: 'roof', width: 2.6, base: 4.4 },
  { id: 'kiosk-scoop-roof', shop: 'Scoop & Spade', brand: 'dandelion-fizz', district: 'south-shore', x: stall('scoop-and-spade').x, z: stall('scoop-and-spade').z - 0.9, yaw: 0, height: 6.6, mount: 'roof', width: 2.6, base: 4.4 },
  // ---- Pardonlin, Teacup Row: wall blades 0.3 m out, above the banner (3.6 m) and the plaque (4 m) ----
  { id: 'pl-cafe-pardon', shop: 'Cafe Pardon (euro-corner-cafe)', brand: 'cafe-pardon', district: 'teacup-quays', x: -1528.95, z: 140, yaw: PI / 2, height: 6.5, mount: 'wall', width: 2.6 },
  { id: 'pl-bakery-row', shop: 'Bakery, Teacup Row (euro-bakery)', brand: 'chirp-and-crumb', district: 'teacup-quays', x: -1518.25, z: 130, yaw: -PI / 2, height: 6.3, mount: 'wall', width: 2.6 },
  { id: 'pl-bakery-quai-1', shop: 'Bakery, east row (euro-bakery)', brand: 'chirp-and-crumb', district: 'teacup-quays', x: -1466.58, z: 90.63, yaw: 1.6, height: 6.3, mount: 'wall', width: 2.4 },
  { id: 'pl-bakery-quai-2', shop: 'Bakery, east row (euro-bakery)', brand: 'chirp-and-crumb', district: 'teacup-quays', x: -1467.1, z: 67.01, yaw: 1.6, height: 6.3, mount: 'wall', width: 2.4 },
  { id: 'pl-bistro-row-1', shop: 'Bistro, Teacup Row (euro-bistro)', brand: 'grounds-keeper-coffee', district: 'teacup-quays', x: -1529.02, z: 161.92, yaw: PI / 2, height: 6.4, mount: 'wall', width: 2.4 },
  { id: 'pl-bistro-row-2', shop: 'Bistro, Teacup Row (euro-bistro)', brand: 'grounds-keeper-coffee', district: 'teacup-quays', x: -1518.03, z: 142.74, yaw: -PI / 2, height: 6.4, mount: 'wall', width: 2.4 },
  { id: 'pl-bistro-row-3', shop: 'Bistro, east row (euro-bistro)', brand: 'grounds-keeper-coffee', district: 'teacup-quays', x: -1466.29, z: 95.49, yaw: 1.6, height: 6.4, mount: 'wall', width: 2.4 },
  { id: 'pl-bistro-row-4', shop: 'Bistro, Teacup Row (euro-bistro)', brand: 'hat-trick-burgers', district: 'teacup-quays', x: -1529.1, z: 151.68, yaw: PI / 2, height: 6.4, mount: 'wall', width: 2.4 },
  { id: 'pl-bistro-row-5', shop: 'Bistro, Teacup Row (euro-bistro)', brand: 'hat-trick-burgers', district: 'teacup-quays', x: -1518.24, z: 191.46, yaw: -PI / 2, height: 6.4, mount: 'wall', width: 2.4 },
];

/** Distance from (x, z) to a polyline. */
function polyDist(pts: readonly (readonly [number, number])[], x: number, z: number): number {
  let best = Infinity;
  for (let k = 0; k + 1 < pts.length; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1];
    const dx = bx - ax, dz = bz - az;
    const len2 = dx * dx + dz * dz;
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
    best = Math.min(best, Math.hypot(x - (ax + t * dx), z - (az + t * dz)));
  }
  return best;
}

function roadOf(id: string, x: number, z: number): { id: string; dist: number } {
  const h = HIGHWAYS.find((q) => q.id === id);
  if (!h) throw new Error(`no road ${id}`);
  return { id, dist: Math.round(polyDist(h.points, x, z) * 10) / 10 };
}

/** Every food shop, cafe and bakery sign, with the distance to its road worked out from the real road polyline. */
export const SHOP_SIGNS: readonly ShopSign[] = RAW.map(({ roadId, ...s }) => (roadId ? { ...s, road: roadOf(roadId, s.x, s.z) } : s));

/** The signs as brand placements (types.ts). */
export function shopPlacements(): BrandSignPlacement[] {
  return SHOP_SIGNS.map((s) => ({ brand: s.brand, district: s.district, x: s.x, z: s.z, height: s.height, mount: s.mount, ...(s.road ? { road: s.road } : {}) }));
}
