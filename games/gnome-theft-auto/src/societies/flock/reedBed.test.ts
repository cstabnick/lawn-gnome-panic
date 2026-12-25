// Wader's Rest reed bed (G6#8): a dense, layered bed round the site edge, not one row of spaced tufts. The dry circle
// stays clear, and the plan stays about the cost of the old four-row wall (GR9).
import { describe, expect, it } from 'vitest';
import { planWadersRest } from './build';
import { WADERS_REST } from '../config';

describe("Wader's Rest reed bed", () => {
  const plan = planWadersRest();
  const reeds = plan.filter((p) => p.id === 'reed-clump' || p.id === 'bulrush-clump');
  const { circle, site } = WADERS_REST;

  it('is dense and about the old cost (about 1,100 clumps, not thousands)', () => {
    expect(reeds.length).toBeGreaterThan(800);
    expect(reeds.length).toBeLessThan(1400);
  });

  it('has varied heights, the back rank taller than the front', () => {
    const scales = reeds.map((p) => p.scale ?? 1);
    expect(Math.max(...scales) - Math.min(...scales)).toBeGreaterThan(0.6);
    const edgeDist = (p: { x: number; z: number }): number =>
      Math.min(p.x - site.minX, site.maxX - p.x, p.z - site.minZ, site.maxZ - p.z);
    const front = reeds.filter((p) => edgeDist(p) < 1.5).map((p) => p.scale ?? 1);
    const back = reeds.filter((p) => edgeDist(p) > 2.8 && edgeDist(p) < 4.4).map((p) => p.scale ?? 1);
    const avg = (a: number[]): number => a.reduce((s, v) => s + v, 0) / a.length;
    expect(back.length).toBeGreaterThan(50);
    expect(avg(back)).toBeGreaterThan(avg(front));
  });

  it('keeps the ritual circle dry (no reed within 10 m of its centre)', () => {
    for (const p of reeds) expect(Math.hypot(p.x - circle.x, p.z - circle.z), 'reed near circle').toBeGreaterThan(10);
  });
});
