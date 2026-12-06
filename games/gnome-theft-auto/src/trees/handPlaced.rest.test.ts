// Hand-placed tree heights, the rest (W4-21b): hunter camps, the croft orchard, the manor's garden planes and the desert's palms
// vary by position hash, like the scatter (W4-18) and the first three areas (W4-21).
import { describe, expect, it, vi } from 'vitest';
import { installFakeDom } from '../testing/fakeDom';
import { HAND_TREE_HEIGHTS, TREE_HARD_CAP, type HandTreeArea } from './heights';

vi.mock('../engine/audio', () => ({ play: () => undefined }));
installFakeDom();
const { collectRestTrees } = await import('./handPlaced.rest.collect');
const { pct } = await import('./handPlaced.collect');
const a = await collectRestTrees();

// The same level with the variation switched off (every factor 1): the authored placements.
vi.resetModules();
const heights = await import('./heights');
const AREAS: HandTreeArea[] = ['camp', 'croft', 'manor', 'desert'];
for (const k of AREAS) { const r = heights.HAND_TREE_HEIGHTS[k]; r.lo = 1; r.hi = 1; r.cap = 25; }
const authored = await (await import('./handPlaced.rest.collect')).collectRestTrees();

describe('rest of the hand-placed tree heights', () => {
  it('has trees in every area', () => {
    for (const area of AREAS) expect(a.filter((t) => t.area === area).length, area).toBeGreaterThanOrEqual(4);
  });

  it('the 90th percentile height is at least 2.5x the 10th in each area', () => {
    for (const area of AREAS) {
      const hs = a.filter((t) => t.area === area).map((t) => t.height);
      expect(pct(hs, 0.9) / pct(hs, 0.1), area).toBeGreaterThanOrEqual(2.5);
    }
  });

  it('no tree is above its area cap or 25 m', () => {
    for (const t of a) expect(t.height, `${t.area} ${t.id} ${t.x},${t.z}`).toBeLessThanOrEqual(Math.min(HAND_TREE_HEIGHTS[t.area].cap, TREE_HARD_CAP) + 1e-6);
  });

  it('a tree is the same scale on two builds', { timeout: 180_000 }, async () => {
    const again = await collectAgain();
    expect(again.map((t) => t.scale)).toEqual(a.map((t) => t.scale));
  });

  it('the placements are unchanged: same trees, same positions, same prefabs', () => {
    expect(a.length).toBe(authored.length);
    a.forEach((t, i) => {
      const o = authored[i]!;
      expect([t.area, t.id, t.x, t.z]).toEqual([o.area, o.id, o.x, o.z]);
    });
  });
});

async function collectAgain(): Promise<typeof a> {
  // A fresh module graph with the original ranges put back (the graph above had the variation switched off).
  vi.resetModules();
  const h = await import('./heights');
  for (const k of AREAS) { const r = h.HAND_TREE_HEIGHTS[k]; const orig = HAND_TREE_HEIGHTS[k]; r.lo = orig.lo; r.hi = orig.hi; r.cap = orig.cap; }
  return (await import('./handPlaced.rest.collect')).collectRestTrees();
}
