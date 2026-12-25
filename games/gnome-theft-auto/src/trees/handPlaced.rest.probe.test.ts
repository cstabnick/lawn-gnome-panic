// Probe (W4-21b): prints the spread per area of the rest of the hand-placed trees. HANDTREE_BEFORE=1 switches the variation off
// (every factor 1: the state before W4-21b). Always passes.
import { describe, it, vi } from 'vitest';
import { installFakeDom } from '../testing/fakeDom';
import { HAND_TREE_HEIGHTS } from './heights';

vi.mock('../engine/audio', () => ({ play: () => undefined }));
installFakeDom();
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const before = !!env.HANDTREE_BEFORE;
if (before) for (const k of ['camp', 'croft', 'manor', 'desert'] as const) { const r = HAND_TREE_HEIGHTS[k]; r.lo = 1; r.hi = 1; r.cap = 25; }
const { collectRestTrees } = await import('./handPlaced.rest.collect');
const { pct } = await import('./handPlaced.collect');

describe('rest-of-hand-placed tree probe', () => {
  it('prints the spread per area', { timeout: 180_000 }, async () => {
    const all = await collectRestTrees();
    for (const area of ['camp', 'croft', 'manor', 'desert']) {
      const ts = all.filter((t) => t.area === area);
      const hs = ts.map((t) => t.height);
      const p10 = pct(hs, 0.1), p90 = pct(hs, 0.9);
      console.log(`HANDTREE ${before ? 'before' : 'after'} ${area} n=${hs.length} p10 ${p10.toFixed(2)} p90 ${p90.toFixed(2)} x${(p90 / p10).toFixed(2)} max ${Math.max(...hs).toFixed(1)}`);
    }
  });
});
