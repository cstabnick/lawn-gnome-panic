import { describe, expect, it } from 'vitest';
import type { KernelViews, StreamExports, StreamKernel } from '../sim/kernelStream';
import { createStreamKernel } from '../sim/kernelStream';
import { instantiate, loadGrassWindow } from '../sim/kernelTestUtil';
import { SOCIETY } from '../config';
import {
  addTrust, cancelOrder, createSocietyState, deposit, diplomacyLevel, draw, encounter, evaluateOffer, factionFolk, factionOf,
  foundFaction, giveGift, giveOrder, improveRelations, isSectionAuto, listOrders, readPolicy, recruit, recruitAllowed,
  recruitCandidates, setPolicy, setSectionAuto, trustOf, type PayItem, type SocietyCtx, type Wallet,
} from './society';

const N = 64;
const FACTIONS = 32;

interface Agent {
  uid: number; x?: number; y?: number; social?: number; group?: number; kind?: number; hp?: number; ctrl?: number;
  folk?: number; sub?: number; standing?: number; rank?: number; hunger?: number; thirst?: number; food?: number;
  water?: number; personality?: number; pd?: number;
}

/** Typed-array views over a small world. Only the planes the society API reads or writes are filled. */
function makeWorld(agents: Agent[]): KernelViews {
  const v = {
    agUid: new Uint32Array(N), agKind: new Uint8Array(N), agHp: new Uint8Array(N), agSocial: new Uint8Array(N),
    agGroup: new Uint16Array(N).fill(0xffff), agSubkind: new Uint8Array(N), agSkill: new Uint8Array(N),
    agPersonality: new Uint16Array(N), agPdMem: new Uint8Array(N), agInvFood: new Uint8Array(N),
    agInvWater: new Uint8Array(N), agHunger: new Uint8Array(N).fill(90), agThirst: new Uint8Array(N).fill(90),
    agX: new Float32Array(N), agY: new Float32Array(N), standing: new Uint8Array(N), rank: new Uint8Array(N),
    loyal: new Uint32Array(N), ctrl: new Uint8Array(N), folk: new Uint8Array(N), order: new Uint8Array(N),
    facActive: new Uint8Array(FACTIONS), facEthos: new Uint8Array(FACTIONS), facPop: new Uint16Array(FACTIONS),
    facPolicy: new Uint8Array(FACTIONS * 32), facRel: new Int8Array(FACTIONS * FACTIONS),
    facWarTarget: new Uint8Array(FACTIONS).fill(255), facFood: new Float32Array(FACTIONS),
    facWater: new Float32Array(FACTIONS), facMats: new Float32Array(FACTIONS), facX: new Uint16Array(FACTIONS),
    facY: new Uint16Array(FACTIONS), facLeader: new Uint32Array(FACTIONS), orders: new Uint8Array(64 * 16),
  };
  agents.forEach((a, i) => {
    v.agUid[i] = a.uid;
    v.agKind[i] = a.kind ?? 1;
    v.agHp[i] = a.hp ?? 100;
    v.agSocial[i] = a.social ?? 0;
    v.agGroup[i] = a.group ?? 0xffff;
    v.agSubkind[i] = a.sub ?? 0;
    v.agX[i] = a.x ?? 0;
    v.agY[i] = a.y ?? 0;
    v.agPersonality[i] = a.personality ?? 0;
    v.agPdMem[i] = a.pd ?? 0;
    v.standing[i] = a.standing ?? 0;
    v.rank[i] = a.rank ?? 0;
    v.ctrl[i] = a.ctrl ?? 0;
    v.folk[i] = a.folk ?? 0;
    v.agHunger[i] = a.hunger ?? 90;
    v.agThirst[i] = a.thirst ?? 90;
    v.agInvFood[i] = a.food ?? 0;
    v.agInvWater[i] = a.water ?? 0;
  });
  // Faction 0 (the player's) and faction 1 (another society), both friendly to each other.
  for (const f of [0, 1]) v.facActive[f] = 1;
  v.facX[0] = 10; v.facY[0] = 10; v.facX[1] = 200; v.facY[1] = 200;
  v.facFood[0] = 10; v.facWater[0] = 10; v.facMats[0] = 10;
  v.facRel[0 * FACTIONS + 1] = 25; v.facRel[1 * FACTIONS + 0] = 25;
  v.facPolicy[0] = 255; // every section Auto
  return v as unknown as KernelViews;
}

