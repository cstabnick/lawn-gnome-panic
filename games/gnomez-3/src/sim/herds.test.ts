import { describe, expect, it } from 'vitest';
import { instantiate, loadGrassWindow } from './kernelTestUtil';
import type { Kernel } from './kernelTestUtil';

// Herding (deer, boar) and wolf packs. Agents are placed by overwriting the slots that
// loadGrassWindow spawned (the kernel has no spawn export); every other slot is killed.

interface HerdKernel extends Kernel {
  getAgSocialPtr(): number;
  getAgGroupPtr(): number;
  getAgHpPtr(): number;
}

const MAX_AGENTS = 262144;
const KIND_DEAD = 0;
const KIND_ANIMAL = 3;
const SUB_DEER = 0;
const SUB_WOLF = 1;
const SOC_SOLO = 0;
const GROUP_NONE = 0xffff;
const GRASS_X = 300;
const GRASS_Y = 300;

interface Spec {
  sub: number;
  x: number;
  y: number;
  hp: number;
}

async function kernelWith(seed: number, specs: Spec[]): Promise<HerdKernel> {
  const ex = (await instantiate()) as unknown as HerdKernel;
  loadGrassWindow(ex, seed, { agents: specs.length });
  const b = ex.memory.buffer;
  const kind = new Uint8Array(b, ex.getAgKindPtr(), MAX_AGENTS);
  const sub = new Uint8Array(b, ex.getAgSubkindPtr(), MAX_AGENTS);
  const xs = new Float32Array(b, ex.getAgXPtr(), MAX_AGENTS);
  const ys = new Float32Array(b, ex.getAgYPtr(), MAX_AGENTS);
  const hp = new Uint8Array(b, ex.getAgHpPtr(), MAX_AGENTS);
  const social = new Uint8Array(b, ex.getAgSocialPtr(), MAX_AGENTS);
  const group = new Uint16Array(b, ex.getAgGroupPtr(), MAX_AGENTS);
  kind.fill(KIND_DEAD);
  specs.forEach((s, i) => {
    kind[i] = KIND_ANIMAL;
    sub[i] = s.sub;
    xs[i] = s.x;
    ys[i] = s.y;
    hp[i] = s.hp;
    social[i] = SOC_SOLO;
    group[i] = GROUP_NONE;
  });
  return ex;
}

function positions(ex: HerdKernel, n: number): { x: number; y: number }[] {
  const xs = new Float32Array(ex.memory.buffer, ex.getAgXPtr(), n);
  const ys = new Float32Array(ex.memory.buffer, ex.getAgYPtr(), n);
  return Array.from({ length: n }, (_, i) => ({ x: xs[i], y: ys[i] }));
}

function meanDistToCentroid(p: { x: number; y: number }[]): number {
  const cx = p.reduce((s, q) => s + q.x, 0) / p.length;
  const cy = p.reduce((s, q) => s + q.y, 0) / p.length;
  return p.reduce((s, q) => s + Math.hypot(q.x - cx, q.y - cy), 0) / p.length;
}

function meanPairDist(p: { x: number; y: number }[]): number {
  let sum = 0;
  let pairs = 0;
  for (let i = 0; i < p.length; i++) {
    for (let j = i + 1; j < p.length; j++) {
      sum += Math.hypot(p[i].x - p[j].x, p[i].y - p[j].y);
      pairs++;
    }
  }
  return sum / pairs;
}

describe('animal herds and packs', () => {
  it('deer in a 4-tile square stay together while grazing', async () => {
    const n = 20;
    const specs: Spec[] = [];
    for (let i = 0; i < n; i++) {
      specs.push({
        sub: SUB_DEER,
        x: GRASS_X + (i % 5) * 0.8,
        y: GRASS_Y + Math.floor(i / 5) * 0.8,
        hp: 50,
      });
    }
    const ex = await kernelWith(11, specs);
    const x0 = positions(ex, n);
    const startMean = meanDistToCentroid(x0);
    ex.stepTicks(100);
    const p = positions(ex, n);
    const maxX = Math.max(...p.map((q) => q.x));
    const minX = Math.min(...p.map((q) => q.x));
    expect(maxX - minX).toBeLessThan(40);
    expect(meanDistToCentroid(p)).toBeLessThan(startMean * 1.5);
  });

  it('a wolf pack stays together with a deer 30 tiles away', async () => {
    const wolves: Spec[] = [
      { sub: SUB_WOLF, x: GRASS_X, y: GRASS_Y, hp: 55 },
      { sub: SUB_WOLF, x: GRASS_X + 1.6, y: GRASS_Y, hp: 55 },
      { sub: SUB_WOLF, x: GRASS_X, y: GRASS_Y + 1.6, hp: 55 },
      { sub: SUB_WOLF, x: GRASS_X + 1.6, y: GRASS_Y + 1.6, hp: 55 },
    ];
    const deer: Spec = { sub: SUB_DEER, x: GRASS_X + 30, y: GRASS_Y + 0.8, hp: 50 };
    const specs = [...wolves, deer];
    const ex = await kernelWith(23, specs);
    const start = meanPairDist(positions(ex, 4));
    ex.stepTicks(150);
    const after = meanPairDist(positions(ex, 4));
    expect(after).toBeLessThanOrEqual(start * 1.5);
  });
});
