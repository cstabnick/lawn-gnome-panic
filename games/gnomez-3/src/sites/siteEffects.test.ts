import { describe, expect, it } from 'vitest';
import type { KernelViews } from '../sim/kernelStream';
import type { SpawnContext } from '../game/spawn';
import type { MacroWorld } from '../world/types';
import type { PlacedSite } from '../game/types';
import { T } from '../world/tiles';
import { WINDOW } from '../world/stream/types';
import { SITE_PACKS } from './packs';
import { createSiteEffectsState, stepSiteEffects } from './siteEffects';

const DAY = 1440;
const MAX_AGENTS = 64;
const MAX_BASES = 512;
const NEW_UID = 777;

const packOf = (kind: string) => SITE_PACKS.find((p) => p.bonus.kind === kind)!;

/** Fake views: one site base in window slot 0 owned by `owner` (faction slot), factions 0..3 live with pop 5 and food 50. */
function fakeCtx(siteId: string, owner: number, sites?: PlacedSite[]) {
  const buf = new ArrayBuffer(8);
  void buf;
  const v = {
    tile: new Uint8Array(WINDOW * WINDOW).fill(T.GRASS),
    claim: new Uint8Array(WINDOW * WINDOW),
    facActive: new Uint8Array(16),
    facPop: new Uint16Array(16),
    facFood: new Float32Array(16),
    facMats: new Float32Array(16),
    baseKind: new Uint8Array(MAX_BASES),
    baseSite: new Uint8Array(MAX_BASES),
    baseOwner: new Int8Array(MAX_BASES),
    agUid: new Uint32Array(MAX_AGENTS),
    agX: new Float32Array(MAX_AGENTS),
    agY: new Float32Array(MAX_AGENTS),
    agSocial: new Uint8Array(MAX_AGENTS),
    agGroup: new Uint16Array(MAX_AGENTS),
    standing: new Uint8Array(MAX_AGENTS),
  };
  for (let f = 0; f < 4; f++) { v.facActive[f] = 1; v.facPop[f] = 5; v.facFood[f] = 50; }
  const def = SITE_PACKS.findIndex((p) => p.id === siteId);
  v.baseKind[0] = 4;
  v.baseSite[0] = def + 1;
  v.baseOwner[0] = owner >= 0 ? -2 - owner : -1;
  const kernel = {
    takeUid: () => NEW_UID,
    importAgents: (rec: Uint8Array) => {
      const uid = new DataView(rec.buffer).getUint32(0, true);
      v.agUid[0] = uid; // the fake agent lands in slot 0
      return 1;
    },
  };
  const ctx = {
    views: v as unknown as KernelViews,
    kernel,
    world: { spec: { seed: 1 } } as unknown as MacroWorld,
    originX: 0,
    originY: 0,
    activeAgents: 0,
    tick: 0,
  } as unknown as SpawnContext;
  void sites;
  return { ctx, v };
}

describe('site effects', () => {
  it('trade adds mats and food to the owner once per day', () => {
    const trade = packOf('trade');
    const { ctx, v } = fakeCtx(trade.id, 1);
    const state = createSiteEffectsState();
    const r1 = stepSiteEffects(state, ctx, 1 * DAY, 0);
    expect(v.facMats[1]).toBe(trade.bonus.perDay);
    expect(v.facFood[1]).toBe(50 + trade.bonus.perDay / 2);
    expect(r1.trade[1]).toEqual({ mats: trade.bonus.perDay, food: trade.bonus.perDay / 2 });
    // Same day again: nothing more.
    stepSiteEffects(state, ctx, 1 * DAY + 100, 0);
    expect(v.facMats[1]).toBe(trade.bonus.perDay);
    // Next day: once more.
    stepSiteEffects(state, ctx, 2 * DAY, 0);
    expect(v.facMats[1]).toBe(2 * trade.bonus.perDay);
    expect(v.facFood[1]).toBe(50 + trade.bonus.perDay);
  });

  it('reveal is true only when the watched faction holds the Mast', () => {
    const reveal = packOf('reveal');
    const { ctx } = fakeCtx(reveal.id, 2);
    expect(stepSiteEffects(createSiteEffectsState(), ctx, DAY, 2).reveal).toBe(true);
    expect(stepSiteEffects(createSiteEffectsState(), ctx, DAY, 1).reveal).toBe(false);
    expect(stepSiteEffects(createSiteEffectsState(), ctx, DAY, -1).reveal).toBe(false);
  });

  it('births adds one member to the owner at a free tile near the site', () => {
    const births = packOf('births');
    const site: PlacedSite = { id: births.id, tileX: 100, tileY: 100, rot: 0, seed: 1, faction: 1 };
    const { ctx, v } = fakeCtx(births.id, 1, [site]);
    const r = stepSiteEffects(createSiteEffectsState(), ctx, DAY, 0, [site]);
    expect(r.births).toEqual([{ uid: NEW_UID, site: births.id, faction: 1 }]);
    expect(v.facPop[1]).toBe(6);
    expect(v.agSocial[0]).toBe(2);
    expect(v.agGroup[0]).toBe(1);
    expect(v.standing[0]).toBe(10);
  });

  it('births are skipped without site positions or when the owner is out of food', () => {
    const births = packOf('births');
    const site: PlacedSite = { id: births.id, tileX: 100, tileY: 100, rot: 0, seed: 1, faction: 1 };
    const a = fakeCtx(births.id, 1, [site]);
    expect(stepSiteEffects(createSiteEffectsState(), a.ctx, DAY, 0).births).toEqual([]);
    const b = fakeCtx(births.id, 1, [site]);
    b.v.facFood[1] = 1;
    expect(stepSiteEffects(createSiteEffectsState(), b.ctx, DAY, 0, [site]).births).toEqual([]);
    expect(b.v.facPop[1]).toBe(5);
  });
});