function ctxOf(views: KernelViews, count: number): SocietyCtx {
  return { views, kernel: null as unknown as StreamKernel, originX: 0, originY: 0, tick: 1000, activeAgents: count };
}

class FakeWallet implements Wallet {
  stock: Record<PayItem, number>;
  constructor(stock: Partial<Record<PayItem, number>> = {}) {
    this.stock = { mats: 0, food: 0, water: 0, meds: 0, ...stock };
  }
  count(item: PayItem): number { return this.stock[item]; }
  take(item: PayItem, n: number): boolean {
    if (this.stock[item] < n) return false;
    this.stock[item] -= n;
    return true;
  }
  give(item: PayItem, n: number): number { this.stock[item] += n; return n; }
}

/** Player uid 1 (ctrl 2, leader of faction 0, rank 4), gnome uid 2 in faction 0, solo gnome uid 3 (scavenger), solo guard uid 4 far away, goblin uid 5, gnome uid 6 in faction 1. */
function standardWorld(): { v: KernelViews; ctx: SocietyCtx } {
  const v = makeWorld([
    { uid: 1, x: 10, y: 10, social: 2, group: 0, ctrl: 2, rank: 4, standing: 255 },
    { uid: 2, x: 12, y: 10, social: 2, group: 0, standing: 20 },
    { uid: 3, x: 11, y: 11, sub: 0 },
    { uid: 4, x: 40, y: 40, sub: 2 },
    { uid: 5, x: 13, y: 13, folk: 1 },
    { uid: 6, x: 14, y: 14, social: 2, group: 1 },
  ]);
  return { v, ctx: ctxOf(v, 6) };
}

describe('trust', () => {
  it('starts at the default, the same-faction default, or the stored value', () => {
    const { v } = standardWorld();
    const s = createSocietyState();
    expect(trustOf(v, s, 1, 2)).toBe(SOCIETY.sameFactionStartTrust);
    expect(trustOf(v, s, 1, 3)).toBe(SOCIETY.startTrust);
    s.trust[3] = 70;
    expect(trustOf(v, s, 1, 3)).toBe(70);
  });

  it('addTrust clamps to 0..100 and starts from the default when unknown', () => {
    const s = createSocietyState();
    expect(addTrust(s, 9, 200)).toBe(100);
    expect(addTrust(s, 9, -500)).toBe(0);
    expect(addTrust(s, 8, 5)).toBe(SOCIETY.startTrust + 5);
  });

  it('recruitCandidates lists live ctrl-0 humans in range, nearest first, excluding the player', () => {
    const { v, ctx } = standardWorld();
    const s = createSocietyState();
    const list = recruitCandidates(ctx, s, 1, 10);
    expect(list.map((c) => c.uid)).toEqual([3, 2, 5, 6]);
    expect(list.find((c) => c.uid === 1)).toBeUndefined();
    expect(list[0].values).toBe('food');
    expect(list.find((c) => c.uid === 5)?.folk).toBe(1);
    expect(v.agUid[0]).toBe(1);
  });
});

