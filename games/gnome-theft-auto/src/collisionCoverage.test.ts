// CX1 collision coverage (user item L126: "I don't want to walk through objects"). Builds the whole world as the game
// does, lists every solid-looking placed thing (testing/collisionAudit.ts) and checks that a collider in world.boxes
// covers what a walking gnome's body would touch. Fails on anything uncovered that is not allowed through: prefabs in
// solidProps.ts WALK_THROUGH, everything else in testing/collisionAllow.ts (each entry says why).
//
// Full report (every uncovered thing by region and owner):
//   COLLISION_REPORT=/some/path.txt npx vitest run src/collisionCoverage.test.ts      (from games/gnome-theft-auto)
// Only some regions in the report: COLLISION_REGIONS=pardonlin,south-shore (region ids from levels.ts).
import './questSim/globals';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@lawn/prefabs', async (orig) => (await import('./testing/auditWorld')).wrapPrefabs(await orig()));
vi.mock('./engine/cull', async (orig) => (await import('./testing/auditWorld')).wrapCull(await orig()));

const NODE_FS = 'node:fs';
type Fs = { writeFileSync(p: string, text: string): void };
const ENV = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};

describe('collision coverage', () => {
  it('every solid-looking thing has a collider over its footprint', async () => {
    const { buildAuditWorld } = await import('./testing/auditWorld');
    const { collectSolids, coverageOf, BoxIndex, describe: line } = await import('./testing/collisionAudit');
    const { allowedThrough, COVERED_AT } = await import('./testing/collisionAllow');
    const { scene, world, batches } = await buildAuditWorld();
    const { solids, skipped } = collectSolids(scene, batches);
    const idx = new BoxIndex(world.boxes);
    const only = ENV.COLLISION_REGIONS ? new Set(ENV.COLLISION_REGIONS.split(',')) : null;

    type Bad = { s: (typeof solids)[number]; cov: number };
    const bad: Bad[] = [];
    const allowed = new Map<string, number>();
    for (const s of solids) {
      const cov = coverageOf(s, idx);
      if (cov >= COVERED_AT) continue;
      const why = allowedThrough(s, cov);
      if (why) { allowed.set(why, (allowed.get(why) ?? 0) + 1); continue; }
      bad.push({ s, cov });
    }

    // Report: region > owner, each thing on its own line.
    const groups = new Map<string, Map<string, Bad[]>>();
    for (const b of bad) {
      if (only && !only.has(b.s.region)) continue;
      const r = groups.get(b.s.region) ?? new Map<string, Bad[]>();
      groups.set(b.s.region, r);
      r.set(b.s.owner, [...(r.get(b.s.owner) ?? []), b]);
    }
    const lines: string[] = [];
    lines.push(`colliders ${world.boxes.length}, solids ${solids.length}, uncovered ${bad.length}, allowed through ${[...allowed.values()].reduce((a, b) => a + b, 0)}`);
    for (const [why, n] of allowed) lines.push(`  allowed ${n}: ${why}`);
    const skipCounts = new Map<string, number>();
    for (const k of skipped) skipCounts.set(k.reason, (skipCounts.get(k.reason) ?? 0) + 1);
    lines.push(`skipped: ${[...skipCounts].map(([k, n]) => `${k} ${n}`).join(', ')}`);
    const summary: string[] = [];
    for (const [region, owners] of [...groups].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const n = [...owners.values()].reduce((a, l) => a + l.length, 0);
      lines.push('', `## ${region} (${n})`);
      summary.push(`${region} ${n}`);
      for (const [owner, list] of [...owners].sort((a, b) => b[1].length - a[1].length)) {
        const ids = new Map<string, number>();
        for (const b of list) ids.set(b.s.id || '(unnamed)', (ids.get(b.s.id || '(unnamed)') ?? 0) + 1);
        lines.push(`### ${owner} (${list.length}): ${[...ids].map(([k, c]) => `${k} x${c}`).join(', ')}`);
        for (const b of list) lines.push(`  - ${line(b.s, b.cov)}`);
      }
    }
    if (ENV.COLLISION_REPORT) {
      const fs = (await import(/* @vite-ignore */ NODE_FS)) as Fs;
      fs.writeFileSync(ENV.COLLISION_REPORT, lines.join('\n') + '\n');
    }
    expect(bad.length, `uncovered by region: ${summary.join(', ')}\n${lines.slice(0, 150).join('\n')}`).toBe(0);
  }, 600_000);
});
