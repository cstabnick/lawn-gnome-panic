import { describe, expect, it } from 'vitest';
import { DEFAULT_CFG, instantiate, setCfg, setLootTable } from '../sim/kernelTestUtil';
import { createStreamKernel, type StreamExports } from '../sim/kernelStream';
import { createPlayerPolitics } from '../game/politicsPlayer';
import { foundFactionWith } from '../game/society';
import { CLOCK, POLITICS } from '../config';
import type { PoliticsEvent } from './politics';

// Long headless run of faction politics on a real kernel (no player input). Prints one summary line.
const GRID = 512;
const SEED = 4242;
const CHUNK = POLITICS.approvalEveryTicks;
const ST_TICK = 0;
const ST_ACTIVE_AGENTS = 22;
const MAX_FACTIONS = 32;

describe('politics over a long headless run', () => {
  it('runs on a real kernel and keeps approval in 0..100', async () => {
    const env = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
    const days = Number(env.POLITICS_SIM_DAYS ?? 3) || 3;
    const ex = await instantiate();
    setCfg(ex, DEFAULT_CFG);
    setLootTable(ex);
    ex.generateWorld(SEED, GRID, 0);
    const k = createStreamKernel(ex as unknown as StreamExports);
    const stats = new Int32Array(ex.memory.buffer, ex.getStatsPtr(), 64);
    // A coup splits the faction the way play does (E12.11: the old stub never founded the rival, so coups repeated in one faction).
    const politics = createPlayerPolitics({
      foundRival: (spec) => {
        const v = k.views;
        const n = stats[ST_ACTIVE_AGENTS];
        let idx = -1;
        for (let i = 0; i < n; i++) if (v.agUid[i] === spec.leaderUid) { idx = i; break; }
        if (idx < 0) return { ok: false, slot: -1 };
        const r = foundFactionWith(
          { views: v, kernel: k, originX: 0, originY: 0, tick: stats[ST_TICK], activeAgents: n },
          {
            leaderUid: spec.leaderUid, memberUids: [spec.leaderUid, ...spec.memberUids.filter((u) => u !== spec.leaderUid)],
            x: Math.floor(v.agX[idx]), y: Math.floor(v.agY[idx]), stores: { mats: 2, food: 6, water: 6 }, hostileTo: spec.hostileTo,
          },
        );
        return { ok: r.ok, slot: r.slot };
      },
    });

    const counts: Record<string, number> = {};
    const factions = new Set<number>();
    let minApproval = 100;
    let sum = 0;
    let samples = 0;
    const end = days * CLOCK.dayTicks;
    while (stats[ST_TICK] < end) {
      ex.stepTicks(CHUNK);
      const views = k.views;
      const events: PoliticsEvent[] = politics.step(views, stats[ST_TICK]);
      for (const ev of events) {
        counts[ev.kind] = (counts[ev.kind] ?? 0) + 1;
        factions.add(ev.faction);
      }
      for (let f = 0; f < MAX_FACTIONS; f++) {
        if (views.facActive[f] === 0) continue;
        const a = views.facApproval[f];
        expect(a).toBeGreaterThanOrEqual(0);
        expect(a).toBeLessThanOrEqual(100);
        minApproval = Math.min(minApproval, a);
        sum += a;
        samples++;
      }
    }
    const active = Array.from(k.views.facActive).filter((v) => v !== 0).length;
    const meanApproval = samples ? (sum / samples).toFixed(1) : 'n/a';
    console.info(
      `politics-sim days=${days} factions=${active} succession=${counts.succession ?? 0} ` +
      `reckoning-called=${counts['reckoning-called'] ?? 0} reckoning-won=${counts['reckoning-won'] ?? 0} ` +
      `coup=${counts.coup ?? 0} breakaway=${counts.breakaway ?? 0} ` +
      `minApproval=${samples ? minApproval : 'n/a'} meanApproval=${meanApproval}`,
    );
    expect(stats[ST_TICK]).toBeGreaterThanOrEqual(end);
  }, 600_000);
});