describe('gifts and encounters', () => {
  it('a food gift to a hungry gnome is worth 1.5x and costs one unit', () => {
    const { v, ctx } = standardWorld();
    v.agHunger[2] = 20; // index of uid 3 is 2
    const s = createSocietyState();
    const wallet = new FakeWallet({ food: 2 });
    const r = giveGift(ctx, s, wallet, 1, 3, 'food');
    expect(r.ok).toBe(true);
    expect(r.trust).toBe(SOCIETY.startTrust + Math.round(SOCIETY.gift.food * 1.5));
    expect(wallet.count('food')).toBe(1);
  });

  it('a gift the player does not carry is refused and changes nothing', () => {
    const { ctx } = standardWorld();
    const s = createSocietyState();
    const r = giveGift(ctx, s, new FakeWallet({ meds: 0 }), 1, 3, 'meds');
    expect(r.ok).toBe(false);
    expect(r.trust).toBe(SOCIETY.startTrust);
    expect(s.trust[3]).toBeUndefined();
  });

  it('a same-faction gift adds standing to the giver and sets loyalty once trust reaches 60', () => {
    const { v, ctx } = standardWorld();
    const s = createSocietyState();
    s.trust[2] = 50;
    const wallet = new FakeWallet({ mats: 1 });
    const r = giveGift(ctx, s, wallet, 1, 2, 'mats');
    expect(r.trust).toBe(60);
    expect(v.standing[0]).toBe(255); // clamped at 255
    expect(v.loyal[1]).toBe(1);
  });

  it('cooperating adds trust and a food each; betraying takes the NPC food and water and costs standing', () => {
    const { v, ctx } = standardWorld();
    const s = createSocietyState();
    const coop = encounter(ctx, s, 1, 3, 'cooperate');
    expect(coop.ok).toBe(true);
    expect(coop.trust).toBe(SOCIETY.startTrust + SOCIETY.encounter.cooperate);
    expect(v.agInvFood[0]).toBe(1);
    expect(v.agInvFood[2]).toBe(1);

    // uid 2 is index 1 and in the player's faction.
    v.agInvFood[1] = 5;
    v.agInvWater[1] = 4;
    v.standing[0] = 50;
    const betray = encounter(ctx, s, 1, 2, 'betray');
    expect(betray.trust).toBe(0); // 25 - 40, clamped
    expect(v.agInvFood[0]).toBe(1 + 5);
    expect(v.agInvWater[0]).toBe(4);
    expect(v.agInvFood[1]).toBe(0);
    expect(v.agInvWater[1]).toBe(0);
    expect(v.standing[0]).toBe(35);
    expect((v.agPdMem[1] >> 3) & 7).toBe(1);
  });
});

describe('offers and recruiting', () => {
  it('evaluateOffer scores trust, the matching offer, personality and betrayals', () => {
    const { v, ctx } = standardWorld();
    const s = createSocietyState();
    const low = evaluateOffer(ctx, s, 1, 3, 'food');
    expect(low.score).toBe(SOCIETY.startTrust + 20);
    expect(low.need).toBe(SOCIETY.recruitTrust);
    expect(low.accept).toBe(false);
    expect(low.reason).toBe('Does not trust you enough yet.');
    expect(evaluateOffer(ctx, s, 1, 3, 'gear').reason).toBe('Wants something else.');

    s.trust[3] = 25;
    expect(evaluateOffer(ctx, s, 1, 3, 'food').accept).toBe(true);

    v.agPersonality[2] = 0x3000; // trust nibble 3: +6
    v.agPdMem[2] = 2 << 3; // two betrayals: -30
    expect(evaluateOffer(ctx, s, 1, 3, 'food').score).toBe(25 + 20 + 6 - 30);
  });

  it('a free gnome becomes a follower when the player has no faction', () => {
    const { v, ctx } = standardWorld();
    v.agSocial[0] = 0; v.agGroup[0] = 0xffff; // the player has no faction
    const s = createSocietyState();
    s.trust[3] = 50;
    const r = recruit(ctx, s, 1, 3, 'food');
    expect(r.ok).toBe(true);
    expect(r.joined).toBe('follower');
    expect(s.followers).toEqual([3]);
    expect(s.trust[3]).toBe(100);
  });

  it('a gnome joins the faction, with facPop up, standing 20 and loyalty to the player', () => {
    const { v, ctx } = standardWorld();
    const s = createSocietyState();
    s.trust[3] = 50;
    const pop = v.facPop[0];
    const r = recruit(ctx, s, 1, 3, 'food');
    expect(r.joined).toBe('faction');
    expect(v.agSocial[2]).toBe(2);
    expect(v.agGroup[2]).toBe(0);
    expect(v.facPop[0]).toBe(pop + 1);
    expect(v.standing[2]).toBe(20);
    expect(v.loyal[2]).toBe(1);
  });

  it('a paused recruit policy refuses, and an officer-only recruiter needs rank 2', () => {
    const { v, ctx } = standardWorld();
    const s = createSocietyState();
    s.trust[3] = 50;
    v.facPolicy[0] = 0;
    v.facPolicy[2] = 1; // paused
    expect(recruit(ctx, s, 1, 3, 'food').message).toBe('Your policy does not let you recruit.');

    v.facPolicy[2] = 0;
    v.facPolicy[6] = 1; // officers and up
    v.rank[0] = 1;
    expect(recruit(ctx, s, 1, 3, 'food').ok).toBe(false);
    v.rank[0] = 2;
    expect(recruit(ctx, s, 1, 3, 'food').joined).toBe('faction');
  });

  it('a free goblin cannot join, a goblin in a society at truce can, and a gnome in another society cannot', () => {
    const { v, ctx } = standardWorld();
    const s = createSocietyState();
    s.trust[5] = 50;
    s.trust[6] = 50;
    expect(recruit(ctx, s, 1, 5, 'food').ok).toBe(false);
    expect(recruit(ctx, s, 1, 6, 'food').message).toBe('Already follows another faction.');

    expect(recruit(ctx, s, 1, 5, 'food').message).toBe('Goblins only join through their own society.');

    v.agSocial[4] = 2; v.agGroup[4] = 1; // goblin 5 is in faction 1
    v.facRel[0 * FACTIONS + 1] = -60; v.facRel[1 * FACTIONS + 0] = -60; // hostile
    expect(recruit(ctx, s, 1, 5, 'food').message).toBe('Goblins want a truce first.');
    v.facRel[0 * FACTIONS + 1] = 15; v.facRel[1 * FACTIONS + 0] = 15; // neutral: level 2
    expect(recruit(ctx, s, 1, 5, 'food').joined).toBe('faction');
  });

  it('a leader recruit never takes a player-controlled agent', () => {
    const { ctx } = standardWorld();
    const s = createSocietyState();
    s.trust[1] = 100;
    expect(recruit(ctx, s, 1, 1, 'food').ok).toBe(false);
  });

  it('recruitAllowed honours pop caps, the archetype mask, folk mask and recruit mode', () => {
    const { v } = standardWorld();
    v.facPolicy[0] = 0;
    v.facPolicy[1] = 1; // cap 4
    v.facPop[0] = 4;
    expect(recruitAllowed(v, 0, 2)).toBe(false);
    v.facPop[0] = 3;
    expect(recruitAllowed(v, 0, 2)).toBe(true);
    v.facPolicy[3] = 1; // archetype: scavenger only
    expect(recruitAllowed(v, 0, 3)).toBe(false); // uid 4 guard
    expect(recruitAllowed(v, 0, 2)).toBe(true); // uid 3 scavenger
    v.facPolicy[3] = 0;
    v.facPolicy[5] = 1; // gnomes only
    v.folk[2] = 1;
    expect(recruitAllowed(v, 0, 2)).toBe(false);
    expect(recruitAllowed(v, 0, 1)).toBe(true); // uid 2 gnome: index 1
  });
});

