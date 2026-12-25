import { describe, expect, it } from 'vitest';
import { DEFAULT_CFG, instantiate, setCfg, setLootTable } from './kernelTestUtil';
import type { Kernel } from './kernelTestUtil';

// Chemical works (gunpowder) and metal works (ammo): known-tech gating, production, and faction record round trip.
interface WorksKernel extends Kernel {
  getFacActivePtr(): number;
  getFacLevelPtr(): number;
  getFacMatsPtr(): number;
  getFacRepublicPtr(): number;
  getFacIndChemPtr(): number;
  getFacIndMetalPtr(): number;
  getFacGunpowderPtr(): number;
  getFacAmmoPtr(): number;
  getFacResChemPtr(): number;
  getFacResMetalPtr(): number;
  getFacKnowPtr(): number;
  getStagingPtr(): number;
  exportFaction(slot: number, ox: number, oy: number): number;
  importFaction(ox: number, oy: number): number;
}

const REC = 192;
const NO_REPUBLIC = 255;
const MAX_FACTIONS = 32;
const KNOW_CHEM = 1;
const KNOW_METAL = 2;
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
      ex.stepTicks(2160);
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
  know?: number;
  republic?: number;
}

function setWorks(ex: WorksKernel, slot: number, w: Works): void {
  const b = ex.memory.buffer;
  new Uint8Array(b, ex.getFacLevelPtr(), MAX_FACTIONS)[slot] = w.level;
  new Uint8Array(b, ex.getFacRepublicPtr(), MAX_FACTIONS)[slot] = w.republic ?? NO_REPUBLIC;
  new Uint8Array(b, ex.getFacIndChemPtr(), MAX_FACTIONS)[slot] = w.chem;
  new Uint8Array(b, ex.getFacIndMetalPtr(), MAX_FACTIONS)[slot] = w.metal;
  new Uint8Array(b, ex.getFacKnowPtr(), MAX_FACTIONS)[slot] = w.know ?? 0;
  new Float32Array(b, ex.getFacMatsPtr(), MAX_FACTIONS)[slot] = w.mats;
}

function f32(ex: WorksKernel, ptr: number, slot: number): number {
  return new Float32Array(ex.memory.buffer, ptr, MAX_FACTIONS)[slot];
}

