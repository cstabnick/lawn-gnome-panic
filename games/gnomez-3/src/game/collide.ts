// Capsule vs building boxes and blocked tiles (deep water, Fence, walls, tree tiles). E5.3.
import type { KernelViews } from '../sim/kernelStream';
import type { Box } from '../view/buildings';
import { MOVE } from '../config';
import { REGION_SIZE, T } from '../world/tiles';
import type { PlayerState } from './types';

const PASSES = 4;
const TILE_M = 2;

/**
 * Pushes `p.pos` (x, z) out of every box and blocked tile and zeroes the velocity component into the obstacle.
 * Scene-local metres; tile (tx, ty) = floor(x / 2), floor(z / 2). Boxes whose top is within MOVE.vaultHeightM of
 * `p.pos.y` are ignored while `p.vaultT > 0`.
 */
export function resolve(p: PlayerState, boxes: Box[], tileBlocked: (tx: number, ty: number) => boolean): void {
  const r = MOVE.radiusM;
  const reach = r + 0.5;
  for (let pass = 0; pass < PASSES; pass++) {
    let contact = false;
    for (const b of boxes) {
      if (p.pos.y + MOVE.heightM <= b.minY || p.pos.y >= b.maxY) continue;
      if (p.vaultT > 0 && b.maxY - p.pos.y <= MOVE.vaultHeightM) continue;
      const px = p.pos.x, pz = p.pos.z;
      if (px < b.minX - reach || px > b.maxX + reach || pz < b.minZ - reach || pz > b.maxZ + reach) continue;
      if (pushAabb(p, b.minX, b.minZ, b.maxX, b.maxZ, r)) contact = true;
    }
    const cx = Math.floor(p.pos.x / TILE_M), cz = Math.floor(p.pos.z / TILE_M);
    for (let ty = cz - 1; ty <= cz + 1; ty++) {
      for (let tx = cx - 1; tx <= cx + 1; tx++) {
        if (!tileBlocked(tx, ty)) continue;
        const x0 = tx * TILE_M, z0 = ty * TILE_M;
        if (pushAabb(p, x0, z0, x0 + TILE_M, z0 + TILE_M, r)) contact = true;
      }
    }
    if (!contact) break;
  }
}

/**
 * Circle (radius r around p.pos x/z) against the rectangle [minX, maxX] x [minZ, maxZ]. Pushes the centre out along the
 * contact normal, removes the velocity component into the obstacle and refreshes `speed`. Returns true on contact.
 */
function pushAabb(p: PlayerState, minX: number, minZ: number, maxX: number, maxZ: number, r: number): boolean {
  const px = p.pos.x, pz = p.pos.z;
  let nx: number, nz: number;
  if (px >= minX && px <= maxX && pz >= minZ && pz <= maxZ) {
    // Centre inside the box: push out through the nearest face.
    const left = px - minX, right = maxX - px, back = pz - minZ, front = maxZ - pz;
    const least = Math.min(left, right, back, front);
    if (least === left) { nx = -1; nz = 0; p.pos.x = minX - r; }
    else if (least === right) { nx = 1; nz = 0; p.pos.x = maxX + r; }
    else if (least === back) { nx = 0; nz = -1; p.pos.z = minZ - r; }
    else { nx = 0; nz = 1; p.pos.z = maxZ + r; }
  } else {
    const qx = Math.min(Math.max(px, minX), maxX);
    const qz = Math.min(Math.max(pz, minZ), maxZ);
    const dx = px - qx, dz = pz - qz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return false;
    const d = Math.sqrt(d2);
    nx = dx / d; nz = dz / d;
    p.pos.x = qx + nx * r;
    p.pos.z = qz + nz * r;
  }
  const into = p.vel.x * nx + p.vel.z * nz;
  if (into < 0) {
    p.vel.x -= into * nx;
    p.vel.z -= into * nz;
  }
  p.speed = Math.hypot(p.vel.x, p.vel.z);
  return true;
}

/** Window-local tile blocked for walkers: T.WATER, T.WALL, T.FENCE, T.TREE; out-of-window tiles are blocked. */
export function createTileBlocked(views: KernelViews): (tx: number, ty: number) => boolean {
  return (tx, ty) => {
    if (tx < 0 || ty < 0 || tx >= REGION_SIZE || ty >= REGION_SIZE) return true;
    const t = views.tile[ty * REGION_SIZE + tx];
    return t === T.WATER || t === T.WALL || t === T.FENCE || t === T.TREE;
  };
}
