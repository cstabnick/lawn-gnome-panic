import { describe, expect, it } from 'vitest';
import { instantiate, loadGrassWindow } from './kernelTestUtil';
import type { Kernel } from './kernelTestUtil';

// Control byte (E2): a non-zero agent gets needs, infection and death from the kernel, but no decisions or movement.
interface ControlKernel extends Kernel {
  brushSpawnHumans(cx: number, cy: number, radius: number, count: number): void;
  setCtrl(i: number, v: number): void;
  getAgHpPtr(): number;
  getAgUidPtr(): number;
  getAgHungerPtr(): number;
  getAgThirstPtr(): number;
  getAgInvFoodPtr(): number;
  getAgInvWaterPtr(): number;
  getAgInvMedsPtr(): number;
}

const MAX_AGENTS = 262144;
const KIND_HUMAN = 1;

async function kernelWithHuman(): Promise<{ ex: ControlKernel; idx: number }> {
  const ex = (await instantiate()) as unknown as ControlKernel;
  loadGrassWindow(ex, 7, { agents: 0 });
  ex.brushSpawnHumans(512, 512, 6, 12);
  const kind = new Uint8Array(ex.memory.buffer, ex.getAgKindPtr(), MAX_AGENTS);
  let idx = -1;
  for (let i = 0; i < MAX_AGENTS; i++) {
    if (kind[i] === KIND_HUMAN) {
      idx = i;
      break;
    }
  }
  expect(idx).toBeGreaterThanOrEqual(0);
  return { ex, idx };
}

function field(ex: ControlKernel, ptr: number, i: number): number {
  return new Uint8Array(ex.memory.buffer, ptr, MAX_AGENTS)[i];
}

function setField(ex: ControlKernel, ptr: number, i: number, v: number): void {
  new Uint8Array(ex.memory.buffer, ptr, MAX_AGENTS)[i] = v;
}

function pos(ex: ControlKernel, i: number): { x: number; y: number } {
  const x = new Float32Array(ex.memory.buffer, ex.getAgXPtr(), MAX_AGENTS)[i];
  const y = new Float32Array(ex.memory.buffer, ex.getAgYPtr(), MAX_AGENTS)[i];
  return { x, y };
}

function setPos(ex: ControlKernel, i: number, x: number, y: number): void {
  new Float32Array(ex.memory.buffer, ex.getAgXPtr(), MAX_AGENTS)[i] = x;
  new Float32Array(ex.memory.buffer, ex.getAgYPtr(), MAX_AGENTS)[i] = y;
}

describe('control byte (E2)', () => {
  it('a controlled human (ctrl 2) does not move but its hunger falls', async () => {
    const { ex, idx } = await kernelWithHuman();
    ex.setCtrl(idx, 2);
    setPos(ex, idx, 512.5, 512.5);
    setField(ex, ex.getAgHpPtr(), idx, 100);
    setField(ex, ex.getAgHungerPtr(), idx, 100);
    setField(ex, ex.getAgThirstPtr(), idx, 100);
    const before = pos(ex, idx);
    ex.stepTicks(400); // hunger falls on 1 in 8 ticks with chance RATE_SCALE (~0.14): 50 ticks could miss every draw
    const after = pos(ex, idx);
    expect(after.x).toBe(before.x);
    expect(after.y).toBe(before.y);
    expect(field(ex, ex.getAgKindPtr(), idx)).toBe(KIND_HUMAN);
    expect(field(ex, ex.getAgHungerPtr(), idx)).toBeLessThan(100);
  });

  it('a controlled human with hp 1 and no food or water dies from needs', async () => {
    const { ex, idx } = await kernelWithHuman();
    ex.setCtrl(idx, 2);
    setField(ex, ex.getAgHpPtr(), idx, 1);
    setField(ex, ex.getAgHungerPtr(), idx, 0);
    setField(ex, ex.getAgThirstPtr(), idx, 0);
    setField(ex, ex.getAgInvFoodPtr(), idx, 0);
    setField(ex, ex.getAgInvWaterPtr(), idx, 0);
    setField(ex, ex.getAgInvMedsPtr(), idx, 0); // a spawned human carries meds, which heal at hp < 45
    const uid0 = new Uint32Array(ex.memory.buffer, ex.getAgUidPtr(), MAX_AGENTS)[idx];
    ex.stepTicks(2400); // needs fire on 1/8 of ticks, each gated by RATE_SCALE (~0.14)
    // Dead: the slot is no longer a human, or a newborn has taken the freed slot (new uid).
    const uid1 = new Uint32Array(ex.memory.buffer, ex.getAgUidPtr(), MAX_AGENTS)[idx];
    expect(field(ex, ex.getAgKindPtr(), idx) !== KIND_HUMAN || uid1 !== uid0).toBe(true); // dead (a migrating zombie may turn the body first)
  });

  it('with ctrl 0 the same human moves', async () => {
    const { ex, idx } = await kernelWithHuman();
    setPos(ex, idx, 512.5, 512.5);
    setField(ex, ex.getAgHpPtr(), idx, 100);
    const before = pos(ex, idx);
    ex.stepTicks(50);
    const after = pos(ex, idx);
    expect(after.x !== before.x || after.y !== before.y).toBe(true);
  });
});
