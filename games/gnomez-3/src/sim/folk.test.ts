import { describe, expect, it } from 'vitest';
import { DEFAULT_CFG, instantiate, setCfg, setLootTable } from './kernelTestUtil';
import type { Kernel } from './kernelTestUtil';

// GnomeZ 3 E2: folk (gnome or goblin) assignment and faction distrust.
interface FolkKernel extends Kernel {
  setGoblinShare(v: number): void;
  factionFolk(f: number): number;
  getAgKindPtr(): number;
  getFacActivePtr(): number;
  getFacRelPtr(): number;
}

// AG_FOLK (0x54A0000, 262144 u8) and FAC_POLICY are not exported by the kernel; read them at their layout addresses.
const AG_FOLK = 0x54a0000;
const MAX_AGENTS = 262144;
const MAX_FACTIONS = 32;
const KIND_HUMAN = 1;
const GRID = 512;
const SEEDS = Array.from({ length: 19 }, (_, i) => 4242 + i);

async function kernel(): Promise<FolkKernel> {
  return (await instantiate()) as unknown as FolkKernel;
}

function humansAndGoblins(ex: FolkKernel): { humans: number; goblins: number } {
  const kind = new Uint8Array(ex.memory.buffer, ex.getAgKindPtr(), MAX_AGENTS);
  const folk = new Uint8Array(ex.memory.buffer, AG_FOLK, MAX_AGENTS);
  let humans = 0;
  let goblins = 0;
  for (let i = 0; i < MAX_AGENTS; i++) {
    if (kind[i] !== KIND_HUMAN) continue;
    humans++;
    if (folk[i] === 1) goblins++;
  }
  return { humans, goblins };
}

describe('folk assignment', () => {
  it('gives roughly 12-24% goblins among 2000 spawned humans', async () => {
    const ex = await kernel();
    const cfg = [...DEFAULT_CFG];
    cfg[12] = 2000; // humans
    cfg[13] = 0; // zombies
    cfg[14] = 0; // animals
    setCfg(ex, cfg);
    setLootTable(ex);
    ex.generateWorld(4242, GRID, 0);
    const { humans, goblins } = humansAndGoblins(ex);
    expect(humans).toBeGreaterThan(1500);
    const share = goblins / humans;
    expect(share).toBeGreaterThanOrEqual(0.12);
    expect(share).toBeLessThanOrEqual(0.24);
  });

  it('setGoblinShare(0) spawns no goblins among new humans', async () => {
    const ex = await kernel();
    ex.setGoblinShare(0);
    const cfg = [...DEFAULT_CFG];
    cfg[12] = 500;
    cfg[13] = 0;
    cfg[14] = 0;
    setCfg(ex, cfg);
    setLootTable(ex);
    ex.generateWorld(4242, GRID, 0);
    const { humans, goblins } = humansAndGoblins(ex);
    expect(humans).toBeGreaterThan(0);
    // Clustering multiplies the share, so a zero share spawns none.
    expect(goblins).toBe(0);
    ex.setGoblinShare(0.18);
  });
});

describe('faction distrust across folk', () => {
  it('a new faction starts at relation -50 with active factions of the other folk', async () => {
    const ex = await kernel();
    let checked = 0;
    for (const seed of SEEDS) {
      setCfg(ex, DEFAULT_CFG);
      setLootTable(ex);
      ex.generateWorld(seed, GRID, 0);
      const seen = new Uint8Array(MAX_FACTIONS);
      for (let t = 0; t < 3000 && checked < 1; t++) {
        const before = new Uint8Array(ex.memory.buffer, ex.getFacActivePtr(), MAX_FACTIONS).slice();
        ex.stepTicks(1);
        const active = new Uint8Array(ex.memory.buffer, ex.getFacActivePtr(), MAX_FACTIONS);
        const rel = new Int8Array(ex.memory.buffer, ex.getFacRelPtr(), MAX_FACTIONS * MAX_FACTIONS);
        for (let f = 0; f < MAX_FACTIONS; f++) {
          if (active[f] === 0 || before[f] !== 0 || seen[f] !== 0) continue;
          seen[f] = 1;
          const folkF = ex.factionFolk(f);
          for (let g = 0; g < MAX_FACTIONS; g++) {
            if (g === f || active[g] === 0 || ex.factionFolk(g) === folkF) continue;
            expect(rel[f * MAX_FACTIONS + g]).toBe(-50);
            expect(rel[g * MAX_FACTIONS + f]).toBe(-50);
            checked++;
          }
        }
      }
      if (checked > 0) break;
    }
    expect(checked).toBeGreaterThan(0);
  });
});
