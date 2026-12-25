// Tree height variation per region (W4-18): the spread, the caps and the determinism of the scatter's tree heights.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { installFakeDom } from '../testing/fakeDom';
import { TREE_HARD_CAP, TREE_HEIGHTS } from './heights';

installFakeDom();
const { buildBiomes } = await import('../worldBuild/biomes');
const a = buildBiomes(new THREE.Scene());
const b = buildBiomes(new THREE.Scene());

const pct = (xs: number[], q: number): number => {
  const s = [...xs].sort((m, n) => m - n);
  return s[Math.min(s.length - 1, Math.floor(q * s.length))]!;
};
const byRegion = new Map<string, typeof a.trees>();
for (const t of a.trees) byRegion.set(t.region, [...(byRegion.get(t.region) ?? []), t]);

if ((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.TREE_PROBE) {
  for (const [r, ts] of byRegion) {
    // The tree with the most neighbours within 25 m: a good spot for a screenshot.
    let best = ts[0]!, bestN = -1;
    for (const t of ts) { const n = ts.filter((u) => Math.hypot(u.x - t.x, u.z - t.z) < 25).length; if (n > bestN) { best = t; bestN = n; } }
    console.log(`TREEPROBE spot ${r} ${best.x.toFixed(0)},${best.z.toFixed(0)} n=${bestN}`);
    const f = (xs: number[]): string => `p10 ${pct(xs, 0.1).toFixed(2)} p90 ${pct(xs, 0.9).toFixed(2)} x${(pct(xs, 0.9) / pct(xs, 0.1)).toFixed(2)}`;
    console.log(`TREEPROBE ${r} n=${ts.length} before: ${f(ts.map((t) => t.drawnHeight))} | after: ${f(ts.map((t) => t.height))} max ${Math.max(...ts.map((t) => t.height)).toFixed(1)}`);
  }
}

describe('tree heights per region', () => {
  it('places trees in several regions', () => {
    expect(byRegion.size).toBeGreaterThanOrEqual(8);
  });

  it('the 90th percentile height is at least 2.5x the 10th within each region', () => {
    for (const [region, ts] of byRegion) {
      const hs = ts.map((t) => t.height);
      expect(pct(hs, 0.9) / pct(hs, 0.1), region).toBeGreaterThanOrEqual(2.5);
    }
  });

  it('no tree is above its region cap or the world cap', () => {
    for (const t of a.trees) {
      expect(t.height, `${t.region} ${t.id}`).toBeLessThanOrEqual(Math.min(TREE_HEIGHTS[t.region].cap, TREE_HARD_CAP) + 1e-6);
    }
  });

  it('is deterministic: the same tree is the same height in two builds', () => {
    expect(b.trees.length).toBe(a.trees.length);
    a.trees.forEach((t, i) => {
      expect(b.trees[i]!.x).toBe(t.x);
      expect(b.trees[i]!.height).toBe(t.height);
    });
  });
});
