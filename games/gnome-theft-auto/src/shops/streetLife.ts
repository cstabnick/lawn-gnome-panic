// Street life at each shop front (W4-5): a queue of townsgnomes, a loiterer, a parked delivery van. Pure data and helpers
// (no three.js, no DOM). Local frame as in fronts.ts: the door at the origin, the street toward local +z, turned by yaw.
import type { AmbientGnomeDef } from '../npc/ambientGnomes';
import type { VehicleKind } from '../types';
import type { ShopId } from './types';

/** Front-local -> world: three rotation.y convention: wx = sx + dx*cos(yaw) + dz*sin(yaw); wz = sz - dx*sin(yaw) + dz*cos(yaw). */
export function frontToWorld(site: { x: number; z: number; yaw: number }, dx: number, dz: number): { x: number; z: number } {
  const c = Math.cos(site.yaw);
  const s = Math.sin(site.yaw);
  return {
    x: site.x + dx * c + dz * s,
    z: site.z - dx * s + dz * c,
  };
}

export interface FrontSite { x: number; z: number; yaw: number }

export interface ShopStreetLife {
  shop: ShopId;
  /** Queue spots in front-local coordinates, 2..4 of them, a line out along the pavement (dz about 1.5..2.5, dx spaced 0.8 apart) facing the door (local yaw PI: forward is local -z). */
  queue: readonly { dx: number; dz: number; look: { hat: number; shirt: number }; name: string; bubble: string }[];
  /** Ammu-Gnation only: one loiterer. */
  loiterer: { dx: number; dz: number; name: string; bubble: string } | null;
  /** Pay 'n' Glaze only: a parked delivery van at the kerb, never moving. yawOffset is added to the front's yaw. */
  van: { kind: VehicleKind; dx: number; dz: number; yawOffset: number } | null;
}

/** Local yaw of a gnome that faces the door (forward is (sin yaw, cos yaw), so local -z is yaw PI). */
const FACE_DOOR = Math.PI;
/** Local yaw of a van lying along the pavement (its nose toward local +x). */
const ALONG_PAVEMENT = Math.PI / 2;

export const SHOP_STREET_LIFE: Record<ShopId, ShopStreetLife> = {
  'ammu-gnation': {
    shop: 'ammu-gnation',
    queue: [
      { dx: -0.8, dz: 2.0, look: { hat: 0x7a4b2a, shirt: 0x4c6b3a }, name: 'Dewey Thistlewick', bubble: 'Surplus rifles, half off. Corporal Pegg counted my pegs twice.' },
      { dx: 0, dz: 2.0, look: { hat: 0x2e5e8c, shirt: 0x8c2e2e }, name: 'Bramble Ogden', bubble: 'Bolt-ons by the acorn. I brought my own acorns.' },
      { dx: 0.8, dz: 2.0, look: { hat: 0xc9a227, shirt: 0x5b3a7a }, name: 'Hester Mull', bubble: 'Pegg says this queue is a fort, and I am the moat.' },
    ],
    loiterer: {
      dx: 2.6,
      dz: 1.0,
      name: 'Vance Pebblewhite',
      bubble: 'Corporal Pegg has counted the pegs. Forty-one. Then again. Forty-one.',
    },
    van: null,
  },
  'pay-n-glaze': {
    shop: 'pay-n-glaze',
    queue: [
      { dx: -0.4, dz: 2.0, look: { hat: 0xe0557a, shirt: 0x2a9d8f }, name: 'Juniper Sprocket', bubble: 'New coat, who dis? Me, after one dip in the lacquer.' },
      { dx: 0.4, dz: 2.0, look: { hat: 0x3d3d3d, shirt: 0xe9c46a }, name: 'Otto Dimplewick', bubble: 'Coat in five seconds, pay in five minutes. Fair deal.' },
    ],
    loiterer: null,
    van: { kind: 'cone-van', dx: 5, dz: 4, yawOffset: ALONG_PAVEMENT },
  },
};

/** Wrap an angle into (-PI, PI]. */
function wrapYaw(a: number): number {
  const twoPi = Math.PI * 2;
  let r = (a + Math.PI) % twoPi;
  if (r <= 0) r += twoPi;
  return r - Math.PI;
}

/** The ambient defs for a shop's queue (+ the loiterer), world coordinates. Ids `shop-queue-<shop>-<i>` / `shop-loiter-<shop>`. */
export function streetLifeDefs(shop: ShopId, site: FrontSite): AmbientGnomeDef[] {
  const life = SHOP_STREET_LIFE[shop];
  const defs: AmbientGnomeDef[] = [];
  const yaw = wrapYaw(site.yaw + FACE_DOOR);
  life.queue.forEach((spot, i) => {
    const w = frontToWorld(site, spot.dx, spot.dz);
    defs.push({
      id: `shop-queue-${shop}-${i}`,
      name: spot.name,
      x: w.x,
      z: w.z,
      yaw,
      look: spot.look,
      bubble: spot.bubble,
      idle: 'cross-arms',
    });
  });
  if (life.loiterer) {
    const w = frontToWorld(site, life.loiterer.dx, life.loiterer.dz);
    defs.push({
      id: `shop-loiter-${shop}`,
      name: life.loiterer.name,
      x: w.x,
      z: w.z,
      yaw,
      look: {},
      bubble: life.loiterer.bubble,
      idle: 'tap-foot',
    });
  }
  return defs;
}

/** The van spec in world coordinates, or null for a shop without one. */
export function streetLifeVan(shop: ShopId, site: FrontSite): { kind: VehicleKind; x: number; z: number; yaw: number } | null {
  const van = SHOP_STREET_LIFE[shop].van;
  if (!van) return null;
  const w = frontToWorld(site, van.dx, van.dz);
  return { kind: van.kind, x: w.x, z: w.z, yaw: wrapYaw(site.yaw + van.yawOffset) };
}
