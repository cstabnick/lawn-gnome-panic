// The big map's 3D-building view (L26 bonus): off by default, and the footprints of a district extrude to their heights.
import { describe, expect, it } from 'vitest';
import { extrudeBuildings, extrusionFaces, getMapBuildings, raisePx, RAISE_MAX_PX } from './mapBuildings';
import { getOption } from '../engine/optionsRegistry';
import type { Box } from '../types';

const downtown: Box = { minX: 10, maxX: 20, minZ: 10, maxZ: 25, h: 30 };
const far: Box = { minX: 500, maxX: 510, minZ: 500, maxZ: 510, h: 12 };
const wall: Box = { minX: 0, maxX: 8, minZ: -30, maxZ: -29, h: 1 };

describe('map buildings', () => {
  it('is off by default', () => {
    expect(getMapBuildings()).toBe('flat');
  });

  it('builds the footprints of one district at their heights, back to front', () => {
    const near: Box = { minX: -10, maxX: -2, minZ: -20, maxZ: -5, h: 18 };
    const list = extrudeBuildings([downtown, far, wall, near], 'downtown');
    expect(list.map((e) => e.h)).toEqual([18, 30]);
    expect(list[0].box.maxZ).toBeLessThan(list[1].box.maxZ);
  });

  it('extrudes: the roof sits above the footprint by the lift, with two side faces', () => {
    const sx = (x: number) => 100 - x;
    const sy = (z: number) => 50 + z;
    const lift = raisePx(30, 1);
    const faces = extrusionFaces(downtown, sx, sy, lift);
    expect(faces.map((f) => f.shade)).toEqual(['dark', 'light', 'roof']);
    const roofY = faces[2].pts.map((p) => p[1]);
    expect(Math.max(...roofY)).toBeCloseTo(sy(downtown.maxZ) - lift);
    expect(lift).toBeGreaterThan(0);
    expect(raisePx(500, 3)).toBe(RAISE_MAX_PX);
  });

  it('has an Options row, default flat', () => {
    const row = getOption('map-buildings');
    expect(row).toBeTruthy();
    expect((row as { get(): string }).get()).toBe('flat');
  });
});
