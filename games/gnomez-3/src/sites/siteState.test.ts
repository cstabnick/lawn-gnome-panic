import { describe, expect, it } from 'vitest';
import { instantiate, loadGrassWindow } from '../sim/kernelTestUtil';
import { createStreamKernel, type StreamExports } from '../sim/kernelStream';
import { createSim, DEFAULT_PARAMS, type SimParams } from '../sim/bridge';
import { WindowStreamer } from '../sim/streamer';
import { createChunkSource } from '../world/stream/chunkSource';
import { createChunkStore } from '../world/stream/store';
import type { PopulationDensity } from '../world/stream/types';
import type { PlacedSite } from '../game/types';
import type { StreamKernel } from '../sim/kernelStream';
import { claimSite, ensureSiteBase, installSiteDefs, siteOwners } from './siteState';

const DAY = 1440;
const ST_TICK = 0;

/** A live faction record (256 B): level 1, pop 5, food/water/mats 50, founded, policies open. */
function liveFactionRec(): Uint8Array {
  const rec = new Uint8Array(256);
  const dv = new DataView(rec.buffer);
  dv.setUint8(0, 1);
  dv.setUint16(6, 5, true);
  dv.setFloat32(8, 50, true);
  dv.setFloat32(12, 50, true);
  dv.setFloat32(16, 50, true);
  dv.setUint32(28, 1, true);
  rec[64] = 255;
  rec[67] = 255;
  rec[192] = 255;
  return rec;
}

/** Imports a live faction with one member gnome standing at (x, y): the kernel dissolves a faction with no members. Returns its slot. */
function importLiveFaction(k: StreamKernel, x: number, y: number): number {
  const slot = k.importFaction(liveFactionRec(), 0, 0);
  const rec = new Uint8Array(64);
  const dv = new DataView(rec.buffer);
  dv.setUint32(0, 5001, true);
  dv.setFloat32(4, x + 0.5, true);
  dv.setFloat32(8, y + 0.5, true);
  dv.setInt16(20, x, true);
  dv.setInt16(22, y, true);
  dv.setUint16(24, slot, true);
  dv.setUint16(26, 1000, true);
  dv.setUint16(28, 300, true);
  dv.setInt16(30, -1, true);
  rec[32] = 1; // KIND_HUMAN
  rec[34] = 100; rec[35] = 90; rec[36] = 90; rec[37] = 100; rec[38] = 2; rec[39] = 2;
  rec[44] = 2; // SOC_SOCIETY
  rec[51] = 255;
  if (k.importAgents(rec, 0, 0) !== 1) throw new Error("member import failed");
  return slot;
}

describe('site bases in the kernel', () => {
  it('a claimed glasshouse changes owner and pays its daily food', async () => {
    const ex = await instantiate();
    loadGrassWindow(ex, 7, { agents: 0, size: 2048 });
    const k = createStreamKernel(ex as unknown as StreamExports);
    installSiteDefs(k);
    const faction = importLiveFaction(k, 700, 800);
    expect(faction).toBeGreaterThanOrEqual(0);
    const site: PlacedSite = { id: 'glasshouse', tileX: 700, tileY: 800, rot: 0, seed: 1, faction: -1 };
    expect(ensureSiteBase(k, site, 0, 0)).toBe(true);
    expect(ensureSiteBase(k, site, 0, 0)).toBe(false); // no duplicate
    ex.stepTicks(8);
    expect(siteOwners(k.views)).toEqual({ glasshouse: -1 });

    const stats = new Int32Array(ex.memory.buffer, ex.getStatsPtr(), 64);
    expect(claimSite(k, 'glasshouse', faction, 0, 0, 700, 800)).toBe(true);
    const t = stats[ST_TICK];
    const boundary = t - (t % DAY) + DAY;
    ex.stepTicks(boundary - t);
    expect(stats[ST_TICK]).toBe(boundary);
    expect(siteOwners(k.views)).toEqual({ glasshouse: faction });

    // The claim survives a whole day: the owner is still the faction six seconds later.
    ex.stepTicks(48);
    expect(siteOwners(k.views)).toEqual({ glasshouse: faction });

    const before = k.views.facFood[faction];
    ex.stepTicks(DAY);
    expect(siteOwners(k.views)).toEqual({ glasshouse: faction });
    expect(k.views.facFood[faction] - before).toBeGreaterThan(40 * 0.6);
    expect(claimSite(k, 'glasshouse', faction, 2048, 0, 700, 800)).toBe(false);
  });

  it('claiming an inactive faction slot returns false', async () => {
    const ex = await instantiate();
    loadGrassWindow(ex, 7, { agents: 0, size: 2048 });
    const k = createStreamKernel(ex as unknown as StreamExports);
    installSiteDefs(k);
    expect(k.views.facActive[5]).toBe(0);
    expect(claimSite(k, 'glasshouse', 5, 0, 0, 700, 800)).toBe(false);
    expect(k.views.claim[800 * 2048 + 700]).toBe(0);
  });

  it('a base admitted with a live starting holder is owned by that faction', async () => {
    const ex = await instantiate();
    loadGrassWindow(ex, 7, { agents: 0, size: 2048 });
    const k = createStreamKernel(ex as unknown as StreamExports);
    installSiteDefs(k);
    const faction = importLiveFaction(k, 700, 800);
    const site: PlacedSite = { id: 'glasshouse', tileX: 700, tileY: 800, rot: 0, seed: 1, faction };
    expect(ensureSiteBase(k, site, 0, 0)).toBe(true);
    expect(k.views.claim[800 * 2048 + 700]).toBe(faction + 1);
    const stats = new Int32Array(ex.memory.buffer, ex.getStatsPtr(), 64);
    const t = stats[ST_TICK];
    ex.stepTicks(t - (t % DAY) + DAY - t); // owners follow the claim at the day boundary
    expect(siteOwners(k.views)).toEqual({ glasshouse: faction });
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
