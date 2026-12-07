// E8.5 Mounting: find a vehicle, get in (repairing or refuelling first when needed), get out.
import type { Box } from '../view/buildings';
import { count, type Inventory, type Ctx } from './inventory';
import type { PlayerState } from './types';
import { repair, refuel, repairCost, VEHICLE_SPECS, type Vehicle, type VehicleStore } from './vehicles';

/** How close the player must be (to the vehicle centre minus its radius) to board. */
export const MOUNT_RANGE_M = 2.2;
/** Search radius handed to the store; comfortably above the largest radius plus MOUNT_RANGE_M. */
const SEARCH_M = 12;
/** Player collision radius and height used when looking for a clear spot to stand on. */
const PLAYER_R = 0.4;
const PLAYER_H = 1.8;
/** Tile size used by tileBlocked (tile = floor(metres / 2)). */
const TILE_M = 2;

/** The vehicle to act on from `p`: nearest un-driven vehicle with distance to its centre <= radius + MOUNT_RANGE_M, else null. */
export function findMountable(store: VehicleStore, p: PlayerState): Vehicle | null {
  const v = store.nearest(p.pos.x, p.pos.z, SEARCH_M);
  if (!v || v.driver !== -1) return null;
  const d = Math.hypot(v.x - p.pos.x, v.z - p.pos.z);
  return d <= VEHICLE_SPECS[v.kind].radius + MOUNT_RANGE_M ? v : null;
}

/** The one-line prompt for a vehicle: 'Repair (needs 2 mats)', 'Refuel (needs Black Dew)', 'Refuel', 'Drive'. */
export function mountPrompt(v: Vehicle, inv: Inventory, ctx: Ctx, coarse: boolean): string {
  let label: string;
  if (v.wreck) {
    label = `Repair (needs ${repairCost(v.kind)} mats)`;
  } else if (v.fuel <= 0) {
    label = count(inv, 'black-dew', ctx) > 0 ? 'Refuel' : 'Refuel (needs Black Dew)';
  } else {
    label = 'Drive';
  }
  const key = coarse ? 'Tap Enter' : 'Press F';
  return `${key}: ${label}`;
}

export type InteractResult = { kind: 'mounted' | 'repaired' | 'refueled' | 'blocked'; message: string };

/** Enter pressed beside `v`: wreck -> repair (mats); dry tank -> refuel if the bag has Black Dew, else blocked; otherwise mount (sets v.driver = p.uid, p.inVehicle = v.id, p.vel zero). */
export function interact(v: Vehicle, p: PlayerState, inv: Inventory, ctx: Ctx): InteractResult {
  if (v.wreck) {
    const r = repair(v, inv, ctx);
    return { kind: r.ok ? 'repaired' : 'blocked', message: r.message };
  }
  if (v.fuel <= 0) {
    const r = refuel(v, inv, ctx);
    return { kind: r.ok ? 'refueled' : 'blocked', message: r.message };
  }
  if (v.driver !== -1 && v.driver !== p.uid) {
    return { kind: 'blocked', message: 'Someone is already driving it.' };
  }
  v.driver = p.uid;
  p.inVehicle = v.id;
  p.vel = { x: 0, y: 0, z: 0 };
  p.speed = 0;
  return { kind: 'mounted', message: `Driving the ${VEHICLE_SPECS[v.kind].name}.` };
}

/** The seat position in scene space: v + R(yaw) * spec.seat (use the vehicle's yaw only; the view adds roll and pitch). */
export function seatWorld(v: Vehicle): { x: number; y: number; z: number } {
  const [sx, sy, sz] = VEHICLE_SPECS[v.kind].seat;
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  return { x: v.x + sx * c + sz * s, y: v.y + sy, z: v.z - sx * s + sz * c };
}

/** Get out: v.driver = -1, p.inVehicle = -1; the player stands at the nearest clear spot beside the vehicle (left, right, behind, ahead; clear of boxes and blocked tiles), speed 0. Returns false if there is none (stay in). */
export function dismount(v: Vehicle, p: PlayerState, boxes: readonly Box[], tileBlocked: (tx: number, ty: number) => boolean, heightAt: (x: number, z: number) => number): boolean {
  const spec = VEHICLE_SPECS[v.kind];
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  // Vehicle frame in world XZ: left = local +x, forward = local +z.
  const left = { x: c, z: -s };
  const forward = { x: s, z: c };
  const side = spec.halfWidth + 1.0;
  const along = spec.radius + 1.0;
  const candidates = [
    { x: v.x + left.x * side, z: v.z + left.z * side },
    { x: v.x - left.x * side, z: v.z - left.z * side },
    { x: v.x - forward.x * along, z: v.z - forward.z * along },
    { x: v.x + forward.x * along, z: v.z + forward.z * along },
  ];
  for (const cand of candidates) {
    const y = heightAt(cand.x, cand.z);
    if (!clearSpot(cand.x, cand.z, y, boxes, tileBlocked)) continue;
    p.pos = { x: cand.x, y, z: cand.z };
    p.yaw = v.yaw;
    p.vel = { x: 0, y: 0, z: 0 };
    p.speed = 0;
    v.driver = -1;
    p.inVehicle = -1;
    return true;
  }
  return false;
}

/** A standing spot is clear when no box overlaps the player's circle and column, and its tile is open. */
function clearSpot(x: number, z: number, y: number, boxes: readonly Box[], tileBlocked: (tx: number, ty: number) => boolean): boolean {
  if (tileBlocked(Math.floor(x / TILE_M), Math.floor(z / TILE_M))) return false;
  for (const b of boxes) {
    if (!(b.maxY > y && b.minY < y + PLAYER_H)) continue;
    const nx = Math.max(b.minX, Math.min(x, b.maxX));
    const nz = Math.max(b.minZ, Math.min(z, b.maxZ));
    const dx = x - nx, dz = z - nz;
    if (dx * dx + dz * dz < PLAYER_R * PLAYER_R) return false;
  }
  return true;
}
