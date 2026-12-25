import { describe, expect, it } from 'vitest';
import { instantiate, loadGrassWindow } from './kernelTestUtil';
import type { Kernel } from './kernelTestUtil';

// Works-goods trade (E6) and tamed-animal haulage. Open world only.
// Agents are placed by overwriting the slots loadGrassWindow spawned; every other slot is killed.
// Each faction keeps one society human as a member so the kernel does not deactivate it (pop 0).

interface TradeKernel extends Kernel {
  getAgSubkindPtr(): number;
  getAgSocialPtr(): number;
  getAgGroupPtr(): number;
  getAgTamePtr(): number;
  getAgStatePtr(): number;
  getAgSkillPtr(): number;
  getAgHpPtr(): number;
  getAgHungerPtr(): number;
  getAgThirstPtr(): number;
  getFacActivePtr(): number;
  getFacRepublicPtr(): number;
  getFacRelPtr(): number;
  getFacXPtr(): number;
  getFacYPtr(): number;
  getFacMatsPtr(): number;
  getFacAmmoPtr(): number;
  getFacGunpowderPtr(): number;
  getFacTradeVolPtr(): number;
}

const MAX_AGENTS = 262144;
const MAX_FACTIONS = 32;
const KIND_DEAD = 0;
const KIND_HUMAN = 1;
const KIND_ANIMAL = 3;
const SUB_DEER = 0;
const SOC_SOLO = 0;
const SOC_SOCIETY = 2;
const STATE_ROAM = 0;
const STATE_GRAZE = 9;
const GROUP_NONE = 0xffff;
const SELLER = 0;
const BUYER = 1;
const TICKS = 128;
const HQ_X = 300;
const HQ_Y = 300;
const BUYER_X = 310;
const BUYER_Y = 300;

interface Spec {
  kind: number;
  x: number;
  y: number;
  faction: number; // humans: their society; animals: unused
  tame: number; // animals: 0 wild, else owner slot + 1
}

// Two active factions (SELLER at the HQ, BUYER 10 tiles away), each with one society human,
// plus the extra agents in `extra`. Every other slot is killed.
async function worldWith(seed: number, rel: number, extra: Spec[]): Promise<TradeKernel> {
  const ex = (await instantiate()) as unknown as TradeKernel;
  loadGrassWindow(ex, seed, { agents: 40 });
  const b = ex.memory.buffer;
  const kind = new Uint8Array(b, ex.getAgKindPtr(), MAX_AGENTS);
  const sub = new Uint8Array(b, ex.getAgSubkindPtr(), MAX_AGENTS);
  const xs = new Float32Array(b, ex.getAgXPtr(), MAX_AGENTS);
  const ys = new Float32Array(b, ex.getAgYPtr(), MAX_AGENTS);
  const tame = new Uint8Array(b, ex.getAgTamePtr(), MAX_AGENTS);
  const state = new Uint8Array(b, ex.getAgStatePtr(), MAX_AGENTS);
  const social = new Uint8Array(b, ex.getAgSocialPtr(), MAX_AGENTS);
  const group = new Uint16Array(b, ex.getAgGroupPtr(), MAX_AGENTS);
  const skill = new Uint8Array(b, ex.getAgSkillPtr(), MAX_AGENTS);
  const hp = new Uint8Array(b, ex.getAgHpPtr(), MAX_AGENTS);
  const hunger = new Uint8Array(b, ex.getAgHungerPtr(), MAX_AGENTS);
  const thirst = new Uint8Array(b, ex.getAgThirstPtr(), MAX_AGENTS);

  const specs: Spec[] = [
    { kind: KIND_HUMAN, x: HQ_X + 0.5, y: HQ_Y + 0.5, faction: SELLER, tame: 0 },
    { kind: KIND_HUMAN, x: BUYER_X + 0.5, y: BUYER_Y + 0.5, faction: BUYER, tame: 0 },
    ...extra,
  ];
  kind.fill(KIND_DEAD);
  tame.fill(0);
  specs.forEach((s, i) => {
    const human = s.kind === KIND_HUMAN;
    kind[i] = s.kind;
    sub[i] = SUB_DEER;
    xs[i] = s.x;
    ys[i] = s.y;
    hp[i] = 100;
    hunger[i] = 100;
    thirst[i] = 100;
    skill[i] = 0;
    tame[i] = s.tame;
    state[i] = human ? STATE_ROAM : STATE_GRAZE;
    social[i] = human ? SOC_SOCIETY : SOC_SOLO;
    group[i] = human ? s.faction : GROUP_NONE;
  });

  new Uint8Array(b, ex.getFacActivePtr(), MAX_FACTIONS).fill(0);
  const active = new Uint8Array(b, ex.getFacActivePtr(), MAX_FACTIONS);
  active[SELLER] = 1;
  active[BUYER] = 1;
  new Uint8Array(b, ex.getFacRepublicPtr(), MAX_FACTIONS).fill(255);
  const relArr = new Int8Array(b, ex.getFacRelPtr(), MAX_FACTIONS * MAX_FACTIONS);
  relArr.fill(0);
  relArr[SELLER * MAX_FACTIONS + BUYER] = rel;
  relArr[BUYER * MAX_FACTIONS + SELLER] = rel;
  const fx = new Uint16Array(b, ex.getFacXPtr(), MAX_FACTIONS);
  const fy = new Uint16Array(b, ex.getFacYPtr(), MAX_FACTIONS);
  fx[SELLER] = HQ_X;
  fy[SELLER] = HQ_Y;
  fx[BUYER] = BUYER_X;
  fy[BUYER] = BUYER_Y;
  new Float32Array(b, ex.getFacMatsPtr(), MAX_FACTIONS).fill(0);
  new Float32Array(b, ex.getFacAmmoPtr(), MAX_FACTIONS).fill(0);
  new Float32Array(b, ex.getFacGunpowderPtr(), MAX_FACTIONS).fill(0);
  new Uint32Array(b, ex.getFacTradeVolPtr(), MAX_FACTIONS).fill(0);
  return ex;
}

