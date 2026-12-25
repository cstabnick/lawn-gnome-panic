// The west country plan is deterministic and keeps off roads, sites, the hamlet, the golf yard and the hunter camps.
import { describe, expect, it } from 'vitest';
import { HAMLET, GOLF, planWestCountry, planWestMargins } from './westCountry';
import { CAMPS } from './camps';
import { reservedRects } from '../worldBuild/sites';
import { roadDist } from '../living/place';

describe('west country plan', () => {
  const plan = planWestCountry();

  it('is deterministic and not empty', () => {
    expect(plan.length).toBeGreaterThan(300);
    expect(plan.length).toBeLessThan(4000);
    expect(JSON.stringify(planWestCountry())).toBe(JSON.stringify(plan));
    expect(planWestMargins().length).toBeGreaterThan(500);
    const ids = new Set(plan.map((p) => p.id));
    for (const id of ['hedgerow', 'dry-stone-wall', 'stone-stile', 'field-gate', 'broadleaf-tree', 'giant-oak', 'park-bench', 'reed-clump', 'lily-pad']) {
      expect(ids.has(id), id).toBe(true);
    }
  });

  it('keeps 4 m off roads and out of sites, the hamlet, the golf yard and camps', () => {
    const rects = reservedRects();
    for (const p of plan) {
      expect(roadDist(p.x, p.z), `${p.id} road`).toBeGreaterThanOrEqual(4);
      for (const r of rects) {
        const inside = p.x >= r.minX && p.x <= r.maxX && p.z >= r.minZ && p.z <= r.maxZ;
        expect(inside, `${p.id} in ${r.id}`).toBe(false);
      }
      expect(Math.hypot(p.x - HAMLET.x, p.z - HAMLET.z), `${p.id} hamlet`).toBeGreaterThan(HAMLET.r);
      expect(p.x >= GOLF.x0 && p.x <= GOLF.x1 && p.z >= GOLF.z0 && p.z <= GOLF.z1, `${p.id} golf`).toBe(false);
      for (const c of CAMPS) expect(Math.hypot(p.x - c.x, p.z - c.z), `${p.id} ${c.id}`).toBeGreaterThanOrEqual(18);
    }
  });

  it('puts one hay ring (six bales on a circle, no colliders) in the open fields', () => {
    const bales = plan.filter((p) => p.id === 'hay-bale');
    expect(bales.length).toBe(6);
    const cx = bales.reduce((s, p) => s + p.x, 0) / 6, cz = bales.reduce((s, p) => s + p.z, 0) / 6;
    for (const b of bales) expect(Math.hypot(b.x - cx, b.z - cz), 'bale on the ring').toBeCloseTo(2.6, 1);
    expect(plan.some((p) => p.id === 'hay-bale' && p.solid)).toBe(false);
  });

  it('turns the walls a little off the run tangent (no two sections parallel)', () => {
    const yaws = new Set(plan.filter((p) => p.id === 'dry-stone-wall').map((p) => (p.yaw ?? 0).toFixed(3)));
    expect(yaws.size).toBeGreaterThan(20);
  });
});
