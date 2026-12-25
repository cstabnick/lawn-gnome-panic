import { describe, expect, it } from 'vitest';
import paintJson from '../data/far-beds-1.paint.json';
import { MAP } from '../config';
import { GROUND } from '../types';
import { PLACES } from './locations';
import type { PaintDoc } from './index';
import { createGround } from './ground';

const paint = paintJson as unknown as PaintDoc;
const g = createGround(paint);

describe('ground paint', () => {
  it('paints the named spots', () => {
    expect(g.groundAt(-70, 20)).toBe(GROUND.longgrass);
    expect(g.groundAt(83, -48)).toBe(GROUND.rock);
    expect(g.groundAt(70, -25)).toBe(GROUND.gravel);
    expect(g.groundAt(0, 0)).toBe(GROUND.gravel);
    expect(g.groundAt(45, 10)).toBe(GROUND.soil);
    expect(g.groundAt(83, -36.5)).toBe(GROUND.moss);
    expect(g.groundAt(-110, 70)).toBe(GROUND.grass);
    expect(g.groundAt(-18, 0)).toBe(GROUND.mud);
  });
  it('clamps outside the map', () => {
    expect(g.groundAt(-999, -999)).toBeGreaterThanOrEqual(0);
    expect(g.groundAt(999, 999)).toBeGreaterThanOrEqual(0);
  });
  it('cover', () => {
    expect(g.coverAt(-142, 0)).toBe(0.6);
    expect(g.coverAt(-72, -70)).toBe(0.5);
    expect(g.coverAt(0, 0)).toBe(0);
  });
  it('pits', () => {
    for (const [x, z] of paint.pits) {
      expect(g.pitAt(x, z)).toBe(true);
      expect(g.pitAt(x + 1, z)).toBe(false);
    }
  });
  it('props are valid and inside the map', () => {
    expect(paint.puddles.length).toBe(5);
    for (const p of paint.props) {
      expect(typeof p.prefab).toBe('string');
      expect(p.prefab.length).toBeGreaterThan(0);
      expect(p.x).toBeGreaterThanOrEqual(MAP.minX); expect(p.x).toBeLessThanOrEqual(MAP.maxX);
      expect(p.z).toBeGreaterThanOrEqual(MAP.minZ); expect(p.z).toBeLessThanOrEqual(MAP.maxZ);
    }
  });
  it('keeps job places clear within 1.5 m', () => {
    const atPlace = new Set(['notice-board', 'crate', 'log-bench', 'lawn-sprinkler', 'long-post-box', 'watering-can']);
    for (const p of paint.props) {
      if (atPlace.has(p.prefab) && Math.hypot(p.x + 75, p.z + 70) < 0.1) continue;
      for (const [id, [x, z]] of Object.entries(PLACES)) {
        if (atPlace.has(p.prefab) && Math.hypot(p.x - x, p.z - z) < 0.1) continue;
        expect(Math.hypot(p.x - x, p.z - z), `${p.prefab} near ${id}`).toBeGreaterThan(1.5);
      }
    }
  });
});
