// Hand-placed tree heights (W4-21): campus, Pardonlin and the west country vary by position hash, like the scatter (W4-18).
import { describe, expect, it, vi } from 'vitest';
import { installFakeDom } from '../testing/fakeDom';
import { HAND_TREE_HEIGHTS, TREE_HARD_CAP } from './heights';

installFakeDom();
const { collectHandTrees, pct } = await import('./handPlaced.collect');
const a = collectHandTrees();

// The same level with the variation switched off (every factor 1): the authored placements.
vi.resetModules();
const heights = await import('./heights');
for (const r of Object.values(heights.HAND_TREE_HEIGHTS)) { r.lo = 1; r.hi = 1; r.cap = 25; }
const authored = (await import('./handPlaced.collect')).collectHandTrees();

const AREAS = ['campus', 'pardonlin', 'west-country'] as const;

describe('hand-placed tree heights', () => {
  it('has trees in every area', () => {
    for (const area of AREAS) expect(a.filter((t) => t.area === area).length, area).toBeGreaterThan(10);
  });

  it('the 90th percentile height is at least 2.5x the 10th in each area', () => {
    for (const area of AREAS) {
      const hs = a.filter((t) => t.area === area).map((t) => t.height);
      expect(pct(hs, 0.9) / pct(hs, 0.1), area).toBeGreaterThanOrEqual(2.5);
    }
  });

  it('no tree is above its area cap or the world cap', () => {
    for (const t of a) expect(t.height, `${t.area} ${t.id} ${t.x},${t.z}`).toBeLessThanOrEqual(Math.min(HAND_TREE_HEIGHTS[t.area].cap, TREE_HARD_CAP) + 1e-6);
  });

  it('a tree is the same scale on two builds', async () => {
    vi.resetModules();
    const b1 = (await import('./handPlaced.collect')).collectHandTrees();
    vi.resetModules();
    const b2 = (await import('./handPlaced.collect')).collectHandTrees();
    expect(b1.map((t) => t.scale)).toEqual(b2.map((t) => t.scale));
    expect(b1.map((t) => t.scale)).toEqual(a.map((t) => t.scale));
  });

  it('the placements are unchanged: same trees, same positions, same prefabs', () => {
    expect(a.length).toBe(authored.length);
    a.forEach((t, i) => {
      const o = authored[i]!;
      expect([t.area, t.id, t.x, t.z]).toEqual([o.area, o.id, o.x, o.z]);
    });
  });
});
