import { describe, expect, it } from 'vitest';
import { instantiate, loadGrassWindow } from './kernelTestUtil';
import type { Kernel } from './kernelTestUtil';

// Citronella (repel field) and Sourdraught (serum) kernel behaviour.
interface CitronellaKernel extends Kernel {
  getAgInfectionPtr(): number;
  getAgHungerPtr(): number;
  getAgThirstPtr(): number;
  getAgHpPtr(): number;
  placeRepel(x: number, y: number, r: number, strength: number, gridW: number, gridH: number): void;
  setSerum(i: number, units: number): void;
  setCtrl(i: number, v: number): void;
}

const N = 1024;
const KIND_DEAD = 0;
const KIND_HUMAN = 1;
const KIND_ZOMBIE = 2;
const ZOMBIES = 10;

function setKinds(ex: CitronellaKernel, count: number, kind: number, from = 0): void {
  const kinds = new Uint8Array(ex.memory.buffer, ex.getAgKindPtr(), count);
  for (let i = from; i < count; i++) kinds[i] = kind;
}

function setPos(ex: CitronellaKernel, i: number, x: number, y: number): void {
  new Float32Array(ex.memory.buffer, ex.getAgXPtr(), 4096)[i] = x;
  new Float32Array(ex.memory.buffer, ex.getAgYPtr(), 4096)[i] = y;
}

function infection(ex: CitronellaKernel, i: number): number {
  return new Uint8Array(ex.memory.buffer, ex.getAgInfectionPtr(), 4096)[i];
}

describe('citronella repel field', () => {
  // A horde 8 tiles west of the brazier with a standing human lure on the brazier itself. Distances are in tiles (floored positions). Returns the closest any zombie came to it.
  async function horde(withBrazier: boolean): Promise<{ min: number; meanEnd: number; meanStart: number }> {
    const ex = (await instantiate()) as CitronellaKernel;
    const AGENTS = 300;
    loadGrassWindow(ex, 11, { agents: AGENTS });
    setKinds(ex, AGENTS, KIND_DEAD);
    const bx = 512;
    const by = 512;
    const radius = 3;
    if (withBrazier) ex.placeRepel(bx, by, radius, 255, N, N);
    const kinds = new Uint8Array(ex.memory.buffer, ex.getAgKindPtr(), AGENTS);
    kinds[ZOMBIES] = KIND_HUMAN; // lure
    setPos(ex, ZOMBIES, bx, by);
    for (const ptr of [ex.getAgHpPtr(), ex.getAgHungerPtr(), ex.getAgThirstPtr()]) new Uint8Array(ex.memory.buffer, ptr, 4096)[ZOMBIES] = 100;
    ex.setCtrl(ZOMBIES, 2); // host-steered: the lure stands still
    for (let i = 0; i < ZOMBIES; i++) {
      kinds[i] = KIND_ZOMBIE;
      setPos(ex, i, bx - 8 + (i % 5), by - 2 + Math.floor(i / 5));
    }
    const dist = (): number[] => {
      const xs = new Float32Array(ex.memory.buffer, ex.getAgXPtr(), 4096);
      const ys = new Float32Array(ex.memory.buffer, ex.getAgYPtr(), 4096);
      const out: number[] = [];
      for (let i = 0; i < ZOMBIES; i++) if (kinds[i] === KIND_ZOMBIE) out.push(Math.hypot(Math.floor(xs[i]) - bx, Math.floor(ys[i]) - by));
      return out;
    };
    const mean = (d: number[]): number => d.reduce((a, c) => a + c, 0) / d.length;
    const meanStart = mean(dist());
    let min = Infinity;
    for (let t = 0; t < 600; t++) {
      ex.stepTicks(1);
      min = Math.min(min, ...dist());
    }
    return { min, meanEnd: mean(dist()), meanStart };
  }

  it('the horde walks toward a lure without a brazier, but is held out of the brazier radius with one', async () => {
    const free = await horde(false);
    expect(free.meanStart).toBeGreaterThan(6);
    expect(free.min).toBeLessThan(2); // unguarded, the zombies really reach the lure
    const guarded = await horde(true);
    expect(guarded.min).toBeGreaterThan(3); // the brazier radius
  });

  it('freezes a bitten human infection for the frozen time, then resumes', async () => {
    const ex = (await instantiate()) as CitronellaKernel;
    const AGENTS = 50;
    loadGrassWindow(ex, 23, { agents: AGENTS });
    setKinds(ex, AGENTS, KIND_DEAD);
    const h = 0;
    new Uint8Array(ex.memory.buffer, ex.getAgKindPtr(), AGENTS)[h] = KIND_HUMAN;
    setPos(ex, h, 300, 300);
    new Uint8Array(ex.memory.buffer, ex.getAgInfectionPtr(), 4096)[h] = 1;

    // 45 units = 360 ticks of freeze.
    ex.setSerum(h, 45);
    for (let t = 0; t < 300; t++) {
      ex.stepTicks(1);
      expect(infection(ex, h)).toBe(1);
    }
    let resumed = false;
    for (let t = 0; t < 200 && !resumed; t++) {
      ex.stepTicks(1);
      if (infection(ex, h) !== 1) resumed = true;
    }
    expect(resumed).toBe(true);
  });

  it('a second dose while frozen gives 0.6x units', async () => {
    const ex = (await instantiate()) as CitronellaKernel;
    const AGENTS = 50;
    loadGrassWindow(ex, 29, { agents: AGENTS });
    setKinds(ex, AGENTS, KIND_DEAD);
    const h = 0;
    new Uint8Array(ex.memory.buffer, ex.getAgKindPtr(), AGENTS)[h] = KIND_HUMAN;
    setPos(ex, h, 300, 300);
    new Uint8Array(ex.memory.buffer, ex.getAgInfectionPtr(), 4096)[h] = 1;
    // Keep hunger and thirst high so the dose costs are the only change.
    new Uint8Array(ex.memory.buffer, ex.getAgHungerPtr(), 4096)[h] = 255;
    new Uint8Array(ex.memory.buffer, ex.getAgThirstPtr(), 4096)[h] = 255;

    // Dose 1: 10 units (80 ticks). Dose 2 while frozen: 10 * 0.6 = 6 units added, total 16 units (128 ticks).
    ex.setSerum(h, 10);
    ex.setSerum(h, 10);
    // Frozen while infection stays at 1; count ticks until it moves.
    let frozenTicks = 0;
    for (let t = 0; t < 400; t++) {
      ex.stepTicks(1);
      if (infection(ex, h) !== 1) break;
      frozenTicks++;
    }
    // Tolerance of one 8-tick unit for the decrement phase.
    expect(frozenTicks).toBeGreaterThanOrEqual(120);
    expect(frozenTicks).toBeLessThanOrEqual(136);
  });
});
