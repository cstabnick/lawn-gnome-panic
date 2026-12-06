import { describe, expect, it } from 'vitest';
import { MEGA_BLOCK } from '../city/megaBlock';
import { columnPosters, skywayBents } from './colliders';
import { SKYWAY } from './skyways';

describe('R3-G1: skyway columns keep off the Double Pot plates', () => {
  it('no column footprint stands in front of a "DOUBLE POT · 2 FOR 1" plate', () => {
    const { west, east } = MEGA_BLOCK;
    const plateXs = [west, east].map((r) => (r.minX + r.maxX) / 2);
    const h = SKYWAY.columnSize / 2;
    const hits = skywayBents().flatMap((b) => b.columns).filter((c) =>
      plateXs.some((px) => c.x + h > px - 1.8 && c.x - h < px + 1.8) && c.z - h < west.maxZ + 10 && c.z + h > west.maxZ);
    expect(hits).toEqual([]);
  });
  it('the skyway still has bents beside the Double Pot (the deck is not left unsupported)', () => {
    const near = skywayBents().filter((b) => b.skyway === 'turfton-skyway' && b.x > 60 && b.x < 180);
    expect(near.length).toBeGreaterThanOrEqual(2);
  });
});

describe('FX01 carry: column bills', () => {
  it('city-street bents carry bills on the inner column face', () => {
    const posters = columnPosters();
    expect(posters.length).toBeGreaterThan(2);
    const h = SKYWAY.columnSize / 2;
    const columns = skywayBents().flatMap((b) => b.columns);
    for (const p of posters) {
      // The bill sits on the face of a column, never inside the shaft.
      const near = columns.find((c) => Math.abs(Math.hypot(p.x - c.x, p.z - c.z) - h) < 1e-6);
      expect(near).toBeTruthy();
      // Its front points away from its column, across the street.
      const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
      expect(fx * (p.x - near!.x) + fz * (p.z - near!.z)).toBeGreaterThan(0);
    }
  });
});
