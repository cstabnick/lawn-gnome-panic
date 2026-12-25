import { describe, expect, it } from 'vitest';
import { instantiate, loadGrassWindow } from './kernelTestUtil';
import type { Kernel } from './kernelTestUtil';

// Specialists and research (E6), open world only. Humans are placed by overwriting the slots
// loadGrassWindow spawned; every other slot is killed. Faction 0 is the test faction. The sim
// recomputes FAC_POP from its members each tick, so the population is the number of humans.
interface SpecKernel extends Kernel {
  getAgHpPtr(): number;
  getAgHungerPtr(): number;
  getAgThirstPtr(): number;
  getAgSkillPtr(): number;
  getAgSocialPtr(): number;
  getAgGroupPtr(): number;
  getAgStatePtr(): number;
  getFacActivePtr(): number;
  getFacLevelPtr(): number;
  getFacXPtr(): number;
  getFacYPtr(): number;
  getFacMatsPtr(): number;
  getFacKnowPtr(): number;
  getFacResChemPtr(): number;
  getFacResMetalPtr(): number;
  getStagingPtr(): number;
  exportFaction(slot: number, ox: number, oy: number): number;
  importFaction(ox: number, oy: number): number;
}

const MAX_AGENTS = 262144;
const MAX_FACTIONS = 32;
const KIND_DEAD = 0;
const KIND_HUMAN = 1;
const SOC_SOCIETY = 2;
const STATE_ROAM = 0;
const GROUP_NONE = 0xffff;
const SKILL_CHEMIST = 4;
const SKILL_ENGINEER = 8;
const FACTION = 0;
const KNOW_CHEM = 1;
const SIZE = 256;
const HOME = 128;

// A world with `humans` society humans in faction 0 (level 2, home at HOME) and nothing else alive.
async function world(humans: number): Promise<SpecKernel> {
  const ex = (await instantiate()) as unknown as SpecKernel;
  loadGrassWindow(ex, 7, { agents: 80, size: SIZE });
  const b = ex.memory.buffer;
  const kind = new Uint8Array(b, ex.getAgKindPtr(), MAX_AGENTS);
  const xs = new Float32Array(b, ex.getAgXPtr(), MAX_AGENTS);
  const ys = new Float32Array(b, ex.getAgYPtr(), MAX_AGENTS);
  const hp = new Uint8Array(b, ex.getAgHpPtr(), MAX_AGENTS);
  const hunger = new Uint8Array(b, ex.getAgHungerPtr(), MAX_AGENTS);
  const thirst = new Uint8Array(b, ex.getAgThirstPtr(), MAX_AGENTS);
  const social = new Uint8Array(b, ex.getAgSocialPtr(), MAX_AGENTS);
  const group = new Uint16Array(b, ex.getAgGroupPtr(), MAX_AGENTS);
  const state = new Uint8Array(b, ex.getAgStatePtr(), MAX_AGENTS);
  const skill = new Uint8Array(b, ex.getAgSkillPtr(), MAX_AGENTS);
  kind.fill(KIND_DEAD);
  skill.fill(0);
  for (let i = 0; i < humans; i++) {
    kind[i] = KIND_HUMAN;
    social[i] = SOC_SOCIETY;
    group[i] = FACTION;
    state[i] = STATE_ROAM;
    hp[i] = 100;
    hunger[i] = 100;
    thirst[i] = 100;
    // Within 2 tiles of home: a society human more than 5 tiles out walks back (STATE_RETURN).
    xs[i] = HOME + (i % 4) - 1.5;
    ys[i] = HOME + (Math.floor(i / 4) % 4) - 1.5;
  }
  new Uint8Array(b, ex.getFacActivePtr(), MAX_FACTIONS)[FACTION] = 1;
  new Uint8Array(b, ex.getFacLevelPtr(), MAX_FACTIONS)[FACTION] = 2;
  new Uint16Array(b, ex.getFacXPtr(), MAX_FACTIONS)[FACTION] = HOME;
  new Uint16Array(b, ex.getFacYPtr(), MAX_FACTIONS)[FACTION] = HOME;
  new Float32Array(b, ex.getFacMatsPtr(), MAX_FACTIONS)[FACTION] = 500;
  return ex;
}

