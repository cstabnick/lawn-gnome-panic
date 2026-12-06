// W4-1: nothing is placed within 1 m of the world origin (0, 0) after load. A mesh left at its default position is the
// classic cause ("a bunch of things spawn at 0,0"). Objects inside a Turfton site's footprint are allowed (the town is
// legitimately around the origin); the count of those is printed so it stays visible.
import '../questSim/globals';
import { describe, expect, it, vi } from 'vitest';
import { collectOrigin } from './originCollect';

vi.mock('@lawn/prefabs', async (orig) => (await import('../testing/auditWorld')).wrapPrefabs(await orig()));
vi.mock('../engine/cull', async (orig) => (await import('../testing/auditWorld')).wrapCull(await orig()));

describe('origin audit', () => {
  it('nothing outside a Turfton site spawns within 1 m of (0, 0)', async () => {
    const hits = await collectOrigin();
    const allowed = hits.filter((h) => h.inTurfton);
    const bad = hits.filter((h) => !h.inTurfton);
    console.log(`origin audit: ${allowed.length} object(s) inside Turfton sites allowed, ${bad.length} stray`);
    expect(bad.map((h) => `${h.source} | ${h.id} | ${h.x.toFixed(2)},${h.z.toFixed(2)}`)).toEqual([]);
  }, 180000);
});
