import { describe, it, expect } from 'vitest';
import { resolve, createTileBlocked } from './collide';
import { newPlayer } from './types';
import { MOVE } from '../config';
import { REGION_SIZE, T } from '../world/tiles';
import type { KernelViews } from '../sim/kernelStream';
import type { Box } from '../view/buildings';

const r = MOVE.radiusM;
const none = () => false;

function box(minX: number, minY: number, minZ: number, maxX: number, maxY: number, maxZ: number): Box {
  return { minX, minY, minZ, maxX, maxY, maxZ };
}

describe('resolve: boxes', () => {
  it('(a) walking into a box face stops at minX - radius and zeroes the x velocity', () => {
    const b = box(0, 0, -5, 4, 3, 5);
    const p = newPlayer(1, -0.1, 0);
    p.vel.x = 2; p.speed = 2;
    resolve(p, [b], none);
    expect(p.pos.x).toBeCloseTo(b.minX - r, 6);
    expect(p.vel.x).toBeCloseTo(0, 9);
    expect(p.speed).toBeCloseTo(0, 9);
  });

  it('(b) diagonal walk into a wall slides along it, keeping the parallel component', () => {
    const b = box(0, 0, -5, 4, 3, 5);
    const p = newPlayer(1, -0.1, 0);
    p.vel.x = 2; p.vel.z = 1.5; p.speed = 2.5;
    resolve(p, [b], none);
    expect(p.pos.x).toBeCloseTo(b.minX - r, 6);
    expect(p.vel.x).toBeCloseTo(0, 9);
    expect(p.vel.z).toBeCloseTo(1.5, 9);
    expect(p.speed).toBeCloseTo(1.5, 9);
  });

  it('(c) a player inside a box is pushed out through the nearest face', () => {
    const b = box(0, 0, 0, 4, 3, 4);
    const p = newPlayer(1, 1, 2); // nearest face is minX (distance 1)
    resolve(p, [b], none);
    expect(p.pos.x).toBeCloseTo(b.minX - r, 6);
    expect(p.pos.z).toBeCloseTo(2, 6);
  });

  it('(d) a circle near a box corner is pushed out radially', () => {
    const b = box(0, 0, 0, 4, 3, 4);
    const p = newPlayer(1, -0.2, -0.2);
    resolve(p, [b], none);
    const dist = Math.hypot(p.pos.x - 0, p.pos.z - 0);
    expect(dist).toBeGreaterThanOrEqual(r - 1e-6);
    expect(p.pos.x).toBeLessThan(0);
    expect(p.pos.z).toBeLessThan(0);
    expect(p.pos.x).toBeCloseTo(p.pos.z, 9); // radial push keeps the 45 degree direction
  });

  it('(e) a box entirely above the head is ignored', () => {
    const b = box(0, MOVE.heightM, -2, 4, MOVE.heightM + 2, 2);
    const p = newPlayer(1, -0.2, 0);
    resolve(p, [b], none);
    expect(p.pos.x).toBe(-0.2);
    expect(p.pos.z).toBe(0);
  });

  it('(f) vaulting clears a 0.5 m box but not a 2 m wall', () => {
    const low = box(0, 0, -5, 4, 0.5, 5);
    const high = box(0, 0, -5, 4, 2, 5);
    const a = newPlayer(1, -0.1, 0);
    a.vaultT = 0.3;
    resolve(a, [low], none);
    expect(a.pos.x).toBe(-0.1);

    const b = newPlayer(2, -0.1, 0);
    b.vaultT = 0.3;
    resolve(b, [high], none);
    expect(b.pos.x).toBeCloseTo(high.minX - r, 6);
  });

  it('leaves the player alone when nothing is blocked', () => {
    const p = newPlayer(1, 10, 10);
    p.vel.x = 1; p.speed = 1;
    resolve(p, [], none);
    expect(p.pos.x).toBe(10);
    expect(p.pos.z).toBe(10);
    expect(p.vel.x).toBe(1);
    expect(p.speed).toBe(1);
  });
});

describe('createTileBlocked', () => {
  it('(g) blocks water and out-of-range tiles, allows grass and bridges', () => {
    const tile = new Uint8Array(REGION_SIZE * REGION_SIZE).fill(T.GRASS);
    tile[5 * REGION_SIZE + 7] = T.WATER;
    tile[10 * REGION_SIZE + 10] = T.BRIDGE;
    const views = { tile } as unknown as KernelViews;
    const blocked = createTileBlocked(views);
    expect(blocked(7, 5)).toBe(true);
    expect(blocked(-1, 0)).toBe(true);
    expect(blocked(0, -1)).toBe(true);
    expect(blocked(REGION_SIZE, 0)).toBe(true);
    expect(blocked(0, REGION_SIZE)).toBe(true);
    expect(blocked(3, 3)).toBe(false);
    expect(blocked(10, 10)).toBe(false);
  });

  it('blocks walls, fences and trees', () => {
    const tile = new Uint8Array(REGION_SIZE * REGION_SIZE).fill(T.GRASS);
    tile[1 * REGION_SIZE + 1] = T.WALL;
    tile[2 * REGION_SIZE + 2] = T.FENCE;
    tile[3 * REGION_SIZE + 3] = T.TREE;
    const blocked = createTileBlocked({ tile } as unknown as KernelViews);
    expect(blocked(1, 1)).toBe(true);
    expect(blocked(2, 2)).toBe(true);
    expect(blocked(3, 3)).toBe(true);
  });
});

describe('resolve: tiles', () => {
  it('(h) a blocked tile pushes the player out of the tile', () => {
    const blocked = (tx: number, ty: number) => tx === 5 && ty === 5; // covers x 10..12, z 10..12
    const p = newPlayer(1, 9.9, 11);
    p.vel.x = 1.2; p.speed = 1.2;
    resolve(p, [], blocked);
    expect(p.pos.x).toBeCloseTo(10 - r, 6);
    expect(p.pos.x).toBeLessThanOrEqual(10 - r + 1e-6);
    expect(p.vel.x).toBeCloseTo(0, 9);
    expect(Number.isNaN(p.pos.x) || Number.isNaN(p.pos.z)).toBe(false);
  });
});
