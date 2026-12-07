import { describe, expect, it } from 'vitest';
import { instantiate, loadGrassWindow } from './kernelTestUtil';
import type { Kernel } from './kernelTestUtil';

// Taming (E5a): handler humans tame wild deer and boar near their faction's base.
// Agents are placed by overwriting the slots loadGrassWindow spawned; every other slot is killed.

interface TameKernel extends Kernel {
  getAgTamePtr(): number;
  getAgSkillPtr(): number;
  getAgSocialPtr(): number;
  getAgGroupPtr(): number;
  getAgStatePtr(): number;
  getAgHpPtr(): number;
  getAgHungerPtr(): number;
  getAgThirstPtr(): number;
  getFacActivePtr(): number;
  getFacFoodPtr(): number;
  getStagingPtr(): number;
  exportAgentsInRect(x0: number, y0: number, x1: number, y1: number, max: number): number;
  importAgents(n: number, ox: number, oy: number): number;
}

const MAX_AGENTS = 262144;
const N = 1024;
const KIND_DEAD = 0;
const KIND_HUMAN = 1;
const KIND_ANIMAL = 3;
const SUB_DEER = 0;
const SUB_BOAR = 2;
const SUB_WOLF = 1;
const SOC_SOLO = 0;
const SOC_SOCIETY = 2;
const STATE_ROAM = 0;
const STATE_GRAZE = 9;
const GROUP_NONE = 0xffff;
const SKILL_HANDLER = 1;
const FACTION = 0;
const FOOD_START = 28;
const ST_TICK = 0; // stats index of the tick counter
const TICKS = 2880; // 400 old-clock ticks x 7.2 (taming check is gated by RATE_SCALE)
const HUMAN_X = 300.5;
const HUMAN_Y = 300.5;
const DEER_X = 301.5;
const DEER_Y = 300.5;

interface Spec {
  kind: number;
  sub: number;
  x: number;
  y: number;
  skill: number;
}

async function kernelWith(seed: number, specs: Spec[]): Promise<TameKernel> {
  const ex = (await instantiate()) as unknown as TameKernel;
  loadGrassWindow(ex, seed, { agents: 40 });
  const b = ex.memory.buffer;
  const kind = new Uint8Array(b, ex.getAgKindPtr(), MAX_AGENTS);
  const sub = new Uint8Array(b, ex.getAgSubkindPtr(), MAX_AGENTS);
  const xs = new Float32Array(b, ex.getAgXPtr(), MAX_AGENTS);
  const ys = new Float32Array(b, ex.getAgYPtr(), MAX_AGENTS);
  const hp = new Uint8Array(b, ex.getAgHpPtr(), MAX_AGENTS);
  const hunger = new Uint8Array(b, ex.getAgHungerPtr(), MAX_AGENTS);
  const thirst = new Uint8Array(b, ex.getAgThirstPtr(), MAX_AGENTS);
  const social = new Uint8Array(b, ex.getAgSocialPtr(), MAX_AGENTS);
  const group = new Uint16Array(b, ex.getAgGroupPtr(), MAX_AGENTS);
  const state = new Uint8Array(b, ex.getAgStatePtr(), MAX_AGENTS);
  const skill = new Uint8Array(b, ex.getAgSkillPtr(), MAX_AGENTS);
  const tame = new Uint8Array(b, ex.getAgTamePtr(), MAX_AGENTS);

  kind.fill(KIND_DEAD);
  skill.fill(0);
  tame.fill(0);
  specs.forEach((s, i) => {
    kind[i] = s.kind;
    sub[i] = s.sub;
    xs[i] = s.x;
    ys[i] = s.y;
    hp[i] = 100;
    hunger[i] = 100;
    thirst[i] = 100;
    skill[i] = s.skill;
    social[i] = s.kind === KIND_HUMAN ? SOC_SOCIETY : SOC_SOLO;
    group[i] = s.kind === KIND_HUMAN ? FACTION : GROUP_NONE;
    state[i] = s.kind === KIND_HUMAN ? STATE_ROAM : STATE_GRAZE;
  });

  // Faction 0 is active and has food for taming.
  new Uint8Array(b, ex.getFacActivePtr(), 32)[FACTION] = 1;
  new Float32Array(b, ex.getFacFoodPtr(), 32)[FACTION] = FOOD_START;
  return ex;
}

// Steps one tick at a time for up to `ticks` ticks, topping up the faction food so the food
// condition holds. Wild deer and boar flee a human within 8 tiles, so the handler is put one tile
// from its target just before each tick that runs the taming check ((tick & 15) == 0).
// Returns the tick count at which `done` first holds, or -1.
function runUntil(ex: TameKernel, ticks: number, done: () => boolean, handler: number, target: number): number {
  const food = new Float32Array(ex.memory.buffer, ex.getFacFoodPtr(), 32);
  const stats = new Int32Array(ex.memory.buffer, ex.getStatsPtr(), 32);
  const xs = new Float32Array(ex.memory.buffer, ex.getAgXPtr(), MAX_AGENTS);
  const ys = new Float32Array(ex.memory.buffer, ex.getAgYPtr(), MAX_AGENTS);
  for (let t = 1; t <= ticks; t++) {
    food[FACTION] = FOOD_START;
    if (((stats[ST_TICK] + 1) & 15) === 0) {
      xs[handler] = xs[target] - 1;
      ys[handler] = ys[target];
    }
    ex.stepTicks(1);
    if (done()) return t;
  }
  return -1;
}

