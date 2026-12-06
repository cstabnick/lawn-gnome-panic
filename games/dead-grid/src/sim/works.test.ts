import { describe, expect, it } from 'vitest';
import { DEFAULT_CFG, instantiate, setCfg, setLootTable } from './kernelTestUtil';
import type { Kernel } from './kernelTestUtil';

// Chemical works (gunpowder) and metal works (ammo): gating, production, and faction record round trip.
interface WorksKernel extends Kernel {
  getFacActivePtr(): number;
  getFacLevelPtr(): number;
  getFacMatsPtr(): number;
  getFacRepublicPtr(): number;
  getFacIndChemPtr(): number;
  getFacIndMetalPtr(): number;
  getFacGunpowderPtr(): number;
  getFacAmmoPtr(): number;
  getStagingPtr(): number;
  exportFaction(slot: number, ox: number, oy: number): number;
  importFaction(ox: number, oy: number): number;
}

const REC = 192;
const NO_REPUBLIC = 255;
const MAX_FACTIONS = 32;
const SEEDS = Array.from({ length: 19 }, (_, i) => 4242 + i);

// Generates classic worlds and steps them until a faction forms. Its agents keep it alive, so the tests
// then override the works fields of that slot.
async function worldWithFaction(): Promise<{ ex: WorksKernel; slot: number }> {
  const ex = (await instantiate()) as unknown as WorksKernel;
  for (const seed of SEEDS) {
    setCfg(ex, DEFAULT_CFG);
    setLootTable(ex);
    ex.generateWorld(seed, 512, 0);
    for (let t = 0; t < 10; t++) {
      ex.stepTicks(300);
      const slot = new Uint8Array(ex.memory.buffer, ex.getFacActivePtr(), MAX_FACTIONS).indexOf(1);
      if (slot >= 0) return { ex, slot };
    }
  }
  throw new Error('no faction formed for seeds 4242..4260');
}

interface Works {
  level: number;
  chem: number;
  metal: number;
  mats: number;
  republic?: number;
}

function setWorks(ex: WorksKernel, slot: number, w: Works): void {
  const b = ex.memory.buffer;
  new Uint8Array(b, ex.getFacLevelPtr(), MAX_FACTIONS)[slot] = w.level;
  new Uint8Array(b, ex.getFacRepublicPtr(), MAX_FACTIONS)[slot] = w.republic ?? NO_REPUBLIC;
  new Uint8Array(b, ex.getFacIndChemPtr(), MAX_FACTIONS)[slot] = w.chem;
  new Uint8Array(b, ex.getFacIndMetalPtr(), MAX_FACTIONS)[slot] = w.metal;
  new Float32Array(b, ex.getFacMatsPtr(), MAX_FACTIONS)[slot] = w.mats;
}

function f32(ex: WorksKernel, ptr: number, slot: number): number {
  return new Float32Array(ex.memory.buffer, ptr, MAX_FACTIONS)[slot];
}

describe('chemical and metal works', () => {
  it('a level 3 faction with a chemical works makes gunpowder', async () => {
    const { ex, slot } = await worldWithFaction();
    setWorks(ex, slot, { level: 3, chem: 1, metal: 0, mats: 50 });
    ex.stepTicks(64);
    const gp = f32(ex, ex.getFacGunpowderPtr(), slot);
    expect(gp).toBeGreaterThanOrEqual(1);
    expect(gp).toBeLessThanOrEqual(200);
  });

  it('a level 1 faction with no republic gets no gunpowder (gate)', async () => {
    const { ex, slot } = await worldWithFaction();
    // Diplomacy can form a republic inside a tick, before the works step runs. The gate is re-asserted
    // every tick and only ticks that end with no republic count as gated.
    for (let t = 0; t < 64; t++) {
      setWorks(ex, slot, { level: 1, chem: 1, metal: 0, mats: 50 });
      const before = f32(ex, ex.getFacGunpowderPtr(), slot);
      ex.stepTicks(1);
      if (new Uint8Array(ex.memory.buffer, ex.getFacRepublicPtr(), MAX_FACTIONS)[slot] !== NO_REPUBLIC) break;
      expect(f32(ex, ex.getFacGunpowderPtr(), slot)).toBe(before);
    }
  });

  it('a level 1 faction in a republic may run the works', async () => {
    const { ex, slot } = await worldWithFaction();
    setWorks(ex, slot, { level: 1, chem: 1, metal: 0, mats: 50, republic: 0 });
    ex.stepTicks(64);
    expect(f32(ex, ex.getFacGunpowderPtr(), slot)).toBeGreaterThanOrEqual(1);
  });

  it('a level 3 faction with a metal works makes ammo from gunpowder', async () => {
    const { ex, slot } = await worldWithFaction();
    setWorks(ex, slot, { level: 3, chem: 1, metal: 1, mats: 50 });
    ex.stepTicks(128);
    const ammo = f32(ex, ex.getFacAmmoPtr(), slot);
    expect(ammo).toBeGreaterThanOrEqual(1);
    expect(ammo).toBeLessThanOrEqual(200);
  });

  it('exportFaction and importFaction keep gunpowder, ammo and works counts', async () => {
    const { ex, slot } = await worldWithFaction();
    setWorks(ex, slot, { level: 3, chem: 2, metal: 1, mats: 20 });
    new Float32Array(ex.memory.buffer, ex.getFacGunpowderPtr(), MAX_FACTIONS)[slot] = 12.5;
    new Float32Array(ex.memory.buffer, ex.getFacAmmoPtr(), MAX_FACTIONS)[slot] = 7.25;
    expect(ex.exportFaction(slot, 0, 0)).toBe(1);

    const rec = new DataView(ex.memory.buffer, ex.getStagingPtr(), REC);
    expect(rec.getFloat32(78, true)).toBeCloseTo(12.5, 5);
    expect(rec.getFloat32(82, true)).toBeCloseTo(7.25, 5);
    expect(rec.getUint8(86)).toBe(2);
    expect(rec.getUint8(87)).toBe(1);
    for (let i = 88; i < 96; i++) expect(rec.getUint8(i)).toBe(0);

    expect(new Uint8Array(ex.memory.buffer, ex.getFacActivePtr(), MAX_FACTIONS)[slot]).toBe(0);
    const back = ex.importFaction(0, 0);
    expect(back).toBeGreaterThanOrEqual(0);
    expect(f32(ex, ex.getFacGunpowderPtr(), back)).toBeCloseTo(12.5, 5);
    expect(f32(ex, ex.getFacAmmoPtr(), back)).toBeCloseTo(7.25, 5);
    expect(new Uint8Array(ex.memory.buffer, ex.getFacIndChemPtr(), MAX_FACTIONS)[back]).toBe(2);
    expect(new Uint8Array(ex.memory.buffer, ex.getFacIndMetalPtr(), MAX_FACTIONS)[back]).toBe(1);
  });
});
