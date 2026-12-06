import { describe, expect, it } from 'vitest';
import { PURSUIT_ROUTE, pursuitAim } from './pursuitRoute';
import type { RoadNode } from '../types';

// A square block of roads, 100 m a side: 0 (0,0) - 1 (100,0) - 2 (100,100) - 3 (0,100) - back to 0.
function block(): RoadNode[] {
  return [
    { id: 0, x: 0, z: 0, links: [1, 3] },
    { id: 1, x: 100, z: 0, links: [0, 2] },
    { id: 2, x: 100, z: 100, links: [1, 3] },
    { id: 3, x: 0, z: 100, links: [2, 0] },
  ];
}

const onEdge = (x: number, z: number): boolean => {
  const e = 0.01;
  return (Math.abs(z) < e || Math.abs(z - 100) < e) && x > -e && x < 100 + e
    || (Math.abs(x) < e || Math.abs(x - 100) < e) && z > -e && z < 100 + e;
};

describe('pursuitAim', () => {
  it('far from the target, aims along a road edge, not the diagonal', () => {
    const r = pursuitAim(block(), null, 0.016, 1, 1, 0, 99, 99, 0, 0, 0);
    expect(r.onRoad).toBe(true);
    expect(r.plan).not.toBeNull();
    expect(onEdge(r.ax, r.az)).toBe(true);
    expect(r.ax === r.az).toBe(false);
  });

  it('within roadFrom it aims at the target', () => {
    const r = pursuitAim(block(), null, 0.016, 70, 5, 0, 70 + PURSUIT_ROUTE.roadFrom - 1, 5, 0, 0, 0);
    expect(r.onRoad).toBe(false);
    expect(r.plan).toBeNull();
    expect(r.ax).toBeCloseTo(70 + PURSUIT_ROUTE.roadFrom - 1);
    expect(r.az).toBeCloseTo(5);
  });

  it('with no node within nodeReach it aims at the target', () => {
    const r = pursuitAim(block(), null, 0.016, 500, 500, 0, 700, 700, 0, 0, 0);
    expect(r.onRoad).toBe(false);
    expect(r.ax).toBeCloseTo(700);
    expect(r.az).toBeCloseTo(700);
    const r2 = pursuitAim(block(), null, 0.016, 1, 1, 0, 300, 300, 0, 0, 0);
    expect(r2.onRoad).toBe(false);
  });

  it('leads a close moving target by at most half the distance', () => {
    const r = pursuitAim(block(), null, 0.016, 0, 0, 0, 20, 0, 0, 10, 0);
    expect(r.ax).toBeGreaterThan(20);
    expect(r.az).toBeCloseTo(0);
    expect(r.ax - 20).toBeLessThanOrEqual(10 + 1e-9);
    const fast = pursuitAim(block(), null, 0.016, 0, 0, 0, 20, 0, 0, 100, 0);
    expect(fast.ax - 20).toBeCloseTo(10);
  });

  it('reuses the plan until replanS passes', () => {
    const a = pursuitAim(block(), null, 0.016, 1, 1, 0, 99, 99, 0, 0, 0);
    const path = a.plan!.path;
    const b = pursuitAim(block(), a.plan, 0.016, 1, 1, 0, 99, 99, 0, 0, 0);
    expect(b.plan!.path).toBe(path);
    const c = pursuitAim(block(), b.plan, PURSUIT_ROUTE.replanS, 1, 1, 0, 99, 99, 0, 0, 0);
    expect(c.plan!.path).not.toBe(path);
    expect(c.plan!.t).toBe(0);
  });

  it('does not take a one-way link the wrong way', () => {
    const nodes = block();
    // 0 -> 3 may not be driven, so the route from the corner 0 to corner 2 goes via 1.
    nodes[0].noDrive = [3];
    const r = pursuitAim(nodes, null, 0.016, 1, 1, 0, 99, 99, 0, 0, 0);
    expect(r.plan!.path).toEqual([1, 2]);
    expect(r.az).toBeCloseTo(0);
    expect(r.ax).toBeGreaterThan(1);
  });
});