describe('policy record', () => {
  it('encodes and decodes every field, and leaves folk and the tail alone', () => {
    const { v } = standardWorld();
    v.facPolicy[19] = 1;
    v.facPolicy[30] = 77;
    setPolicy(v, 0, {
      auto: 0x21, popCap: 3, recruitMode: 1, archetypeMask: 5, skillMask: 0, folkMask: 1, recruiter: 2,
      rationing: 1, serumPolicy: 2, warStance: 1, expansion: 2, targetSite: 7,
      work: [1, 2, 3, 4, 5, 6, 7], buildQueue: [9, 8, 7, 6, 5, 4, 3, 2],
    });
    expect(v.facPolicy[19]).toBe(1);
    expect(v.facPolicy[30]).toBe(77);
    const p = readPolicy(v, 0);
    expect(p).toEqual({
      auto: 0x21, popCap: 3, recruitMode: 1, archetypeMask: 5, skillMask: 0, folkMask: 1, recruiter: 2,
      rationing: 1, serumPolicy: 2, warStance: 1, expansion: 2, targetSite: 7,
      work: [1, 2, 3, 4, 5, 6, 7], buildQueue: [9, 8, 7, 6, 5, 4, 3, 2],
    });
  });

  it('section Auto bits toggle on byte 0', () => {
    const { v } = standardWorld();
    expect(isSectionAuto(v, 0, 'work')).toBe(true);
    setSectionAuto(v, 0, 'work', false);
    expect(isSectionAuto(v, 0, 'work')).toBe(false);
    expect(v.facPolicy[0] & 8).toBe(0);
    setSectionAuto(v, 0, 'work', true);
    expect(isSectionAuto(v, 0, 'work')).toBe(true);
    expect(v.facPolicy[0]).toBe(255);
  });

  it('faction folk comes from byte 19', () => {
    const { v } = standardWorld();
    expect(factionFolk(v, 0)).toBe(0);
    v.facPolicy[19] = 1;
    expect(factionFolk(v, 0)).toBe(1);
  });
});