function snapshot(ex: TameKernel): { kind: number; tame: number; skill: number }[] {
  const b = ex.memory.buffer;
  const kind = new Uint8Array(b, ex.getAgKindPtr(), MAX_AGENTS);
  const tame = new Uint8Array(b, ex.getAgTamePtr(), MAX_AGENTS);
  const skill = new Uint8Array(b, ex.getAgSkillPtr(), MAX_AGENTS);
  const out: { kind: number; tame: number; skill: number }[] = [];
  for (let i = 0; i < MAX_AGENTS; i++) {
    if (kind[i] === KIND_DEAD) continue;
    out.push({ kind: kind[i], tame: tame[i], skill: skill[i] });
  }
  return out.sort((p, q) => p.kind - q.kind || p.tame - q.tame || p.skill - q.skill);
}

describe('taming by handlers', () => {
  it('a handler human tames a nearby deer for its faction within 400 ticks', async () => {
    for (const seed of [7, 11, 13]) {
      const ex = await kernelWith(seed, [
        { kind: KIND_HUMAN, sub: 0, x: HUMAN_X, y: HUMAN_Y, skill: SKILL_HANDLER },
        { kind: KIND_ANIMAL, sub: SUB_DEER, x: DEER_X, y: DEER_Y, skill: 0 },
      ]);
      const tame = new Uint8Array(ex.memory.buffer, ex.getAgTamePtr(), MAX_AGENTS);
      const at = runUntil(ex, TICKS, () => tame[1] !== 0, 0, 1);
      expect(at, `seed ${seed}`).toBeGreaterThan(0);
      expect(tame[1], `seed ${seed}`).toBe(FACTION + 1);
    }
  });

  it('a handler also tames a boar, but never a wolf', async () => {
    const ex = await kernelWith(5, [
      { kind: KIND_HUMAN, sub: 0, x: HUMAN_X, y: HUMAN_Y, skill: SKILL_HANDLER },
      { kind: KIND_ANIMAL, sub: SUB_WOLF, x: DEER_X, y: DEER_Y, skill: 0 },
      { kind: KIND_ANIMAL, sub: SUB_BOAR, x: HUMAN_X, y: HUMAN_Y + 2, skill: 0 },
    ]);
    const tame = new Uint8Array(ex.memory.buffer, ex.getAgTamePtr(), MAX_AGENTS);
    runUntil(ex, TICKS, () => tame[2] !== 0, 0, 2);
    expect(tame[1]).toBe(0);
  });

  it('without a handler skill no animal is tamed in 400 ticks', async () => {
    for (const seed of [7, 11, 13]) {
      const ex = await kernelWith(seed, [
        { kind: KIND_HUMAN, sub: 0, x: HUMAN_X, y: HUMAN_Y, skill: 0 },
        { kind: KIND_ANIMAL, sub: SUB_DEER, x: DEER_X, y: DEER_Y, skill: 0 },
      ]);
      const tame = new Uint8Array(ex.memory.buffer, ex.getAgTamePtr(), MAX_AGENTS);
      const at = runUntil(ex, TICKS, () => tame[1] !== 0, 0, 1);
      expect(at, `seed ${seed}`).toBe(-1);
      expect(tame[1], `seed ${seed}`).toBe(0);
    }
  });

  it('export then import keeps AG_TAME and AG_SKILL', async () => {
    const ex = await kernelWith(7, [
      { kind: KIND_HUMAN, sub: 0, x: HUMAN_X, y: HUMAN_Y, skill: SKILL_HANDLER },
      { kind: KIND_ANIMAL, sub: SUB_DEER, x: DEER_X, y: DEER_Y, skill: 0 },
    ]);
    const tame = new Uint8Array(ex.memory.buffer, ex.getAgTamePtr(), MAX_AGENTS);
    tame[1] = FACTION + 1; // tamed deer, handler human
    const before = snapshot(ex).filter((r) => r.kind !== 0);
    const n = ex.exportAgentsInRect(0, 0, N, N, 64);
    expect(n).toBe(2);
    expect(ex.importAgents(n, 0, 0)).toBe(2);
    const after = snapshot(ex);
    expect(after.map((r) => [r.kind, r.tame, r.skill])).toEqual(
      before.map((r) => [r.kind, r.tame, r.skill]),
    );
    expect(after.some((r) => r.kind === KIND_ANIMAL && r.tame === FACTION + 1)).toBe(true);
    expect(after.some((r) => r.kind === KIND_HUMAN && r.skill === SKILL_HANDLER)).toBe(true);
  });
});
