// W4-1 probe: prints everything the load-time builds place within 1 m of (0, 0). Run it to see the list:
//   npx vitest run src/audit/origin.probe.test.ts --silent=false
// The asserting test is origin.test.ts; both use collectOrigin (originCollect.ts).
import '../questSim/globals';
import { describe, expect, it, vi } from 'vitest';
import { collectOrigin, poolSkips } from './originCollect';

vi.mock('@lawn/prefabs', async (orig) => (await import('../testing/auditWorld')).wrapPrefabs(await orig()));
vi.mock('../engine/cull', async (orig) => (await import('../testing/auditWorld')).wrapCull(await orig()));

describe('origin probe', () => {
  it('lists', async () => {
    const hits = await collectOrigin();
    console.log(`ORIGIN_HITS ${hits.length} (in Turfton ${hits.filter((h) => h.inTurfton).length}; skipped hidden ${poolSkips.hidden}, zero-scale ${poolSkips.zeroScale})\n`
      + hits.map((h) => `${h.source} | ${h.id} | ${h.x.toFixed(2)},${h.z.toFixed(2)} | turfton=${h.inTurfton}`).join('\n'));
    expect(Array.isArray(hits)).toBe(true);
  }, 180000);
});
