import { describe, expect, it } from 'vitest';
import { DEFAULT_CFG, instantiate, setCfg, setLootTable } from './kernelTestUtil';
import type { Kernel } from './kernelTestUtil';

// Streaming ABI (part c): faction export/import through the staging buffer.
interface FacKernel extends Kernel {
  getFacActivePtr(): number;
  getFacXPtr(): number;
  getFacYPtr(): number;
  getFacWarTargetPtr(): number;
  getFacRepublicPtr(): number;
  getFactionClaimPtr(): number;
  getAgSocialPtr(): number;
  getAgGroupPtr(): number;
  getStagingPtr(): number;
  getStagingBytes(): number;
  exportFaction(slot: number, ox: number, oy: number): number;
  importFaction(ox: number, oy: number): number;
}

const MAX_FACTIONS = 32;
const MAX_AGENTS = 262144;
const KIND_DEAD = 0;
const KIND_ANIMAL = 3;
const SOC_SOCIETY = 2;
const FAC_REC = 192;
const GRID = 512;
const TILE_LIMIT = 18;
const SEEDS = Array.from({ length: 19 }, (_, i) => 4242 + i);

async function kernel(): Promise<FacKernel> {
  return (await instantiate()) as unknown as FacKernel;
}

// Generates classic worlds (512 grid) for seeds 4242..4260 and steps them in 300-tick chunks (up to
// 3,000 ticks) until one has an active faction. Returns the kernel and one active slot.
async function worldWithFaction(): Promise<{ ex: FacKernel; slot: number }> {
  const ex = await kernel();
  for (const seed of SEEDS) {
    setCfg(ex, DEFAULT_CFG);
    setLootTable(ex);
    ex.generateWorld(seed, GRID, 0);
    for (let t = 0; t < 10; t++) {
      ex.stepTicks(300);
      const slot = facActive(ex).indexOf(1);
      if (slot >= 0) return { ex, slot };
    }
  }
  throw new Error('no faction formed for seeds 4242..4260');
}

function facActive(ex: FacKernel): Uint8Array {
  return new Uint8Array(ex.memory.buffer, ex.getFacActivePtr(), MAX_FACTIONS);
}

function staged(ex: FacKernel, len: number): Uint8Array {
  return new Uint8Array(ex.memory.buffer, ex.getStagingPtr(), len).slice();
}

function view(rec: Uint8Array): DataView {
  return new DataView(rec.buffer, rec.byteOffset, rec.byteLength);
}

function checkNoOutOfRange(ex: FacKernel): void {
  const b = ex.memory.buffer;
  const kind = new Uint8Array(b, ex.getAgKindPtr(), MAX_AGENTS);
  const x = new Float32Array(b, ex.getAgXPtr(), MAX_AGENTS);
  const y = new Float32Array(b, ex.getAgYPtr(), MAX_AGENTS);
  let badAgents = 0;
  for (let i = 0; i < MAX_AGENTS; i++) {
    if (kind[i] === KIND_DEAD) continue;
    if (kind[i] > KIND_ANIMAL || !(x[i] >= 0 && x[i] < GRID) || !(y[i] >= 0 && y[i] < GRID)) badAgents++;
  }
  expect(badAgents).toBe(0);
  const tiles = new Uint8Array(b, ex.getTileTypePtr(), GRID * GRID);
  let badTiles = 0;
  for (let i = 0; i < tiles.length; i++) if (tiles[i] >= TILE_LIMIT) badTiles++;
  expect(badTiles).toBe(0);
}

