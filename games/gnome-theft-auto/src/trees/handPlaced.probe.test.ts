// Probe (W4-21): prints the hand-placed tree height spread per area. Set HANDTREE_BEFORE=1 to measure with the variation switched off
// (every factor 1), which is the state before W4-21. Always passes.
import { describe, it } from 'vitest';
import { installFakeDom } from '../testing/fakeDom';
import { HAND_TREE_HEIGHTS } from './heights';

installFakeDom();
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const before = !!env.HANDTREE_BEFORE;
if (before) for (const r of Object.values(HAND_TREE_HEIGHTS)) { r.lo = 1; r.hi = 1; r.cap = 25; }
const { collectHandTrees, pct } = await import('./handPlaced.collect');

describe('hand-placed tree probe', () => {
  it('prints the spread per area', () => {
    const all = collectHandTrees();
    for (const area of ['campus', 'pardonlin', 'west-country']) {
      const hs = all.filter((t) => t.area === area).map((t) => t.height);
      const ts = all.filter((t) => t.area === area);
      let best = ts[0]!, bestN = -1;
      for (const t of ts) { const n = ts.filter((u) => Math.hypot(u.x - t.x, u.z - t.z) < 20).length; if (n > bestN) { best = t; bestN = n; } }
      console.log(`HANDTREE spot ${area} ${best.x.toFixed(0)},${best.z.toFixed(0)} n=${bestN}`);
      const p10 = pct(hs, 0.1), p90 = pct(hs, 0.9);
      console.log(`HANDTREE ${before ? 'before' : 'after'} ${area} n=${hs.length} p10 ${p10.toFixed(2)} p90 ${p90.toFixed(2)} x${(p90 / p10).toFixed(2)} max ${Math.max(...hs).toFixed(1)}`);
    }
  });
});
