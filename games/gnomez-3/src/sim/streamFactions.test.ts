import { describe, expect, it } from 'vitest';
import { createSim, DEFAULT_PARAMS, type DeadGridSim, type SimParams } from './bridge';
import { createLedger, freezeStrip, reattachAllegiances, restoreStrip, type FactionLedger } from './streamFactions';
import type { KernelViews, StreamKernel } from './kernelStream';
import { FACTION_REC_BYTES, type ChunkDelta, type ChunkStore } from '../world/stream/types';

const PARAMS: SimParams = {
  ...DEFAULT_PARAMS,
  worldMode: 'open',
  worldRegions: 4,
  gridSize: 2048,
  initialHumans: 2500,
  initialZombies: 1500,
  initialAnimals: 300,
  waterFlowRate: 0,
  disasterRate: 0,
};

const SOC_SOLO = 0;
const SOC_SOCIETY = 2;

// Minimal in-memory stand-in for the parts of ChunkStore the faction code uses.
function fakeStore() {
  const factions = new Map<number, Uint8Array>();
  const allegiance = new Map<number, number>();
  const api = {
    faction: (w: number): Uint8Array | null => factions.get(w) ?? null,
    putFaction: (w: number, r: Uint8Array): void => {
      factions.set(w, r.slice());
    },
    dropFaction: (w: number): void => {
      factions.delete(w);
    },
    putAllegiance: (u: number, w: number): void => {
      allegiance.set(u, w);
    },
    takeAllegiance: (u: number): number | undefined => {
      const w = allegiance.get(u);
      allegiance.delete(u);
      return w;
    },
  };
  return { api, factions, allegiance, store: api as unknown as ChunkStore };
}

// Kernel-free stand-in for the ledger tests.
function fakeKernel(slots: number[], founded: Record<number, number>): StreamKernel {
  const facFounded = new Uint32Array(32);
  for (const [s, f] of Object.entries(founded)) facFounded[Number(s)] = f;
  return {
    views: { facFounded } as unknown as KernelViews,
    activeFactionSlots: () => slots.slice(),
    activeAgents: 0,
  } as unknown as StreamKernel;
}

async function worldWithFaction(): Promise<{ sim: DeadGridSim; slot: number }> {
  for (const seed of [2024, 2025, 2026]) {
    const sim = await createSim(seed, PARAMS);
    for (let t = 0; t < 375; t++) sim.step(4);
    const slots = sim.stream.activeFactionSlots();
    if (slots.length > 0) return { sim, slot: slots[0] };
  }
  throw new Error('no faction formed for seeds 2024..2026 within 1500 ticks');
}

function chunkRectOf(x: number, y: number) {
  const x0 = Math.floor(x / 1024) * 1024;
  const y0 = Math.floor(y / 1024) * 1024;
  return { x0, y0, x1: x0 + 1024, y1: y0 + 1024 };
}

function membersOf(k: StreamKernel, slot: number): number[] {
  const v = k.views;
  const out: number[] = [];
  for (let i = 0; i < k.activeAgents; i++) {
    if (v.agKind[i] !== 0 && v.agSocial[i] === SOC_SOCIETY && v.agGroup[i] === slot) out.push(v.agUid[i] >>> 0);
  }
  return out;
}

function indexOfUid(k: StreamKernel, uid: number): number {
  const v = k.views;
  for (let i = 0; i < k.activeAgents; i++) if (v.agKind[i] !== 0 && (v.agUid[i] >>> 0) === uid) return i;
  return -1;
}

function emptyDelta(
  factions: number[],
  bases: Uint8Array,
): ChunkDelta {
  return {
    v: 1,
    id: 0,
    tick: 0,
    tileDiff: new Uint8Array(0),
    roadCond: new Uint8Array(0),
    loot: new Uint8Array(0),
    claim: new Uint8Array(0),
    claimWids: [],
    bases,
    factions,
  };
}

describe('faction ledger', () => {
  it('gives distinct wids, stable across calls, and a new wid when a slot is reused', () => {
    const led: FactionLedger = createLedger();
    const k1 = fakeKernel([3, 5], { 3: 10, 5: 20 });
    led.sync(k1);
    const w3 = led.slotToWid(3);
    const w5 = led.slotToWid(5);
    expect(w3).toBeGreaterThan(0);
    expect(w5).toBeGreaterThan(0);
    expect(w3).not.toBe(w5);
    expect(led.widToSlot(w3)).toBe(3);
    expect(led.widToSlot(w5)).toBe(5);

    led.sync(k1);
    expect(led.slotToWid(3)).toBe(w3);
    expect(led.slotToWid(5)).toBe(w5);

    // Slot 3 is reused by a new founding (different founded tick).
    const k2 = fakeKernel([3, 5], { 3: 99, 5: 20 });
    led.sync(k2);
    const w3b = led.slotToWid(3);
    expect(w3b).not.toBe(w3);
    expect(w3b).toBeGreaterThan(0);
    expect(led.widToSlot(w3)).toBe(-1);
    expect(led.widToSlot(w3b)).toBe(3);
    expect(led.slotToWid(5)).toBe(w5);
  });

  it('drops the mapping of a slot that is no longer active', () => {
    const led = createLedger();
    led.sync(fakeKernel([3, 5], { 3: 10, 5: 20 }));
    const w3 = led.slotToWid(3);
    led.sync(fakeKernel([5], { 5: 20 }));
    expect(led.slotToWid(3)).toBe(-1);
    expect(led.widToSlot(w3)).toBe(-1);
  });
});