// Steps `ticks` ticks, keeping the humans alive and roaming and the faction materials topped up.
// `stopWhen` ends the run early.
function run(ex: SpecKernel, humans: number, ticks: number, stopWhen?: () => boolean): void {
  const b = ex.memory.buffer;
  const hp = new Uint8Array(b, ex.getAgHpPtr(), MAX_AGENTS);
  const hunger = new Uint8Array(b, ex.getAgHungerPtr(), MAX_AGENTS);
  const thirst = new Uint8Array(b, ex.getAgThirstPtr(), MAX_AGENTS);
  const state = new Uint8Array(b, ex.getAgStatePtr(), MAX_AGENTS);
  const mats = new Float32Array(b, ex.getFacMatsPtr(), MAX_FACTIONS);
  for (let t = 0; t < ticks; t++) {
    for (let i = 0; i < humans; i++) {
      hp[i] = 100;
      hunger[i] = 100;
      thirst[i] = 100;
      // A human walks home (STATE_RETURN) when away; designation needs a roaming human, so hold them roaming.
      state[i] = STATE_ROAM;
    }
    mats[FACTION] = Math.max(mats[FACTION], 100);
    ex.stepTicks(1);
    if (stopWhen && stopWhen()) return;
  }
}

function count(ex: SpecKernel, humans: number, bit: number): number {
  const skill = new Uint8Array(ex.memory.buffer, ex.getAgSkillPtr(), MAX_AGENTS);
  let n = 0;
  for (let i = 0; i < humans; i++) if ((skill[i] & bit) !== 0) n++;
  return n;
}

// Gated rules fire at RATE_SCALE = 200/1440 of their old rate, so old tick counts are multiplied by 7.2.
const SLOW = 7.2;

describe('specialists and research', () => {
  it('a faction with pop >= 20 and level 2 designates chemists, up to 3', async () => {
    const humans = 24;
    const ex = await world(humans);
    // One designation per faction per 64-tick pass, so three chemists need a few passes.
    // Each pass fires with chance RATE_SCALE, so allow more passes and stop once three are designated.
    run(ex, humans, 768 * SLOW, () => count(ex, humans, SKILL_CHEMIST) === 3);
    expect(count(ex, humans, SKILL_CHEMIST)).toBe(3);
    run(ex, humans, 768 * SLOW, () => count(ex, humans, SKILL_ENGINEER) === 3);
    expect(count(ex, humans, SKILL_CHEMIST)).toBe(3);
    // Once chemists are full, the engineer pool fills to 3 as well.
    expect(count(ex, humans, SKILL_ENGINEER)).toBe(3);
  });

  it('a faction below pop 20 designates no specialists', async () => {
    const humans = 6;
    const ex = await world(humans);
    run(ex, humans, 256 * SLOW);
    expect(count(ex, humans, SKILL_CHEMIST | SKILL_ENGINEER)).toBe(0);
  });

  it('three chemists with materials learn chemistry within 6400 ticks', async () => {
    const humans = 3;
    const ex = await world(humans);
    const skill = new Uint8Array(ex.memory.buffer, ex.getAgSkillPtr(), MAX_AGENTS);
    for (let i = 0; i < humans; i++) skill[i] = SKILL_CHEMIST;
    const know = new Uint8Array(ex.memory.buffer, ex.getFacKnowPtr(), MAX_FACTIONS);
    run(ex, humans, 6400 * SLOW, () => (know[FACTION] & KNOW_CHEM) !== 0);
    expect(know[FACTION] & KNOW_CHEM).toBe(KNOW_CHEM);
  });

  it('a faction with no specialists gets no research points', async () => {
    const humans = 3;
    const ex = await world(humans);
    run(ex, humans, 1000 * SLOW);
    const resChem = new Float32Array(ex.memory.buffer, ex.getFacResChemPtr(), MAX_FACTIONS);
    const resMetal = new Float32Array(ex.memory.buffer, ex.getFacResMetalPtr(), MAX_FACTIONS);
    expect(resChem[FACTION]).toBe(0);
    expect(resMetal[FACTION]).toBe(0);
  });

  it('export and import keep research points and known bits', async () => {
    const ex = await world(0);
    const b = ex.memory.buffer;
    new Float32Array(b, ex.getFacResChemPtr(), MAX_FACTIONS)[FACTION] = 42.5;
    new Uint8Array(b, ex.getFacKnowPtr(), MAX_FACTIONS)[FACTION] = KNOW_CHEM;
    expect(ex.exportFaction(FACTION, 0, 0)).toBe(1);
    const rec = new DataView(ex.memory.buffer, ex.getStagingPtr(), 256);
    expect(rec.getFloat32(88, true)).toBeCloseTo(42.5, 5);
    expect(rec.getUint8(63)).toBe(KNOW_CHEM);
    const back = ex.importFaction(0, 0);
    expect(back).toBeGreaterThanOrEqual(0);
    expect(new Float32Array(ex.memory.buffer, ex.getFacResChemPtr(), MAX_FACTIONS)[back]).toBeCloseTo(42.5, 5);
    expect(new Uint8Array(ex.memory.buffer, ex.getFacKnowPtr(), MAX_FACTIONS)[back]).toBe(KNOW_CHEM);
  });
});
