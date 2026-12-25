// Big-map tiles: the map re-drawn per zoom level into 512 px tiles (a small LRU). Moved verbatim from hud.ts (epic 5).
import type { BigMapState } from './bigMapState';
import { paintWorld } from './paintWorld';

// Tiles: the map is re-drawn per zoom level into 512 px tiles (a small LRU), so it stays sharp at every zoom. Up to the
// whole-world picture's own detail the picture itself is drawn.
export const TILE_PX = 512;
export const TILE_MAX = 64;
export const TILE_S0 = 0.125; // level 0: px per world unit; each level doubles it

export function tileFor(bm: BigMapState, level: number, i: number, j: number, make: boolean): HTMLCanvasElement | null {
  const key = `${level}/${i}/${j}`;
  const have = bm.tiles.get(key);
  if (have) {
    bm.tiles.delete(key); // most recently used goes last
    bm.tiles.set(key, have);
    return have;
  }
  if (!make || !bm.bgWorld) return null;
  let c: HTMLCanvasElement | undefined;
  if (bm.tiles.size >= TILE_MAX) {
    const oldest = bm.tiles.keys().next().value as string;
    c = bm.tiles.get(oldest);
    bm.tiles.delete(oldest);
  }
  if (!c) {
    c = document.createElement('canvas');
    c.width = TILE_PX;
    c.height = TILE_PX;
  }
  const g = c.getContext('2d');
  if (!g) return null;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, TILE_PX, TILE_PX);
  const s = TILE_S0 * 2 ** level;
  const T = TILE_PX / s;
  paintWorld(g, bm.bgWorld, s, i * TILE_PX, j * TILE_PX, { u0: i * T, v0: j * T, u1: (i + 1) * T, v1: (j + 1) * T });
  bm.tiles.set(key, c);
  return c;
}
