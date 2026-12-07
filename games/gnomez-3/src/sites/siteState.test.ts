import { describe, expect, it } from 'vitest';
import { instantiate, loadGrassWindow } from '../sim/kernelTestUtil';
import { createStreamKernel, type StreamExports } from '../sim/kernelStream';
import { createSim, DEFAULT_PARAMS, type SimParams } from '../sim/bridge';
import { WindowStreamer } from '../sim/streamer';
import { createChunkSource } from '../world/stream/chunkSource';
import { createChunkStore } from '../world/stream/store';
import type { PopulationDensity } from '../world/stream/types';
import type { PlacedSite } from '../game/types';
import { claimSite, ensureSiteBase, installSiteDefs, siteOwners } from './siteState';

const DAY = 1440;
const ST_TICK = 0;

describe('site bases in the kernel', () => {
  it('a claimed glasshouse changes owner and pays its daily food', async () => {
    const ex = await instantiate();
    loadGrassWindow(ex, 7, { agents: 0, size: 2048 });
    const k = createStreamKernel(ex as unknown as StreamExports);
    installSiteDefs(k);
    const site: PlacedSite = { id: 'glasshouse', tileX: 700, tileY: 800, rot: 0, seed: 1, faction: -1 };
    expect(ensureSiteBase(k, site, 0, 0)).toBe(true);
    expect(ensureSiteBase(k, site, 0, 0)).toBe(false); // no duplicate
    ex.stepTicks(8);
    expect(siteOwners(k.views)).toEqual({ glasshouse: -1 });

    const stats = new Int32Array(ex.memory.buffer, ex.getStatsPtr(), 64);
    const t = stats[ST_TICK];
    const boundary = t - (t % DAY) + DAY;
    expect(claimSite(k, 'glasshouse', 2, 0, 0, 700, 800)).toBe(true);
    ex.stepTicks(boundary - 1 - t);
    claimSite(k, 'glasshouse', 2, 0, 0, 700, 800);
    const before = k.views.facFood[2];
    ex.stepTicks(1);
    expect(stats[ST_TICK]).toBe(boundary);
    expect(siteOwners(k.views)).toEqual({ glasshouse: 2 });
    expect(k.views.facFood[2] - before).toBeGreaterThan(40 * 0.6);
    expect(claimSite(k, 'glasshouse', 2, 2048, 0, 700, 800)).toBe(false);
  });

  it('streamer admits the site base once and keeps one after a shift away and back', async () => {
    const REGIONS = 4;
    const density: PopulationDensity = { humans: 20, zombies: 20, animals: 10 };
    const params: SimParams = {
      ...DEFAULT_PARAMS, worldMode: 'open', worldRegions: REGIONS, gridSize: 2048, regionX: 0, regionY: 0,
      initialHumans: 20, initialZombies: 20, initialAnimals: 10, waterFlowRate: 0, disasterRate: 0,
    };
    const sim = await createSim(2024, params);
    const world = sim.openWorld!.world;
    world.sites = [{ id: 'glasshouse', tileX: 500, tileY: 600, rot: 0, seed: 1, faction: -1 }];
    const source = createChunkSource(world.spec, { sync: true, world });
    const store = createChunkStore(world, density);
    const streamer = new WindowStreamer({ sim, world, source, store, density });
    const k = sim.stream;

    const count = (): number => {
      let n = 0;
      for (let b = 0; b < 512; b++) if (k.views.baseKind[b] === 4 && k.views.baseSite[b] === 1) n++;
      return n;
    };
    const settle = async (camX: number): Promise<void> => {
      for (let i = 0; i < 50; i++) {
        if ((streamer.update(camX, 1024)) !== 'waiting') return;
        await new Promise((r) => setTimeout(r, 0));
      }
      throw new Error('did not settle');
    };

    expect(siteOwners(k.views)).toEqual({ glasshouse: -1 });
    expect(count()).toBe(1);

    await settle(1700);
    expect(streamer.window.originX).toBe(1024);
    expect(siteOwners(k.views).glasshouse).toBeUndefined();
    expect(count()).toBe(0);

    await settle(1024 + 400);
    expect(streamer.window.originX).toBe(0);
    expect(siteOwners(k.views)).toEqual({ glasshouse: -1 });
    expect(count()).toBe(1);
  }, 300_000);
});