describe('faction export/import (streaming ABI part c)', () => {
  it('export then import round-trips the record, except republic, underSiege and inactive relations', async () => {
    const { ex, slot } = await worldWithFaction();
    expect(ex.exportFaction(slot, 0, 0)).toBe(1);
    const first = staged(ex, FAC_REC);
    const newSlot = ex.importFaction(0, 0);
    expect(newSlot).toBeGreaterThanOrEqual(0);
    expect(newSlot).toBeLessThan(MAX_FACTIONS);
    expect(facActive(ex)[newSlot]).toBe(1);

    expect(ex.exportFaction(newSlot, 0, 0)).toBe(1);
    const second = staged(ex, FAC_REC);
    const active = facActive(ex);
    // Only these bytes may differ: republic (67, now 255), underSiege (65), and relation entries
    // (96..127 row, 128..159 column) that point at slots which are inactive.
    const differs: number[] = [];
    for (let i = 0; i < FAC_REC; i++) if (first[i] !== second[i]) differs.push(i);
    for (const i of differs) {
      if (i === 67) {
        expect(second[i]).toBe(255);
      } else if (i === 65) {
        continue;
      } else if (i >= 96 && i < 160) {
        const j = i < 128 ? i - 96 : i - 128;
        expect(active[j]).toBe(0);
      } else {
        throw new Error(`record byte ${i} differs: ${first[i]} vs ${second[i]}`);
      }
    }
    // Restore the faction so later checks see a live society again.
    expect(ex.importFaction(0, 0)).toBeGreaterThanOrEqual(0);
  });

  it('export frees the slot: no claims, no society members, no war targets point at it', async () => {
    const { ex, slot } = await worldWithFaction();
    expect(ex.exportFaction(slot, 0, 0)).toBe(1);

    expect(facActive(ex)[slot]).toBe(0);
    const claims = new Uint8Array(ex.memory.buffer, ex.getFactionClaimPtr(), GRID * GRID);
    expect(claims.includes(slot + 1)).toBe(false);
    const b = ex.memory.buffer;
    const kind = new Uint8Array(b, ex.getAgKindPtr(), MAX_AGENTS);
    const soc = new Uint8Array(b, ex.getAgSocialPtr(), MAX_AGENTS);
    const grp = new Uint16Array(b, ex.getAgGroupPtr(), MAX_AGENTS);
    for (let i = 0; i < MAX_AGENTS; i++) {
      if (kind[i] === KIND_DEAD) continue;
      expect(soc[i] === SOC_SOCIETY && grp[i] === slot).toBe(false);
    }
    const wt = new Uint8Array(b, ex.getFacWarTargetPtr(), MAX_FACTIONS);
    const active = facActive(ex);
    for (let f = 0; f < MAX_FACTIONS; f++) {
      if (active[f] && wt[f] === slot) throw new Error(`faction ${f} still targets ${slot}`);
    }
    expect(ex.importFaction(0, 0)).toBeGreaterThanOrEqual(0);
  });

  it('non-zero origin shifts the stored x,y on export and back on import', async () => {
    const { ex, slot } = await worldWithFaction();
    const x0 = new Uint16Array(ex.memory.buffer, ex.getFacXPtr(), MAX_FACTIONS)[slot];
    const y0 = new Uint16Array(ex.memory.buffer, ex.getFacYPtr(), MAX_FACTIONS)[slot];
    const ox = 3;
    const oy = 5;
    expect(ex.exportFaction(slot, ox, oy)).toBe(1);
    const rec = view(staged(ex, FAC_REC));
    expect(rec.getUint16(2, true)).toBe(Math.max(0, x0 - ox));
    expect(rec.getUint16(4, true)).toBe(Math.max(0, y0 - oy));

    const newSlot = ex.importFaction(ox, oy);
    expect(newSlot).toBeGreaterThanOrEqual(0);
    const xs = new Uint16Array(ex.memory.buffer, ex.getFacXPtr(), MAX_FACTIONS);
    const ys = new Uint16Array(ex.memory.buffer, ex.getFacYPtr(), MAX_FACTIONS);
    expect(xs[newSlot]).toBe(Math.min(GRID - 1, Math.max(0, x0 - ox) + ox));
    expect(ys[newSlot]).toBe(Math.min(GRID - 1, Math.max(0, y0 - oy) + oy));
  });

  it('exporting an inactive slot returns 0 and leaves staging untouched', async () => {
    const { ex } = await worldWithFaction();
    const inactive = facActive(ex).indexOf(0);
    expect(inactive).toBeGreaterThanOrEqual(0);
    const before = staged(ex, FAC_REC);
    expect(ex.exportFaction(inactive, 0, 0)).toBe(0);
    expect(ex.exportFaction(-1, 0, 0)).toBe(0);
    expect(ex.exportFaction(MAX_FACTIONS, 0, 0)).toBe(0);
    expect(staged(ex, FAC_REC)).toEqual(before);
  });

  it('stays valid for 1,500 ticks after export, and after export+import', async () => {
    const { ex, slot } = await worldWithFaction();
    expect(ex.exportFaction(slot, 0, 0)).toBe(1);
    ex.stepTicks(1500);
    checkNoOutOfRange(ex);

    const { ex: ex2, slot: slot2 } = await worldWithFaction();
    expect(ex2.exportFaction(slot2, 0, 0)).toBe(1);
    expect(ex2.importFaction(0, 0)).toBeGreaterThanOrEqual(0);
    ex2.stepTicks(1500);
    checkNoOutOfRange(ex2);
  });

  it('import returns -1 when all 32 slots are in use', async () => {
    const { ex, slot } = await worldWithFaction();
    expect(ex.exportFaction(slot, 0, 0)).toBe(1);
    const active = facActive(ex);
    active.fill(1);
    expect(ex.importFaction(0, 0)).toBe(-1);
  });
});