describe('chemical and metal works', () => {
  it('a faction that knows chemistry with a chemical works makes gunpowder', async () => {
    const { ex, slot } = await worldWithFaction();
    setWorks(ex, slot, { level: 3, chem: 1, metal: 0, mats: 50, know: KNOW_CHEM });
    ex.stepTicks(2048); // works fire on 1 in 32 ticks with chance RATE_SCALE (~0.14): 512 ticks missed them ~9% of rng streams
    const gp = f32(ex, ex.getFacGunpowderPtr(), slot);
    expect(gp).toBeGreaterThanOrEqual(1);
    expect(gp).toBeLessThanOrEqual(200);
  });

  it('no works without known tech: a works with the process unknown makes nothing', async () => {
    const { ex, slot } = await worldWithFaction();
    // Research cannot run in a classic world, so the process stays unknown and the works stays idle.
    for (let t = 0; t < 512; t++) {
      setWorks(ex, slot, { level: 1, chem: 1, metal: 0, mats: 50, know: 0 });
      const before = f32(ex, ex.getFacGunpowderPtr(), slot);
      ex.stepTicks(1);
      expect(f32(ex, ex.getFacGunpowderPtr(), slot)).toBe(before);
    }
  });

  it('a republic alone does not unlock the works', async () => {
    const { ex, slot } = await worldWithFaction();
    setWorks(ex, slot, { level: 1, chem: 1, metal: 0, mats: 50, republic: 0, know: 0 });
    ex.stepTicks(512);
    expect(f32(ex, ex.getFacGunpowderPtr(), slot)).toBe(0);
  });

  it('a faction that knows metallurgy with a metal works makes ammo from gunpowder', async () => {
    const { ex, slot } = await worldWithFaction();
    setWorks(ex, slot, { level: 3, chem: 1, metal: 1, mats: 50, know: KNOW_CHEM | KNOW_METAL });
    ex.stepTicks(4096);
    const ammo = f32(ex, ex.getFacAmmoPtr(), slot);
    expect(ammo).toBeGreaterThanOrEqual(1);
    expect(ammo).toBeLessThanOrEqual(200);
  });

  it('a known process with materials builds its works (20 materials)', async () => {
    const { ex, slot } = await worldWithFaction();
    // The faction spends materials on its own building at random, so top them up before each tick.
    // The works step runs every 32 ticks and needs 20 materials on its tick: within 256 ticks it builds.
    setWorks(ex, slot, { level: 1, chem: 0, metal: 0, mats: 200, know: KNOW_CHEM });
    const chem = new Uint8Array(ex.memory.buffer, ex.getFacIndChemPtr(), MAX_FACTIONS);
    for (let t = 0; t < 1856 && chem[slot] === 0; t++) {
      new Float32Array(ex.memory.buffer, ex.getFacMatsPtr(), MAX_FACTIONS)[slot] = 200;
      ex.stepTicks(1);
    }
    expect(chem[slot]).toBe(1);
  });

  it('exportFaction and importFaction keep gunpowder, ammo, works counts, research and known bits', async () => {
    const { ex, slot } = await worldWithFaction();
    setWorks(ex, slot, { level: 3, chem: 2, metal: 1, mats: 20, know: KNOW_CHEM });
    new Float32Array(ex.memory.buffer, ex.getFacGunpowderPtr(), MAX_FACTIONS)[slot] = 12.5;
    new Float32Array(ex.memory.buffer, ex.getFacAmmoPtr(), MAX_FACTIONS)[slot] = 7.25;
    new Float32Array(ex.memory.buffer, ex.getFacResChemPtr(), MAX_FACTIONS)[slot] = 41.5;
    new Float32Array(ex.memory.buffer, ex.getFacResMetalPtr(), MAX_FACTIONS)[slot] = 9.75;
    new Uint8Array(ex.memory.buffer, ex.getFacKnowPtr(), MAX_FACTIONS)[slot] = KNOW_CHEM | KNOW_METAL;
    expect(ex.exportFaction(slot, 0, 0)).toBe(1);

    const rec = new DataView(ex.memory.buffer, ex.getStagingPtr(), REC);
    expect(rec.getFloat32(78, true)).toBeCloseTo(12.5, 5);
    expect(rec.getFloat32(82, true)).toBeCloseTo(7.25, 5);
    expect(rec.getUint8(86)).toBe(2);
    expect(rec.getUint8(87)).toBe(1);
    expect(rec.getUint8(63)).toBe(KNOW_CHEM | KNOW_METAL);
    expect(rec.getFloat32(88, true)).toBeCloseTo(41.5, 5);
    expect(rec.getFloat32(92, true)).toBeCloseTo(9.75, 5);

    expect(new Uint8Array(ex.memory.buffer, ex.getFacActivePtr(), MAX_FACTIONS)[slot]).toBe(0);
    const back = ex.importFaction(0, 0);
    expect(back).toBeGreaterThanOrEqual(0);
    expect(f32(ex, ex.getFacGunpowderPtr(), back)).toBeCloseTo(12.5, 5);
    expect(f32(ex, ex.getFacAmmoPtr(), back)).toBeCloseTo(7.25, 5);
    expect(new Uint8Array(ex.memory.buffer, ex.getFacIndChemPtr(), MAX_FACTIONS)[back]).toBe(2);
    expect(new Uint8Array(ex.memory.buffer, ex.getFacIndMetalPtr(), MAX_FACTIONS)[back]).toBe(1);
    expect(f32(ex, ex.getFacResChemPtr(), back)).toBeCloseTo(41.5, 5);
    expect(f32(ex, ex.getFacResMetalPtr(), back)).toBeCloseTo(9.75, 5);
    expect(new Uint8Array(ex.memory.buffer, ex.getFacKnowPtr(), MAX_FACTIONS)[back]).toBe(KNOW_CHEM | KNOW_METAL);
  });
});
