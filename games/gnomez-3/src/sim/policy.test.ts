import { describe, expect, it } from 'vitest';
import { DEFAULT_CFG, fnv1a, instantiate, setCfg, setLootTable } from './kernelTestUtil';
import type { Kernel } from './kernelTestUtil';

// Policy and orders (assembly/policy.ts). Offsets are the sim.ts values; kernelLayout.test.ts checks them.
interface PolKernel extends Kernel {
  getFacPopPtr(): number;
  getAgUidPtr(): number;
  getAgSkillPtr(): number;
}

const MAX_AGENTS = 262144;
const MAX_FACTIONS = 32;
const GRID = 512;
const SEED = 4242;
const KIND_HUMAN = 1;
const FAC_POLICY = 0x5AE0000; // 32 * 32 B policy records
const ORDERS = 0x5AE0500; // 64 * 16 B order records
const AG_ORDER = 0x55A0000; // 262144 * u8
const ORDER_TAKE_SITE = 1;
const ORDER_CLEAR = 3;
const STATUS_ACTIVE = 1;
const STATUS_DONE = 2;

async function kernel(seed: number): Promise<PolKernel> {
  const ex = (await instantiate()) as unknown as PolKernel;
  setCfg(ex, DEFAULT_CFG);
  setLootTable(ex);
  ex.generateWorld(seed, GRID, 0);
  return ex;
}

function bytes(ex: PolKernel, ptr: number, len: number): Uint8Array {
  return new Uint8Array(ex.memory.buffer, ptr, len);
}

function setPolicyByte(ex: PolKernel, f: number, off: number, v: number): void {
  bytes(ex, FAC_POLICY + f * 32 + off, 1)[0] = v;
}

function setAllPolicies(ex: PolKernel, auto: number, recruitMode = 0): void {
  for (let f = 0; f < MAX_FACTIONS; f++) {
    setPolicyByte(ex, f, 0, auto);
    setPolicyByte(ex, f, 2, recruitMode);
  }
}

function view(ex: PolKernel): DataView {
  return new DataView(ex.memory.buffer);
}

function writeOrder(
  ex: PolKernel,
  o: number,
  rec: { kind: number; faction: number; status: number; tx: number; ty: number; uid: number; expires: number },
): void {
  const base = ORDERS + o * 16;
  const dv = view(ex);
  bytes(ex, base, 16).fill(0);
  bytes(ex, base, 1)[0] = rec.kind;
  bytes(ex, base + 1, 1)[0] = rec.faction;
  bytes(ex, base + 2, 1)[0] = rec.status;
  dv.setUint16(base + 4, rec.tx, true);
  dv.setUint16(base + 6, rec.ty, true);
  dv.setUint32(base + 8, rec.uid, true);
  dv.setUint32(base + 12, rec.expires, true);
}

/** Hash of the agent kind plane, the state the policy hooks would change. */
function kindHash(ex: PolKernel): number {
  return fnv1a(bytes(ex, ex.getAgKindPtr(), MAX_AGENTS));
}

function humanIndices(ex: PolKernel, count: number): number[] {
  const kinds = bytes(ex, ex.getAgKindPtr(), MAX_AGENTS);
  const out: number[] = [];
  for (let i = 0; i < MAX_AGENTS && out.length < count; i++) if (kinds[i] === KIND_HUMAN) out.push(i);
  return out;
}

async function runAuto(seed: number, ticks: number): Promise<{ hash0: number; hash: number; ex: PolKernel }> {
  const ex = await kernel(seed);
  setAllPolicies(ex, 255);
  const hash0 = kindHash(ex);
  ex.stepTicks(ticks);
  return { hash0, hash: kindHash(ex), ex };
}

describe('policy with every Auto bit set', () => {
  it('is deterministic over 500 ticks of a seeded scenario', async () => {
    const a = await runAuto(SEED, 500);
    const b = await runAuto(SEED, 500);
    expect(a.hash).toBe(b.hash);
    // The scenario actually changes something, so the equality above is not trivially true.
    expect(a.hash).not.toBe(a.hash0);
  });
});

describe('recruit policy', () => {
  it('a closed recruitMode keeps factions from growing compared with Auto', async () => {
    const popTotal = (ex: PolKernel): number => {
      const pop = new Uint16Array(ex.memory.buffer, ex.getFacPopPtr(), MAX_FACTIONS);
      let t = 0;
      for (let f = 0; f < MAX_FACTIONS; f++) t += pop[f];
      return t;
    };
    const auto = await kernel(SEED);
    setAllPolicies(auto, 255);
    auto.stepTicks(1500);

    const closed = await kernel(SEED);
    setAllPolicies(closed, 0, 2);
    closed.stepTicks(1500);

    expect(popTotal(closed)).toBeLessThanOrEqual(popTotal(auto));
  });
});

describe('orders', () => {
  it('an order moves its members to the target and completes', async () => {
    const ex = await kernel(SEED);
    setAllPolicies(ex, 255);
    const humans = humanIndices(ex, 6);
    expect(humans.length).toBeGreaterThan(0);
    const xs = new Float32Array(ex.memory.buffer, ex.getAgXPtr(), MAX_AGENTS);
    const ys = new Float32Array(ex.memory.buffer, ex.getAgYPtr(), MAX_AGENTS);
    const cx = humans.reduce((s, i) => s + xs[i], 0) / humans.length;
    const cy = humans.reduce((s, i) => s + ys[i], 0) / humans.length;
    const tx = Math.min(GRID - 3, Math.round(cx) + 12);
    const ty = Math.min(GRID - 3, Math.round(cy));

    const expires = 5000;
    writeOrder(ex, 0, { kind: ORDER_TAKE_SITE, faction: 0, status: STATUS_ACTIVE, tx, ty, uid: 0, expires });
    for (const i of humans) bytes(ex, AG_ORDER + i, 1)[0] = 1;

    // Members walk toward the target and hold there for 64 ticks.
    ex.stepTicks(800);

    const status = bytes(ex, ORDERS + 2, 1)[0];
    expect(status).toBe(STATUS_DONE);
    for (const i of humans) {
      expect(bytes(ex, AG_ORDER + i, 1)[0]).toBe(0);
    }
  });

  it('an expired order frees its members', async () => {
    const ex = await kernel(SEED);
    setAllPolicies(ex, 255);
    const humans = humanIndices(ex, 3);
    writeOrder(ex, 1, { kind: ORDER_CLEAR, faction: 0, status: STATUS_ACTIVE, tx: 0, ty: 0, uid: 0, expires: 16 });
    for (const i of humans) bytes(ex, AG_ORDER + i, 1)[0] = 2;
    ex.stepTicks(64);
    expect(bytes(ex, ORDERS + 16 + 2, 1)[0]).toBe(3);
    for (const i of humans) expect(bytes(ex, AG_ORDER + i, 1)[0]).toBe(0);
  });
});