describe('works goods trade (open world)', () => {
  it('a friendly seller with ammo gives 1 ammo per trade for 3 materials', async () => {
    const ex = await worldWith(7, 50, []);
    const ammo = new Float32Array(ex.memory.buffer, ex.getFacAmmoPtr(), MAX_FACTIONS);
    const mats = new Float32Array(ex.memory.buffer, ex.getFacMatsPtr(), MAX_FACTIONS);
    const tradeVol = new Uint32Array(ex.memory.buffer, ex.getFacTradeVolPtr(), MAX_FACTIONS);
    ammo[SELLER] = 30;
    mats[BUYER] = 30;
    // A trade pass fires with chance RATE_SCALE: give it up to 4 x TICKS, stopping at the first trade.
    for (let k = 0; k < 4 && ammo[SELLER] >= 30; k++) ex.stepTicks(TICKS);
    expect(ammo[SELLER]).toBeLessThan(30);
    expect(ammo[BUYER]).toBeGreaterThan(0);
    expect(mats[SELLER]).toBeGreaterThan(0);
    expect(mats[BUYER]).toBeLessThan(30);
    expect(tradeVol[SELLER]).toBeGreaterThan(0);
    expect(tradeVol[BUYER]).toBeGreaterThan(0);
  });

  it('hostile factions do not trade works goods', async () => {
    const ex = await worldWith(7, -50, []);
    const ammo = new Float32Array(ex.memory.buffer, ex.getFacAmmoPtr(), MAX_FACTIONS);
    const mats = new Float32Array(ex.memory.buffer, ex.getFacMatsPtr(), MAX_FACTIONS);
    ammo[SELLER] = 30;
    mats[BUYER] = 30;
    ex.stepTicks(TICKS);
    expect(ammo[BUYER]).toBe(0);
    expect(mats[BUYER]).toBe(30);
    expect(ammo[SELLER]).toBeGreaterThanOrEqual(30);
  });
});

// Steps `ticks` ticks one at a time, putting the deer (agent slot `slot`) back on the given tile
// before each tick. Wild and tame deer wander off within a few ticks otherwise.
function stepPinned(ex: TradeKernel, ticks: number, slot: number, x: number, y: number): void {
  const xs = new Float32Array(ex.memory.buffer, ex.getAgXPtr(), MAX_AGENTS);
  const ys = new Float32Array(ex.memory.buffer, ex.getAgYPtr(), MAX_AGENTS);
  for (let t = 0; t < ticks; t++) {
    xs[slot] = x;
    ys[slot] = y;
    ex.stepTicks(1);
  }
}

describe('tamed animal haulage (open world)', () => {
  it('a tamed deer 2 tiles from its owner base adds materials, a wild deer does not', async () => {
    const x = HQ_X + 2.5;
    const y = HQ_Y + 0.5;
    const slot = 2; // after the two society humans

    const tamed = await worldWith(11, 0, [{ kind: KIND_ANIMAL, x, y, faction: 0, tame: SELLER + 1 }]);
    const tamedMats = new Float32Array(tamed.memory.buffer, tamed.getFacMatsPtr(), MAX_FACTIONS);
    stepPinned(tamed, 512, slot, x, y);
    const tamedGain = tamedMats[SELLER];
    expect(tamedGain).toBeGreaterThan(0);

    const wild = await worldWith(11, 0, [{ kind: KIND_ANIMAL, x, y, faction: 0, tame: 0 }]);
    const wildMats = new Float32Array(wild.memory.buffer, wild.getFacMatsPtr(), MAX_FACTIONS);
    stepPinned(wild, 512, slot, x, y);
    expect(wildMats[SELLER]).toBeLessThan(tamedGain);
  });
});