describe('orders', () => {
  it('bestN picks the highest standing (ties by uid) and an archetype filter narrows it', () => {
    const v = makeWorld([
      { uid: 1, social: 2, group: 0, ctrl: 2, rank: 4 },
      { uid: 2, social: 2, group: 0, standing: 50, sub: 2 },
      { uid: 3, social: 2, group: 0, standing: 80, sub: 0 },
      { uid: 4, social: 2, group: 0, standing: 80, sub: 0 },
    ]);
    const ctx = { ...ctxOf(v, 4), originX: 1000, originY: 1000 };
    const r = giveOrder(ctx, 0, { kind: 6, targetX: 1010, targetY: 1020, bestN: { n: 2 } });
    expect(r.ok).toBe(true);
    expect(r.members).toBe(2);
    expect(v.order[2]).toBe(r.slot + 1);
    expect(v.order[3]).toBe(r.slot + 1);
    expect(v.order[1]).toBe(0);
    const info = listOrders(v, 0, 1000, 1000);
    expect(info).toHaveLength(1);
    expect(info[0]).toMatchObject({ kind: 6, label: 'Raid', status: 1, members: 2, targetX: 1010, targetY: 1020 });
    expect(info[0].expiresTick).toBe(1000 + SOCIETY.orderDefaultTicks);

    const guard = giveOrder(ctx, 0, { kind: 5, targetX: 1000, targetY: 1000, bestN: { n: 3, archetype: 2 } });
    expect(guard.members).toBe(1);
    expect(v.order[1]).toBe(guard.slot + 1);
  });

  it('explicit members skip the player and strangers, and cancel frees them', () => {
    const v = makeWorld([
      { uid: 1, social: 2, group: 0, ctrl: 2, rank: 4 },
      { uid: 2, social: 2, group: 0 },
      { uid: 9, social: 2, group: 1 },
    ]);
    const ctx = ctxOf(v, 3);
    const r = giveOrder(ctx, 0, { kind: 2, targetX: 5, targetY: 5, memberUids: [1, 2, 9] });
    expect(r.members).toBe(1);
    expect(v.order[1]).toBe(r.slot + 1);
    cancelOrder(v, r.slot, 3);
    expect(listOrders(v, 0, 0, 0)[0].status).toBe(3);
    expect(v.order[1]).toBe(0);
    expect(giveOrder(ctx, 0, { kind: 2, targetX: 5, targetY: 5, memberUids: [1] }).ok).toBe(false);
  });
});

describe('stores', () => {
  it('deposits add to the stores and standing, draws past the ration cost standing', () => {
    const { v, ctx } = standardWorld();
    v.standing[0] = 50;
    v.rank[0] = 1;
    const wallet = new FakeWallet({ food: 10, meds: 3 });
    expect(deposit(ctx, wallet, 1, 'meds', 1).ok).toBe(false);
    expect(deposit(ctx, wallet, 1, 'food', 20).ok).toBe(false);
    expect(deposit(ctx, wallet, 1, 'food', 4).ok).toBe(true);
    expect(v.facFood[0]).toBe(14);
    expect(v.standing[0]).toBe(52);
    expect(wallet.count('food')).toBe(6);

    expect(draw(ctx, wallet, 1, 'food', 5).ok).toBe(true);
    expect(v.facFood[0]).toBe(9);
    expect(wallet.count('food')).toBe(11);
    expect(v.standing[0]).toBe(52 - 6);

    v.rank[0] = 0;
    expect(draw(ctx, wallet, 1, 'food', 1).ok).toBe(false);
  });
});

