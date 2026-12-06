// Painted ground type, tree cover and sprinkler pits, from the paint file (E1-areas.md W3).
import type { GroundType } from '../types';
import { GROUND } from '../types';
import { MAP } from '../config';
import type { PaintDoc } from './index';

const CELL = 1;
const PIT_R = 0.4;
const NX = Math.ceil(MAP.w / CELL);
const NZ = Math.ceil(MAP.d / CELL);

/** Squared distance from (px, pz) to the segment a-b. */
function segDist2(px: number, pz: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az;
  const len2 = dx * dx + dz * dz;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2)) : 0;
  const ex = ax + dx * t - px, ez = az + dz * t - pz;
  return ex * ex + ez * ez;
}

export function createGround(paint: PaintDoc): {
  groundAt(x: number, z: number): GroundType; coverAt(x: number, z: number): number; pitAt(x: number, z: number): boolean;
} {
  const cells = new Uint8Array(NX * NZ).fill(GROUND.grass);
  for (const g of paint.ground) {
    const code = GROUND[g.type];
    // Only visit the cells the shape can touch.
    let x0 = 0, x1 = NX - 1, z0 = 0, z1 = NZ - 1;
    if (g.rect) {
      x0 = Math.max(0, Math.floor(g.rect[0] - MAP.minX)); x1 = Math.min(NX - 1, Math.ceil(g.rect[2] - MAP.minX));
      z0 = Math.max(0, Math.floor(g.rect[1] - MAP.minZ)); z1 = Math.min(NZ - 1, Math.ceil(g.rect[3] - MAP.minZ));
    }
    const hw = g.line ? g.line.width / 2 : 0;
    for (let j = z0; j <= z1; j++) {
      const z = MAP.minZ + (j + 0.5) * CELL;
      for (let i = x0; i <= x1; i++) {
        const x = MAP.minX + (i + 0.5) * CELL;
        let hit = false;
        if (g.rect) hit = x >= g.rect[0] && x <= g.rect[2] && z >= g.rect[1] && z <= g.rect[3];
        else if (g.circle) hit = (x - g.circle[0]) ** 2 + (z - g.circle[1]) ** 2 <= g.circle[2] ** 2;
        else if (g.line) {
          const pts = g.line.points;
          for (let k = 0; k + 1 < pts.length && !hit; k++) {
            hit = segDist2(x, z, pts[k][0], pts[k][1], pts[k + 1][0], pts[k + 1][1]) <= hw * hw;
          }
        }
        if (hit) cells[j * NX + i] = code;
      }
    }
  }
  return {
    groundAt(x, z) {
      const i = Math.max(0, Math.min(NX - 1, Math.floor((x - MAP.minX) / CELL)));
      const j = Math.max(0, Math.min(NZ - 1, Math.floor((z - MAP.minZ) / CELL)));
      return cells[j * NX + i] as GroundType;
    },
    coverAt(x, z) {
      let best = 0;
      for (const c of paint.cover) {
        if (x >= c.rect[0] && x <= c.rect[2] && z >= c.rect[1] && z <= c.rect[3] && c.amount > best) best = c.amount;
      }
      return best;
    },
    pitAt(x, z) {
      for (const p of paint.pits) if ((x - p[0]) ** 2 + (z - p[1]) ** 2 <= PIT_R * PIT_R) return true;
      return false;
    },
  };
}
