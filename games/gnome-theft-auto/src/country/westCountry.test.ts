// The west country plan is deterministic and keeps off roads, sites, the hamlet, the golf yard and the hunter camps.
import { describe, expect, it } from 'vitest';
import { HAMLET, GOLF, planWestCountry, planWestMargins } from './westCountry';
import { CAMPS } from './camps';
import { reservedRects } from '../sites';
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
});