describe('freeze and restore strips', () => {
  it('freezing the chunk with a seat removes the faction and its bases and stores the record', async () => {
    const { sim, slot } = await worldWithFaction();
    const k = sim.stream;
    const v = k.views;
    const rect = chunkRectOf(v.facX[slot], v.facY[slot]);
    const led = createLedger();
    const { store, api, allegiance } = fakeStore();
    led.sync(k);
    const wid = led.slotToWid(slot);
    expect(wid).toBeGreaterThan(0);
    const members = membersOf(k, slot);

    const { bases, factions } = freezeStrip(k, led, store, rect);

    expect(factions).toContain(wid);
    expect(v.facActive[slot]).toBe(0);
    expect(led.widToSlot(wid)).toBe(-1);
    for (const uid of members) {
      const i = indexOfUid(k, uid);
      if (i >= 0) expect(v.agSocial[i]).toBe(SOC_SOLO);
      expect(allegiance.get(uid)).toBe(wid);
    }
    const stored = api.faction(wid);
    expect(stored).not.toBeNull();
    const s = stored!;
    expect(s.length).toBe(FACTION_REC_BYTES + 1 + 6 * s[FACTION_REC_BYTES] + 4);
    // Slot-indexed war target and republic are remapped to "none"; relations are in the tail.
    expect(s[64]).toBe(255);
    expect(s[67]).toBe(255);
    for (let j = 96; j < 160; j++) expect(s[j]).toBe(0);
    expect(bases.length % 24).toBe(0);
    expect(k.exportBases(rect.x0, rect.y0, rect.x1, rect.y1).length).toBe(0);
  });

  it('restoring brings the faction back at the same place with its level, pop and wealth', async () => {
    const { sim, slot } = await worldWithFaction();
    const k = sim.stream;
    const v = k.views;
    const rect = chunkRectOf(v.facX[slot], v.facY[slot]);
    const fx = v.facX[slot];
    const fy = v.facY[slot];
    const pop = v.facPop[slot];
    const led = createLedger();
    const { store, api } = fakeStore();
    led.sync(k);
    const wid = led.slotToWid(slot);
    const members = membersOf(k, slot);

    const frozen = freezeStrip(k, led, store, rect);
    expect(frozen.factions).toContain(wid);
    // Level (byte 0) and wealth (f32 at 32) live in the stored copy, which keeps them unchanged.
    const stored = api.faction(wid)!;
    const level = stored[0];
    const wealth = new DataView(stored.buffer, stored.byteOffset, stored.byteLength).getFloat32(32, true);

    restoreStrip(k, led, store, emptyDelta([wid], frozen.bases), rect.x0, rect.y0);

    const newSlot = led.widToSlot(wid);
    expect(newSlot).toBeGreaterThanOrEqual(0);
    expect(v.facActive[newSlot]).toBe(1);
    expect(v.facX[newSlot]).toBe(fx);
    expect(v.facY[newSlot]).toBe(fy);
    expect(v.facPop[newSlot]).toBe(pop);
    const back = k.exportFaction(newSlot, rect.x0, rect.y0);
    expect(back).not.toBeNull();
    expect(back![0]).toBe(level);
    expect(new DataView(back!.buffer, back!.byteOffset, back!.byteLength).getFloat32(32, true)).toBeCloseTo(wealth, 3);
    // Export dropped the members to solo and freed the slot. Re-import the record (same free slot,
    // so the ledger keeps its mapping) and re-attach the members through their stored allegiance.
    for (const uid of members) store.putAllegiance(uid, wid);
    expect(k.importFaction(back!, rect.x0, rect.y0)).toBe(newSlot);
    reattachAllegiances(k, led, store);

    // Surviving members come back as society members of the restored slot.
    const restoredSlot = led.widToSlot(wid);
    expect(restoredSlot).toBe(newSlot);
    for (const uid of members) {
      const i = indexOfUid(k, uid);
      if (i < 0) continue;
      expect(v.agSocial[i]).toBe(SOC_SOCIETY);
      expect(v.agGroup[i]).toBe(restoredSlot);
    }
    expect(store.faction(wid)).toBeNull();
  });

  it('a faction whose seat is outside the rect is untouched', async () => {
    const { sim, slot } = await worldWithFaction();
    const k = sim.stream;
    const v = k.views;
    const rect = chunkRectOf(v.facX[slot], v.facY[slot]);
    const others = k.activeFactionSlots().filter((s) => s !== slot);
    const outside = others.filter((s) => {
      const x = v.facX[s];
      const y = v.facY[s];
      return !(x >= rect.x0 && x < rect.x1 && y >= rect.y0 && y < rect.y1);
    });
    const led = createLedger();
    const { store } = fakeStore();
    freezeStrip(k, led, store, rect);
    for (const s of outside) expect(v.facActive[s]).toBe(1);
  });

  it('restoring works when another faction has taken the old slot', async () => {
    const { sim, slot } = await worldWithFaction();
    const k = sim.stream;
    const v = k.views;
    const rect = chunkRectOf(v.facX[slot], v.facY[slot]);
    const led = createLedger();
    const { store, api } = fakeStore();
    led.sync(k);
    const wid = led.slotToWid(slot);
    const frozen = freezeStrip(k, led, store, rect);
    expect(v.facActive[slot]).toBe(0);
    expect(api.faction(wid)).not.toBeNull();

    // Another founding takes the freed slot: import a copy of the frozen record as a new faction.
    const blockerRec = api.faction(wid)!.slice(0, FACTION_REC_BYTES);
    const blocker = k.importFaction(blockerRec, 0, 0);
    // The freed slot is the first free one, so the blocker takes it.
    expect(blocker).toBe(slot);

    restoreStrip(k, led, store, emptyDelta([wid], frozen.bases), rect.x0, rect.y0);
    const newSlot = led.widToSlot(wid);
    expect(newSlot).toBeGreaterThanOrEqual(0);
    expect(newSlot).not.toBe(blocker);
    expect(v.facActive[newSlot]).toBe(1);
  });

  it('reattachAllegiances re-attaches a resident faction member and leaves the others alone', async () => {
    const { sim, slot } = await worldWithFaction();
    const k = sim.stream;
    const v = k.views;
    const rect = chunkRectOf(v.facX[slot], v.facY[slot]);
    const led = createLedger();
    const { store, allegiance } = fakeStore();
    led.sync(k);
    const wid = led.slotToWid(slot);
    const frozen = freezeStrip(k, led, store, rect);
    restoreStrip(k, led, store, emptyDelta([wid], frozen.bases), rect.x0, rect.y0);
    const newSlot = led.widToSlot(wid);

    // Find a live solo agent and give it a stored allegiance to the resident faction.
    let solo = -1;
    for (let i = 0; i < k.activeAgents; i++) {
      if (v.agKind[i] !== 0 && v.agSocial[i] === SOC_SOLO) {
        solo = i;
        break;
      }
    }
    expect(solo).toBeGreaterThanOrEqual(0);
    const soloUid = v.agUid[solo] >>> 0;
    store.putAllegiance(soloUid, wid);
    reattachAllegiances(k, led, store);
    expect(v.agSocial[solo]).toBe(SOC_SOCIETY);
    expect(v.agGroup[solo]).toBe(newSlot);
    expect(allegiance.has(soloUid)).toBe(false);

    // A solo agent whose allegiance faction is not resident stays solo, and the allegiance is kept.
    let other = -1;
    for (let i = 0; i < k.activeAgents; i++) {
      if (i !== solo && v.agKind[i] !== 0 && v.agSocial[i] === SOC_SOLO) {
        other = i;
        break;
      }
    }
    expect(other).toBeGreaterThanOrEqual(0);
    const otherUid = v.agUid[other] >>> 0;
    store.putAllegiance(otherUid, 999999);
    reattachAllegiances(k, led, store);
    expect(v.agSocial[other]).toBe(SOC_SOLO);
    expect(allegiance.get(otherUid)).toBe(999999);
  });

  it('1,500 ticks after a freeze and restore cycle: no exception, agents inside the grid', async () => {
    const { sim, slot } = await worldWithFaction();
    const k = sim.stream;
    const v = k.views;
    const rect = chunkRectOf(v.facX[slot], v.facY[slot]);
    const led = createLedger();
    const { store } = fakeStore();
    led.sync(k);
    const wid = led.slotToWid(slot);
    const frozen = freezeStrip(k, led, store, rect);
    restoreStrip(k, led, store, emptyDelta([wid], frozen.bases), rect.x0, rect.y0);

    for (let t = 0; t < 375; t++) sim.step(4);
    expect(sim.readStats().tick).toBeGreaterThan(0);
    for (let i = 0; i < k.activeAgents; i++) {
      if (v.agKind[i] === 0) continue;
      expect(Number.isFinite(v.agX[i])).toBe(true);
      expect(v.agX[i]).toBeGreaterThanOrEqual(0);
      expect(v.agX[i]).toBeLessThanOrEqual(2048);
      expect(v.agY[i]).toBeGreaterThanOrEqual(0);
      expect(v.agY[i]).toBeLessThanOrEqual(2048);
    }
  });
});
