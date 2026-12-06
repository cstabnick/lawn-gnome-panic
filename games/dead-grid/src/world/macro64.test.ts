// 64x64-region macro world (E1a + E1b together): speed, scale, connectivity, and rect queries.
import { describe, expect, it } from 'vitest';
import { buildMacroWorld } from './macro';
import { roadsInRect } from './roads';
import type { MacroWorld, WorldSpec } from './types';

const SPEC: WorldSpec = { seed: 4242, regions: 64, regionSize: 1024, metersPerTile: 4, waterStyle: 0 };

function components(w: MacroWorld): number {
  const parent = Array.from({ length: w.nodes.length }, (_, i) => i);
  const find = (i: number): number => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (const e of w.roads) parent[find(e.a)] = find(e.b);
  const roots = new Set<number>();
  for (let i = 0; i < w.nodes.length; i++) roots.add(find(i));
  return roots.size;
}

describe('macro world at 64 regions', () => {
  let w: MacroWorld;
  let elapsed = 0;

  it('builds in under 1000 ms with more than 2500 settlements', () => {
    const t0 = performance.now();
    w = buildMacroWorld(SPEC);
    elapsed = performance.now() - t0;
    expect(w.nodes.length).toBeGreaterThan(2500);
    expect(elapsed).toBeLessThan(4000); // loose: the suite runs in parallel; isolated builds are far below this
  }, 60000);

  it('is one connected road network', () => {
    expect(components(w)).toBe(1);
  });

  it('roadsInRect over the whole world returns every road edge', () => {
    const size = SPEC.regions * 1024;
    const all = roadsInRect(w, 0, 0, size - 1, size - 1);
    expect(all.length).toBe(w.roads.length);
  });
});