describe('diplomacy', () => {
  it('the ladder climbs one level at a time, pays tribute, and a war only allows the truce', () => {
    const { v, ctx } = standardWorld();
    v.facRel[0 * FACTIONS + 1] = -60;
    v.facRel[1 * FACTIONS + 0] = -60;
    v.facWarTarget[0] = 1;
    const wallet = new FakeWallet({ mats: 20 });
    expect(diplomacyLevel(v, 0, 1)).toBe(0);

    const truce = improveRelations(ctx, wallet, 0, 1);
    expect(truce).toMatchObject({ ok: true, level: 1 });
    expect(wallet.count('mats')).toBe(20 - SOCIETY.tribute[0]);
    expect(v.facRel[0 * FACTIONS + 1]).toBe(SOCIETY.ladder[1] + 5);
    expect(v.facRel[1 * FACTIONS + 0]).toBe(SOCIETY.ladder[1] + 5);
    expect(v.facWarTarget[0]).toBe(255);

    const neutral = improveRelations(ctx, wallet, 0, 1);
    expect(neutral).toMatchObject({ ok: true, level: 2 });
    expect(diplomacyLevel(v, 0, 1)).toBe(2);

    const short = improveRelations(ctx, new FakeWallet({ mats: 1 }), 0, 1);
    expect(short.ok).toBe(false);
    expect(improveRelations(ctx, wallet, 0, 0).ok).toBe(false);
  });

  it('a war refuses anything above the truce', () => {
    const { v, ctx } = standardWorld();
    v.facRel[0 * FACTIONS + 1] = 15;
    v.facRel[1 * FACTIONS + 0] = 15;
    v.facWarTarget[1] = 0;
    const r = improveRelations(ctx, new FakeWallet({ mats: 99 }), 0, 1);
    expect(r.ok).toBe(false);
    expect(r.message).toBe('At war: a truce comes first.');
  });
});

describe('founding (real kernel)', () => {
  it('founds a faction in the kernel, pays, joins members, stamps the claim, and refuses a second hub nearby', async () => {
    const ex = await instantiate();
    loadGrassWindow(ex, 7, { agents: 40, size: 2048 });
    const k = createStreamKernel(ex as unknown as StreamExports);
    const v = k.views;
    const stats = new Int32Array(ex.memory.buffer, ex.getStatsPtr(), 64);
    const n = k.activeAgents;
    const humans: number[] = [];
    for (let i = 0; i < n; i++) if (v.agKind[i] === 1 && v.agHp[i] > 0 && v.ctrl[i] === 0) humans.push(i);
    expect(humans.length).toBeGreaterThanOrEqual(8);
    const [p, f1, f2, f3, p2, g1, g2, g3] = humans;
    const place = (i: number, x: number, y: number): void => { v.agX[i] = x; v.agY[i] = y; };
    place(p, 1000.5, 1000.5);
    place(f1, 1002.5, 1000.5);
    place(f2, 1000.5, 1003.5);
    place(f3, 1004.5, 1004.5);
    place(p2, 1012.5, 1000.5);
    place(g1, 1013.5, 1001.5);
    place(g2, 1011.5, 1003.5);
    place(g3, 1014.5, 1004.5);

    const ctx: SocietyCtx = { views: v, kernel: k, originX: 0, originY: 0, tick: stats[0], activeAgents: n };
    const s = createSocietyState();
    s.followers = [v.agUid[f1], v.agUid[f2], v.agUid[f3]];
    const wallet = new FakeWallet({ mats: 20, food: 20, water: 20 });
    const r = foundFaction(ctx, s, wallet, v.agUid[p]);
    expect(r.reason).toBe('');
    expect(r.ok).toBe(true);
    const slot = r.slot;
    expect(v.facActive[slot]).toBe(1);
    expect(v.facLeader[slot]).toBe(v.agUid[p]);
    for (const i of [p, f1, f2, f3]) {
      expect(v.agSocial[i]).toBe(2);
      expect(v.agGroup[i]).toBe(slot);
    }
    expect(v.rank[p]).toBe(4);
    expect(v.facPop[slot]).toBe(4);
    expect(wallet.count('mats')).toBe(20 - SOCIETY.found.mats);
    expect(wallet.count('food')).toBe(20 - SOCIETY.found.food);
    expect(wallet.count('water')).toBe(20 - SOCIETY.found.water);
    expect(v.facFood[slot]).toBeCloseTo(SOCIETY.found.food + 4);
    expect(v.claim[1000 * 2048 + 1000]).toBe(slot + 1);
    expect(s.followers).toEqual([]);
    expect(factionOf(v, v.agUid[f2])).toBe(slot);

    const s2 = createSocietyState();
    s2.followers = [v.agUid[g1], v.agUid[g2], v.agUid[g3]];
    const w2 = new FakeWallet({ mats: 20, food: 20, water: 20 });
    const r2 = foundFaction(ctx, s2, w2, v.agUid[p2]);
    expect(r2.ok).toBe(false);
    expect(r2.reason).toContain('Too close');
    expect(w2.count('mats')).toBe(20);
  }, 300_000);
});
