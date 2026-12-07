// W4-17: roadside fuel stations. Pure (no three.js, no DOM): which site holds which brand, and where the tall pole sign
// stands. The slot markers (epic 'W4-17', src/data/levels) reserve the ground; stationsBuild.ts builds it.
import { highways } from '../worldBuild/levels';
import { anchorOf, siteById, type SiteId } from '../worldBuild/sites';
import { brandById } from './table';
import type { BrandSignPlacement } from './types';

export interface FuelStation {
  readonly siteId: SiteId;
  /** A fuel brand id from ./table. */
  readonly brand: string;
  /** The highway the station stands on (a `paths` id in the region document). */
  readonly roadId: string;
}

/** Top of the pole sign above the ground, metres. */
export const FUEL_SIGN_HEIGHT = 7.5;
/** Width of the sign panel, metres. */
export const FUEL_SIGN_WIDTH = 5;

// Dustpan Dew Stop on the outer roads; Sprig & Dew and Black Dew on the bands. A brand shows at most 3 times per region.
export const STATIONS: readonly FuelStation[] = [
  { siteId: 'fuel-south', brand: 'dustpan-dew-stop', roadId: 'south' },
  { siteId: 'fuel-east-outer', brand: 'dustpan-dew-stop', roadId: 'east-outer' },
  { siteId: 'fuel-west-outer', brand: 'dustpan-dew-stop', roadId: 'west-outer' },
  { siteId: 'fuel-north-outer', brand: 'dustpan-dew-stop', roadId: 'north-outer' },
  { siteId: 'fuel-south-band', brand: 'sprig-and-dew', roadId: 'south-band' },
  { siteId: 'fuel-west-band', brand: 'black-dew', roadId: 'west-band-south' },
];

/** Nearest point of a polyline to (px, pz): the point and its distance. */
export function nearestOnLine(pts: readonly (readonly [number, number])[], px: number, pz: number): { x: number; z: number; dist: number } {
  let best = { x: pts[0][0], z: pts[0][1], dist: Infinity };
  for (let k = 0; k + 1 < pts.length; k++) {
    const [ax, az] = pts[k], [bx, bz] = pts[k + 1];
    const dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1)));
    const x = ax + t * dx, z = az + t * dz, dist = Math.hypot(px - x, pz - z);
    if (dist < best.dist) best = { x, z, dist };
  }
  return best;
}

/** Where a station's pole stands and which way it faces (toward the road's nearest point), world coordinates. */
export function stationSign(s: FuelStation): { x: number; z: number; yaw: number; dist: number } {
  const a = anchorOf(s.siteId, 'sign');
  const road = highways().find((h) => h.id === s.roadId);
  if (!road) throw new Error(`station ${s.siteId}: no road "${s.roadId}"`);
  const n = nearestOnLine(road.points, a.x, a.z);
  return { x: a.x, z: a.z, yaw: Math.atan2(n.x - a.x, n.z - a.z), dist: n.dist };
}

/** One pole-sign placement per station. */
export function fuelPlacements(): BrandSignPlacement[] {
  return STATIONS.map((s) => {
    const p = stationSign(s);
    if (!brandById(s.brand)) throw new Error(`station ${s.siteId}: unknown brand "${s.brand}"`);
    return {
      brand: s.brand, district: siteById(s.siteId).region, x: p.x, z: p.z,
      height: FUEL_SIGN_HEIGHT, mount: 'pole' as const, road: { id: s.roadId, dist: p.dist },
    };
  });
}
