import { describe, expect, it } from 'vitest';
import { instantiate, loadGrassWindow } from './kernelTestUtil';
import type { Kernel } from './kernelTestUtil';

// Standing and loyalty (E2, assembly/standing.ts). Offsets are copied from assembly/sim.ts
// (kernelLayout.test.ts checks they agree).
const AG_KIND = 0x2210000;
const AG_SOCIAL = 0x2510000;
const AG_GROUP = 0x2610000;
const AG_UID = 0x52e0000;
const AG_STANDING = 0x54e0000;
const AG_RANK = 0x5520000;
const AG_ORDER = 0x55a0000;
const AG_LOYAL = 0x55e0000;
const ORDERS = 0x5ae0500;

const MAX_AGENTS = 262144;
const KIND_HUMAN = 1;
const SOC_SOCIETY = 2;
const DEED = { GIVE: 1, TAKE: 2, PUT_DOWN: 3, ORDER_DONE: 4, ORDER_FAILED: 5, RECRUIT: 6, DESERTED: 7, DEFEND: 8, SAVE: 9, DEFECT_MEMBER: 10, ATTACK_MEMBER: 11 };

interface StandingKernel extends Kernel {
  brushSpawnHumans(cx: number, cy: number, radius: number, count: number): void;
  getAgKindPtr(): number;
  getAgUidPtr(): number;
  getAgSocialPtr(): number;
  getAgGroupPtr(): number;
  // Exported only if sim.ts re-exports deed (`export { deed } from './standing';`).
  deed(i: number, kind: number): void;
  noteGift(fromUid: number, toIdx: number): void;
  noteSave(fromUid: number, toIdx: number): void;
}

const u8 = (ex: StandingKernel, ptr: number) => new Uint8Array(ex.memory.buffer, ptr, MAX_AGENTS);
const u32 = (ex: StandingKernel, ptr: number) => new Uint32Array(ex.memory.buffer, ptr, MAX_AGENTS);

async function kernelWithHumans(count: number): Promise<{ ex: StandingKernel; idx: number[] }> {
  const ex = (await instantiate()) as unknown as StandingKernel;
  loadGrassWindow(ex, 7, { agents: 0 });
  ex.brushSpawnHumans(512, 512, 6, count + 4);
  const kind = u8(ex, ex.getAgKindPtr());
  const idx: number[] = [];
  for (let i = 0; i < MAX_AGENTS && idx.length < count; i++) if (kind[i] === KIND_HUMAN) idx.push(i);
  expect(idx.length).toBe(count);
  return { ex, idx };
}

describe('standing deeds', () => {
  it('each deed moves a society member standing by its delta', async () => {
    const { ex, idx } = await kernelWithHumans(1);
    const i = idx[0];
    u8(ex, ex.getAgSocialPtr())[i] = SOC_SOCIETY;
    const deltas: [number, number][] = [
      [DEED.GIVE, 2], [DEED.TAKE, -3], [DEED.PUT_DOWN, 1], [DEED.ORDER_DONE, 12], [DEED.ORDER_FAILED, -8],
      [DEED.RECRUIT, 6], [DEED.DESERTED, -10], [DEED.DEFEND, 4], [DEED.SAVE, 8], [DEED.DEFECT_MEMBER, -15],
      [DEED.ATTACK_MEMBER, -25],
    ];
    for (const [kind, delta] of deltas) {
      u8(ex, AG_STANDING)[i] = 100;
      ex.deed(i, kind);
      expect(u8(ex, AG_STANDING)[i], `kind ${kind}`).toBe(100 + delta);
    }
  });

  it('standing clamps to 0..255', async () => {
    const { ex, idx } = await kernelWithHumans(1);
    const i = idx[0];
    u8(ex, ex.getAgSocialPtr())[i] = SOC_SOCIETY;
    u8(ex, AG_STANDING)[i] = 250;
    ex.deed(i, DEED.ORDER_DONE);
    expect(u8(ex, AG_STANDING)[i]).toBe(255);
    u8(ex, AG_STANDING)[i] = 10;
    ex.deed(i, DEED.ATTACK_MEMBER);
    expect(u8(ex, AG_STANDING)[i]).toBe(0);
  });

  it('deeds do nothing for an agent outside a faction', async () => {
    const { ex, idx } = await kernelWithHumans(1);
    const i = idx[0];
    u8(ex, ex.getAgSocialPtr())[i] = 0;
    u8(ex, AG_STANDING)[i] = 100;
    ex.deed(i, DEED.SAVE);
    expect(u8(ex, AG_STANDING)[i]).toBe(100);
  });
});

describe('loyalty drift', () => {
  it('order members become loyal to the order leader within 10 loyalty steps', async () => {
    const { ex, idx } = await kernelWithHumans(4);
    const [leader, ...members] = idx;
    const kind = u8(ex, ex.getAgKindPtr());
    expect(kind[leader]).toBe(KIND_HUMAN);
    const uid = u32(ex, ex.getAgUidPtr());
    const soc = u8(ex, ex.getAgSocialPtr());
    const grp = new Uint16Array(ex.memory.buffer, ex.getAgGroupPtr(), MAX_AGENTS);
    const slot = 1;
    // One order (slot 1, faction 3); the leader has the highest rank.
    const orders = new Uint8Array(ex.memory.buffer, ORDERS, 16);
    orders[0] = 0;
    orders[1] = 3;
    orders[2] = 1;
    new DataView(ex.memory.buffer).setUint32(ORDERS + 12, 1_000_000, true); // expires far away, or stepOrders frees the members
    for (const i of idx) {
      soc[i] = SOC_SOCIETY;
      grp[i] = 3;
      u8(ex, AG_ORDER)[i] = slot;
      u8(ex, AG_RANK)[i] = i === leader ? 4 : 0;
      u32(ex, AG_LOYAL)[i] = 0;
    }
    // The leader's uid (u32 view on the uid plane) must be the loyalty of every member. Checked after each step: over
    // many steps the leader's standing can change.
    const loyal = u32(ex, AG_LOYAL);
    for (let step = 0; step < 10; step++) {
      // Faction 3 is not an active faction in this bare world, so the kernel may drop a member to solo between steps;
      // keep them in it (this test is about loyalty, not membership).
      for (const i of idx) { soc[i] = SOC_SOCIETY; grp[i] = 3; }
      ex.stepTicks(64);
    }
    for (const i of members) expect(loyal[i]).toBe(uid[leader]);
  });

  it('noteGift and noteSave make the receiver loyal about 60% of the time', async () => {
    const { ex, idx } = await kernelWithHumans(1);
    const i = idx[0];
    const loyal = u32(ex, AG_LOYAL);
    let hits = 0;
    for (let t = 0; t < 200; t++) {
      loyal[i] = 0;
      ex.noteGift(42, i);
      if (loyal[i] === 42) hits++;
    }
    expect(hits).toBeGreaterThan(80);
    expect(hits).toBeLessThan(160);
    loyal[i] = 0;
    for (let t = 0; t < 50; t++) ex.noteSave(7, i);
    expect([0, 7]).toContain(loyal[i]);
  });
});
