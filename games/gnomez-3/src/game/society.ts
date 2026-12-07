// Society API (E10.3): trust and recruiting, founding a faction, policies, orders, stores, encounters and diplomacy.
// Plain functions over KernelViews (and StreamKernel for founding). No DOM, no Math.random. The contract is fixed by the
// E10 orchestrator. Tile coordinates in the public API are WORLD tiles (window-local tile + origin); the kernel planes
// use window-local tiles.
import type { KernelViews, StreamKernel } from '../sim/kernelStream';
import type { FactionPolicy } from './types';
import { SOCIETY } from '../config';
import { T } from '../world/tiles';
import { gnomeName } from './spawn';

export type PayItem = 'mats' | 'food' | 'water' | 'meds';
/** What the player carries; the adapter in main3d wires it to the inventory. */
export interface Wallet {
  count(item: PayItem): number;
  /** true and removed only if the whole amount is there. */
  take(item: PayItem, n: number): boolean;
  /** Adds as much as fits, returns how many were added. */
  give(item: PayItem, n: number): number;
}

export interface SocietyCtx {
  views: KernelViews; kernel: StreamKernel; originX: number; originY: number; tick: number; activeAgents: number;
}

/** Plain JSON (saved by E11). trust: uid -> 0..100. followers: uids recruited before a faction exists. */
export interface SocietyState { trust: Record<number, number>; followers: number[] }
export function createSocietyState(): SocietyState { return { trust: {}, followers: [] }; }

/** Archetype labels by agSubkind (kernel ARCH_*): 0 scavenger, 1 builder, 2 guard, 3 trader, 4 raider, 5 nomad. */
export const ARCHETYPES = ['scavenger', 'builder', 'guard', 'trader', 'raider', 'nomad'] as const;
export type Offer = 'food' | 'safety' | 'gear' | 'role';

export interface Candidate {
  uid: number; idx: number; name: string;
  /** agSubkind (0..5). */
  archetype: number; skill: number; folk: 0 | 1;
  /** Faction slot of an agSocial == 2 agent, else -1. */
  faction: number; trust: number; distTiles: number; personality: number; follower: boolean; hp: number;
  /** Which offer this gnome values most (by archetype): scavenger food, guard safety, trader gear, builder role, others safety. */
  values: Offer;
}

// ---- Internal constants (mirror the kernel) ---------------------------------------------------------------------------
const MAX_FACTIONS = 32;
const POLICY_BYTES = 32;
const ORDER_SLOTS = 64;
const ORDER_BYTES = 16;
const FAC_REC_BYTES = 256;
const WINDOW_N = 2048;
const KIND_HUMAN = 1;
const SOC_SOCIETY = 2;
const NO_GROUP = 0xffff;
const CTRL_PLAYER = 2;
const ETHOS_RAIDER = 2;
const RANK_LEADER = 4;
const NO_TARGET = 255;
const FOUND_STORE_BONUS = 4;
const FOUND_APPROVAL = 60;
const LEADER_STANDING = 255;
const MEMBER_STANDING = 20;
const DRAW_RATION = 3;

// ---- Small helpers -----------------------------------------------------------------------------------------------------
function clampNum(v: number, lo: number, hi: number): number {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}
/** Clamps to a byte (0..255), rounding. */
function byte(v: number): number { return Math.round(clampNum(v, 0, 255)); }
function validFaction(f: number): boolean { return Number.isInteger(f) && f >= 0 && f < MAX_FACTIONS; }

/** Agents scanned for a uid: the kernel's active count when given, never past the plane length. */
function agentLimit(views: KernelViews, activeAgents?: number): number {
  const cap = views.agUid.length;
  return activeAgents === undefined ? cap : Math.min(cap, Math.max(0, activeAgents));
}
function indexOfUid(views: KernelViews, uid: number, limit: number): number {
  if (!uid) return -1;
  for (let i = 0; i < limit; i++) if (views.agUid[i] === uid) return i;
  return -1;
}
function ctxLimit(ctx: SocietyCtx): number { return agentLimit(ctx.views, ctx.activeAgents); }
function findUid(ctx: SocietyCtx, uid: number): number { return indexOfUid(ctx.views, uid, ctxLimit(ctx)); }
function isLiveHuman(v: KernelViews, i: number): boolean { return i >= 0 && v.agKind[i] === KIND_HUMAN && v.agHp[i] > 0; }
/** A live human that is not under a player's control (ctrl 0). */
export function isLiveNpc(v: KernelViews, i: number): boolean { return isLiveHuman(v, i) && v.ctrl[i] !== CTRL_PLAYER; }

/** Faction slot of agent i (agSocial 2 with an active faction), else -1. */
export function factionOfIdx(v: KernelViews, i: number): number {
  if (i < 0 || v.agSocial[i] !== SOC_SOCIETY) return -1;
  const g = v.agGroup[i];
  if (g === NO_GROUP || !validFaction(g) || v.facActive[g] === 0) return -1;
  return g;
}

function distTiles(v: KernelViews, a: number, b: number): number {
  return Math.hypot(v.agX[a] - v.agX[b], v.agY[a] - v.agY[b]);
}

function archetypeOffer(archetype: number): Offer {
  switch (archetype) {
    case 0: return 'food';
    case 1: return 'role';
    case 3: return 'gear';
    default: return 'safety';
  }
}

function tri(x: number): 0 | 1 | 2 { return x >= 2 ? 2 : x === 1 ? 1 : 0; }

function storeArray(v: KernelViews, item: PayItem): Float32Array | null {
  if (item === 'food') return v.facFood;
  if (item === 'water') return v.facWater;
  if (item === 'mats') return v.facMats;
  return null;
}

/** Trust 0..100: state.trust[uid], else SOCIETY.sameFactionStartTrust if the agent is in the player's faction, else SOCIETY.startTrust. */
export function trustOf(views: KernelViews, s: SocietyState, playerUid: number, uid: number): number {
  const known = s.trust[uid] as number | undefined;
  if (known !== undefined) return clampNum(known, 0, 100);
  const lim = agentLimit(views);
  const pi = indexOfUid(views, playerUid, lim);
  const ni = indexOfUid(views, uid, lim);
  if (pi >= 0 && ni >= 0) {
    const pf = factionOfIdx(views, pi);
    if (pf >= 0 && pf === factionOfIdx(views, ni)) return SOCIETY.sameFactionStartTrust;
  }
  return SOCIETY.startTrust;
}

/** Trust is materialised into state before it moves, so a later read sees the same base. */
function shiftTrust(views: KernelViews, s: SocietyState, playerUid: number, uid: number, delta: number): number {
  const next = Math.round(clampNum(trustOf(views, s, playerUid, uid) + delta, 0, 100));
  s.trust[uid] = next;
  return next;
}

/** Adds delta (clamped 0..100), returns the new value. A NPC with no state yet starts from SOCIETY.startTrust. */
export function addTrust(s: SocietyState, uid: number, delta: number): number {
  const base = (s.trust[uid] as number | undefined) ?? SOCIETY.startTrust;
  const next = Math.round(clampNum(base + delta, 0, 100));
  s.trust[uid] = next;
  return next;
}

/** Living ctrl-0 human agents within radiusTiles of the player agent (nearest first, at most max), excluding the player. */
export function recruitCandidates(ctx: SocietyCtx, s: SocietyState, playerUid: number, radiusTiles: number, max = 12): Candidate[] {
  const v = ctx.views;
  const lim = ctxLimit(ctx);
  const pi = indexOfUid(v, playerUid, lim);
  if (pi < 0) return [];
  const found: Candidate[] = [];
  for (let i = 0; i < lim; i++) {
    if (i === pi || !isLiveNpc(v, i)) continue;
    const uid = v.agUid[i];
    const dist = distTiles(v, i, pi);
    if (dist > radiusTiles) continue;
    found.push({
      uid, idx: i, name: gnomeName(uid),
      archetype: v.agSubkind[i], skill: v.agSkill[i], folk: v.folk[i] === 1 ? 1 : 0,
      faction: factionOfIdx(v, i), trust: trustOf(v, s, playerUid, uid), distTiles: dist,
      personality: v.agPersonality[i], follower: s.followers.includes(uid), hp: v.agHp[i],
      values: archetypeOffer(v.agSubkind[i]),
    });
  }
  found.sort((a, b) => a.distTiles - b.distTiles || a.uid - b.uid);
  return found.slice(0, Math.max(0, max));
}

export interface Result { ok: boolean; message: string }

/** Gift from the wallet to an NPC: trust += SOCIETY.gift[item] (x1.5 if the NPC is hungry/thirsty and the gift is food/water). Same-faction gifts also set loyal -> giver once trust >= 60 and add standing 2 to the giver (noteGift). Fails if the wallet lacks it. */
export function giveGift(ctx: SocietyCtx, s: SocietyState, wallet: Wallet, playerUid: number, targetUid: number, item: PayItem): Result & { trust: number } {
  const v = ctx.views;
  const pi = findUid(ctx, playerUid);
  const ti = findUid(ctx, targetUid);
  const current = trustOf(v, s, playerUid, targetUid);
  const fail = (message: string): Result & { trust: number } => ({ ok: false, message, trust: current });
  if (pi < 0) return fail('You are not in the world.');
  if (pi === ti || !isLiveNpc(v, ti)) return fail('No one to give to.');
  if (wallet.count(item) < 1) return fail(`You have no ${item} to give.`);
  if (!wallet.take(item, 1)) return fail(`You have no ${item} to give.`);
  const hungry = (item === 'food' && v.agHunger[ti] < 50) || (item === 'water' && v.agThirst[ti] < 50);
  const delta = Math.round(SOCIETY.gift[item] * (hungry ? 1.5 : 1));
  const next = shiftTrust(v, s, playerUid, targetUid, delta);
  const pf = factionOfIdx(v, pi);
  if (pf >= 0 && pf === factionOfIdx(v, ti)) {
    v.standing[pi] = byte(v.standing[pi] + 2);
    if (next >= 60) v.loyal[ti] = playerUid;
  }
  return { ok: true, message: `${gnomeName(targetUid)} takes the ${item}.`, trust: next };
}

/** Encounter (the player's Prisoner's Dilemma): cooperate = trust += SOCIETY.encounter.cooperate and both +1 food; betray = takes the NPC's carried food and water, trust += SOCIETY.encounter.betray, and a same-faction betrayal lowers the player's standing by 15. */
export function encounter(ctx: SocietyCtx, s: SocietyState, playerUid: number, targetUid: number, choice: 'cooperate' | 'betray'): Result & { trust: number } {
  const v = ctx.views;
  const pi = findUid(ctx, playerUid);
  const ti = findUid(ctx, targetUid);
  const current = trustOf(v, s, playerUid, targetUid);
  const fail = (message: string): Result & { trust: number } => ({ ok: false, message, trust: current });
  if (pi < 0) return fail('You are not in the world.');
  if (pi === ti || !isLiveNpc(v, ti)) return fail('No one to deal with.');
  if (choice === 'cooperate') {
    const next = shiftTrust(v, s, playerUid, targetUid, SOCIETY.encounter.cooperate);
    v.agInvFood[pi] = byte(v.agInvFood[pi] + 1);
    v.agInvFood[ti] = byte(v.agInvFood[ti] + 1);
    return { ok: true, message: 'You both keep faith and share a little food.', trust: next };
  }
  const food = v.agInvFood[ti];
  const water = v.agInvWater[ti];
  v.agInvFood[pi] = byte(v.agInvFood[pi] + food);
  v.agInvWater[pi] = byte(v.agInvWater[pi] + water);
  v.agInvFood[ti] = 0;
  v.agInvWater[ti] = 0;
  const next = shiftTrust(v, s, playerUid, targetUid, SOCIETY.encounter.betray);
  const pf = factionOfIdx(v, pi);
  if (pf >= 0 && pf === factionOfIdx(v, ti)) v.standing[pi] = byte(v.standing[pi] - 15);
  // The NPC remembers the betrayal: kernel PD memory bits 3..5 (betrayal count), plus the has-history bit 2.
  const mem = v.agPdMem[ti];
  const betrayals = Math.min(7, ((mem >> 3) & 7) + 1);
  v.agPdMem[ti] = (mem & ~0x38 & 0xff) | (betrayals << 3) | 4;
  return { ok: true, message: 'You take what they carried.', trust: next };
}

/** Would the NPC take this offer? score = trust + (values === offer ? 20 : 8) + 2 * ((personality >> 12) & 15) - 15 * betrayals; accept if score >= SOCIETY.recruitTrust. */
export function evaluateOffer(ctx: SocietyCtx, s: SocietyState, playerUid: number, targetUid: number, offer: Offer): { accept: boolean; score: number; need: number; reason: string } {
  const v = ctx.views;
  const need = SOCIETY.recruitTrust;
  const ti = findUid(ctx, targetUid);
  if (ti < 0) return { accept: false, score: 0, need, reason: 'They are gone.' };
  const values = archetypeOffer(v.agSubkind[ti]);
  const betrayals = (v.agPdMem[ti] >> 3) & 7;
  const trust = trustOf(v, s, playerUid, targetUid);
  const score = trust + (values === offer ? 20 : 8) + 2 * ((v.agPersonality[ti] >> 12) & 15) - 15 * betrayals;
  const accept = score >= need;
  let reason = 'They agree.';
  if (!accept) reason = values === offer ? 'Does not trust you enough yet.' : 'Wants something else.';
  return { accept, score, need, reason };
}

/** Recruit: needs evaluateOffer.accept; not in another society; a goblin only if diplomacyLevel(player faction, goblin faction) >= 1; if the player has a faction it must pass recruitAllowed (the kernel's policy check) and the NPC joins it (agSocial 2, agGroup slot, facPop += 1, standing 20, loyal = player uid, trust 100), otherwise the NPC becomes a follower. */
export function recruit(ctx: SocietyCtx, s: SocietyState, playerUid: number, targetUid: number, offer: Offer): Result & { joined: 'faction' | 'follower' | null } {
  const v = ctx.views;
  const fail = (message: string): Result & { joined: null } => ({ ok: false, message, joined: null });
  const pi = findUid(ctx, playerUid);
  const ti = findUid(ctx, targetUid);
  if (pi < 0) return fail('You are not in the world.');
  if (ti === pi || !isLiveNpc(v, ti)) return fail('No one to recruit.');
  if (s.followers.includes(targetUid)) return fail('Already follows you.');
  const name = gnomeName(targetUid);
  const nf = factionOfIdx(v, ti);
  const pf = factionOfIdx(v, pi);
  if (nf >= 0 && nf === pf) return fail(`${name} is already in your society.`);
  if (v.folk[ti] === 1) {
    // Goblins join through their own society, and only when that society is at truce with the player's.
    if (pf < 0) return fail('Goblins only follow a faction of your own.');
    if (nf < 0) return fail('Goblins only join through their own society.');
    if (diplomacyLevel(v, pf, nf) < 1) return fail('Goblins want a truce first.');
  } else if (nf >= 0) {
    return fail('Already follows another faction.');
  }
  const ev = evaluateOffer(ctx, s, playerUid, targetUid, offer);
  if (!ev.accept) return fail(ev.reason);

  if (pf >= 0) {
    if (!recruitAllowed(v, pf, ti)) return fail('Your policy does not let you recruit.');
    const rank = v.rank[pi];
    const recruiter = v.facPolicy[pf * POLICY_BYTES + 6];
    const allowed = rank >= RANK_LEADER || (recruiter === 0 ? false : recruiter === 1 ? rank >= 2 : rank >= 1);
    if (!allowed) return fail('Your policy does not let you recruit.');
    joinFaction(v, ti, pf, playerUid);
    s.trust[targetUid] = 100;
    return { ok: true, message: `${name} joins your society.`, joined: 'faction' };
  }
  s.followers.push(targetUid);
  s.trust[targetUid] = 100;
  return { ok: true, message: `${name} follows you.`, joined: 'follower' };
}

/** Agent idx joins faction f as a plain member, loyal to loyalUid (shared by the player's recruit and delegated recruiting). */
export function joinFaction(v: KernelViews, idx: number, f: number, loyalUid: number): void {
  v.agSocial[idx] = SOC_SOCIETY;
  v.agGroup[idx] = f;
  v.rank[idx] = 0;
  v.standing[idx] = MEMBER_STANDING;
  v.loyal[idx] = loyalUid;
  v.facPop[f] = Math.min(0xffff, v.facPop[f] + 1);
}

/** TypeScript copy of the kernel's policyAllowsRecruit (assembly/policy.ts) for agent idx and faction f. */
export function recruitAllowed(views: KernelViews, f: number, idx: number): boolean {
  if (!validFaction(f)) return true;
  const o = f * POLICY_BYTES;
  const pol = (off: number): number => views.facPolicy[o + off];
  if ((pol(0) & 3) === 3) return true;
  const cap = pol(1);
  if (cap !== 0 && views.facPop[f] >= cap * 4) return false;
  if (pol(2) !== 0) return false;
  const arch = views.agSubkind[idx];
  const am = pol(3);
  if (am !== 0 && (arch > 7 || ((am >> arch) & 1) === 0)) return false;
  const sm = pol(4);
  if (sm !== 0 && (views.agSkill[idx] & sm) === 0) return false;
  const folk = views.folk[idx];
  const fm = pol(5);
  if (fm !== 0 && (folk > 7 || ((fm >> folk) & 1) === 0)) return false;
  return true;
}

export interface FoundCheck {
  ok: boolean; reasons: string[];
  need: { mats: number; food: number; water: number; followers: number };
  have: { mats: number; food: number; water: number; followers: number };
  /** Live followers within SOCIETY.found.followerRadiusTiles of the player. */
  followerUids: number[];
}
/** Can the player found a faction here? Costs in the wallet, enough live followers near, no active faction hub within SOCIETY.found.minSeparationTiles, a free slot, the player is not already in a faction. */
export function foundCheck(ctx: SocietyCtx, s: SocietyState, wallet: Wallet, playerUid: number): FoundCheck {
  const v = ctx.views;
  const f = SOCIETY.found;
  const need = { mats: f.mats, food: f.food, water: f.water, followers: f.minFollowers };
  const have = { mats: wallet.count('mats'), food: wallet.count('food'), water: wallet.count('water'), followers: 0 };
  const reasons: string[] = [];
  const pi = findUid(ctx, playerUid);
  if (pi < 0) return { ok: false, reasons: ['You are not in the world.'], need, have, followerUids: [] };

  if (factionOfIdx(v, pi) >= 0) reasons.push('You already belong to a faction.');
  for (const item of ['mats', 'food', 'water'] as const) {
    if (have[item] < need[item]) reasons.push(`Not enough ${item}: need ${need[item]}.`);
  }

  const followerUids: number[] = [];
  const lim = ctxLimit(ctx);
  for (const uid of new Set(s.followers)) {
    const i = indexOfUid(v, uid, lim);
    if (i < 0 || !isLiveNpc(v, i) || factionOfIdx(v, i) >= 0) continue;
    if (distTiles(v, i, pi) > f.followerRadiusTiles) continue;
    followerUids.push(uid);
  }
  have.followers = followerUids.length;
  if (have.followers < need.followers) {
    reasons.push(`Need ${need.followers} followers within ${f.followerRadiusTiles} tiles (have ${have.followers}).`);
  }

  const px = Math.floor(v.agX[pi]);
  const py = Math.floor(v.agY[pi]);
  let freeSlot = false;
  for (let g = 0; g < MAX_FACTIONS; g++) if (v.facActive[g] === 0) freeSlot = true;
  for (let g = 0; g < MAX_FACTIONS; g++) {
    if (v.facActive[g] === 0) continue;
    const dx = v.facX[g] - px;
    const dy = v.facY[g] - py;
    if (dx * dx + dy * dy < f.minSeparationTiles * f.minSeparationTiles) {
      reasons.push('Too close to another faction hub.');
      break;
    }
  }
  if (!freeSlot) reasons.push('No free faction slot.');
  return { ok: reasons.length === 0, reasons, need, have, followerUids };
}

export interface FoundSpec {
  leaderUid: number; memberUids: number[];
  /** Hub tile, window-local. */
  x: number; y: number;
  stores: { mats: number; food: number; water: number };
  ethos?: 0 | 1 | 2;
  /** Slot of a faction to start hostile toward (rel -60 both ways, war target set); null for the default neutral-friendly relations. */
  hostileTo?: number | null;
  /** Name seed; the name itself comes from factionName(slot, founded). */
}

/** Faction colour from its slot: opaque ARGB with a hashed RGB, deterministic. */
function colourFor(slot: number): number {
  const h = Math.imul(slot + 1, 0x9e3779b1) >>> 0;
  return (0xff000000 | ((h >>> 8) & 0xffffff)) >>> 0;
}

/** Writes a faction record through kernel.importFaction (level 1, ethos, colour, stores, policy all Auto, leader = leaderUid, approval 60, relations 25 to others except raiders -60), joins every member (agSocial 2, agGroup slot, folk kept, standing: leader 255 and rank 4, others 20, loyal = leaderUid), stamps the claim plane (SOCIETY.found.claimRadiusTiles, only unclaimed tiles) and sets facPop. No payment: foundFaction pays. */
export function foundFactionWith(ctx: SocietyCtx, spec: FoundSpec): { ok: boolean; slot: number; reason: string } {
  const fail = (reason: string): { ok: boolean; slot: number; reason: string } => ({ ok: false, slot: -1, reason });
  const v = ctx.views;
  const lim = ctxLimit(ctx);
  const li = indexOfUid(v, spec.leaderUid, lim);
  if (li < 0) return fail('The leader is not in the world.');

  // Members: the leader (any live human) and the listed free humans (ctrl 0, not in another society).
  const members: number[] = [];
  const seen = new Set<number>();
  const pushMember = (uid: number): void => {
    if (seen.has(uid)) return;
    seen.add(uid);
    const i = indexOfUid(v, uid, lim);
    if (!isLiveHuman(v, i)) return;
    if (uid !== spec.leaderUid && (v.ctrl[i] === CTRL_PLAYER || factionOfIdx(v, i) >= 0)) return;
    members.push(i);
  };
  pushMember(spec.leaderUid);
  for (const uid of spec.memberUids) pushMember(uid);

  let slot = -1;
  for (let g = 0; g < MAX_FACTIONS; g++) if (v.facActive[g] === 0) { slot = g; break; }
  if (slot < 0) return fail('No free faction slot.');
  const hostileTo = spec.hostileTo;
  const hostile = hostileTo !== undefined && hostileTo !== null && validFaction(hostileTo) && v.facActive[hostileTo] !== 0
    ? hostileTo : -1;

  const rec = new Uint8Array(FAC_REC_BYTES);
  const dv = new DataView(rec.buffer);
  rec[0] = 1;
  rec[1] = spec.ethos ?? 0;
  dv.setUint16(2, Math.round(clampNum(spec.x, 0, 0xffff)), true);
  dv.setUint16(4, Math.round(clampNum(spec.y, 0, 0xffff)), true);
  dv.setUint16(6, members.length, true);
  dv.setFloat32(8, spec.stores.food, true);
  dv.setFloat32(12, spec.stores.water, true);
  dv.setFloat32(16, spec.stores.mats, true);
  dv.setUint32(20, colourFor(slot), true);
  dv.setUint32(28, ctx.tick >>> 0, true);
  for (const off of [36, 40, 44, 48]) dv.setFloat32(off, 1, true);
  rec[64] = hostile >= 0 ? hostile : NO_TARGET;
  rec[67] = NO_TARGET;
  for (let j = 0; j < MAX_FACTIONS; j++) {
    if (j === slot || v.facActive[j] === 0) continue;
    let rel = 25;
    if (v.facEthos[j] === ETHOS_RAIDER) rel = -60;
    if (j === hostile) rel = -60;
    dv.setInt8(96 + j, rel);
    dv.setInt8(128 + j, rel);
  }
  // Policy record (192..223): all Auto, folk of the leader, work neutral, empty build queue.
  rec[192] = 255;
  rec[192 + 11] = NO_TARGET;
  rec[192 + 19] = v.folk[li];
  for (let k = 20; k < 28; k++) rec[192 + k] = 255;
  dv.setUint32(224, spec.leaderUid >>> 0, true);
  rec[228] = FOUND_APPROVAL;

  const imported = ctx.kernel.importFaction(rec, 0, 0);
  if (imported < 0) return fail('The kernel has no free faction slot.');
  const after = ctx.kernel.views;
  for (const i of members) {
    after.agSocial[i] = SOC_SOCIETY;
    after.agGroup[i] = imported;
    if (i === li) {
      after.standing[i] = LEADER_STANDING;
      after.rank[i] = RANK_LEADER;
      after.loyal[i] = 0;
    } else {
      after.standing[i] = MEMBER_STANDING;
      after.rank[i] = 0;
      after.loyal[i] = spec.leaderUid;
    }
  }

  const R = SOCIETY.found.claimRadiusTiles;
  for (let dy = -R; dy <= R; dy++) {
    for (let dx = -R; dx <= R; dx++) {
      if (dx * dx + dy * dy > R * R) continue;
      const nx = spec.x + dx;
      const ny = spec.y + dy;
      if (nx < 0 || ny < 0 || nx >= WINDOW_N || ny >= WINDOW_N) continue;
      const t = ny * WINDOW_N + nx;
      if (after.claim[t] !== 0) continue;
      const tt = after.tile[t];
      if (tt === T.WATER || tt === T.MOUNTAIN) continue;
      after.claim[t] = imported + 1;
    }
  }
  return { ok: true, slot: imported, reason: '' };
}

/** foundCheck, take the wallet costs, foundFactionWith (followers + the player, stores = what was paid + 4 each), clear state.followers. */
export function foundFaction(ctx: SocietyCtx, s: SocietyState, wallet: Wallet, playerUid: number, opts?: { ethos?: 0 | 1 | 2 }): { ok: boolean; slot: number; reason: string } {
  const check = foundCheck(ctx, s, wallet, playerUid);
  if (!check.ok) return { ok: false, slot: -1, reason: check.reasons.join(' ') };
  const pi = findUid(ctx, playerUid);
  const costs: [PayItem, number][] = [['mats', check.need.mats], ['food', check.need.food], ['water', check.need.water]];
  const taken: [PayItem, number][] = [];
  const refund = (): void => { for (const [item, n] of taken) wallet.give(item, n); };
  for (const [item, n] of costs) {
    if (!wallet.take(item, n)) {
      refund();
      return { ok: false, slot: -1, reason: `Not enough ${item}.` };
    }
    taken.push([item, n]);
  }
  const res = foundFactionWith(ctx, {
    leaderUid: playerUid,
    memberUids: [playerUid, ...check.followerUids],
    x: Math.floor(ctx.views.agX[pi]),
    y: Math.floor(ctx.views.agY[pi]),
    stores: {
      mats: check.need.mats + FOUND_STORE_BONUS,
      food: check.need.food + FOUND_STORE_BONUS,
      water: check.need.water + FOUND_STORE_BONUS,
    },
    ethos: opts?.ethos,
  });
  if (!res.ok) {
    refund();
    return res;
  }
  s.followers = [];
  return res;
}

export type PolicySection = 'size' | 'who' | 'recruiting' | 'work' | 'rationing' | 'stance' | 'expansion' | 'build';
/** Auto bit of each section in policy byte 0: size 1, who 2, recruiting 4, work 8, rationing 16, stance 32, expansion 64, build 128. */
export const POLICY_SECTIONS: readonly PolicySection[] = ['size', 'who', 'recruiting', 'work', 'rationing', 'stance', 'expansion', 'build'];

/** Byte offsets of the scalar policy fields in the 32 B record. */
const POLICY_FIELDS: [keyof FactionPolicy, number][] = [
  ['auto', 0], ['popCap', 1], ['recruitMode', 2], ['archetypeMask', 3], ['skillMask', 4], ['folkMask', 5],
  ['recruiter', 6], ['rationing', 7], ['serumPolicy', 8], ['warStance', 9], ['expansion', 10], ['targetSite', 11],
];

function defaultPolicyBytes(): Uint8Array {
  const b = new Uint8Array(POLICY_BYTES);
  b[0] = 255;
  b[11] = NO_TARGET;
  for (let i = 20; i < 28; i++) b[i] = 255;
  return b;
}

/** Decodes the 32 B record of faction f (layout in the roadmap Contracts; targetSite 255 = none, work has 7 entries, buildQueue 8 entries with 255 = empty). */
export function readPolicy(views: KernelViews, f: number): FactionPolicy {
  const ok = validFaction(f);
  const src = ok ? views.facPolicy : defaultPolicyBytes();
  const o = ok ? f * POLICY_BYTES : 0;
  const p = (off: number): number => src[o + off];
  return {
    auto: p(0), popCap: p(1), recruitMode: tri(p(2)), archetypeMask: p(3), skillMask: p(4), folkMask: p(5),
    recruiter: tri(p(6)), rationing: tri(p(7)), serumPolicy: tri(p(8)), warStance: tri(p(9)), expansion: tri(p(10)),
    targetSite: p(11),
    work: [12, 13, 14, 15, 16, 17, 18].map(p),
    buildQueue: [20, 21, 22, 23, 24, 25, 26, 27].map(p),
  };
}

/** Writes the fields present in patch (auto too) back to the record, clamped to bytes. Leaves bytes 19 (folk) and 28..31 alone. */
export function setPolicy(views: KernelViews, f: number, patch: Partial<FactionPolicy>): void {
  if (!validFaction(f)) return;
  const o = f * POLICY_BYTES;
  const put = (off: number, val: number): void => { views.facPolicy[o + off] = byte(val); };
  const fields = patch as unknown as Record<string, unknown>;
  for (const [key, off] of POLICY_FIELDS) {
    const val = fields[key];
    if (typeof val === 'number') put(off, val);
  }
  patch.work?.slice(0, 7).forEach((w, i) => put(12 + i, w));
  patch.buildQueue?.slice(0, 8).forEach((w, i) => put(20 + i, w));
}

export function setSectionAuto(views: KernelViews, f: number, section: PolicySection, auto: boolean): void {
  if (!validFaction(f)) return;
  const bit = 1 << POLICY_SECTIONS.indexOf(section);
  const o = f * POLICY_BYTES;
  views.facPolicy[o] = auto ? (views.facPolicy[o] | bit) & 0xff : views.facPolicy[o] & ~bit & 0xff;
}

export function isSectionAuto(views: KernelViews, f: number, section: PolicySection): boolean {
  if (!validFaction(f)) return true;
  const bit = 1 << POLICY_SECTIONS.indexOf(section);
  return (views.facPolicy[f * POLICY_BYTES] & bit) !== 0;
}

export interface OrderSpec {
  kind: number; /* ORDER_* */
  /** World tiles. */
  targetX: number; targetY: number; targetUid?: number;
  /** Explicit members (uids of live, ctrl-0 members of the faction); or bestN: the N highest-standing members, optionally of one archetype. */
  memberUids?: number[]; bestN?: { n: number; archetype?: number };
  durationTicks?: number;
}
export interface OrderInfo { slot: number; kind: number; label: string; status: number; members: number; targetX: number; targetY: number; expiresTick: number }
export const ORDER_LABELS: Record<number, string> = { 1: 'Take site', 2: 'Escort', 3: 'Clear horde', 4: 'Scout', 5: 'Guard', 6: 'Raid' };

function ordersView(v: KernelViews): DataView {
  return new DataView(v.orders.buffer, v.orders.byteOffset, v.orders.byteLength);
}

/** Gives an order to members of `faction`: finds a free order slot (status 0, 2 or 3), writes the record (status 1, expires tick + durationTicks or SOCIETY.orderDefaultTicks, tile window-local), sets views.order[idx] = slot + 1 on each member (never the player; members already in an active order are moved). false with a message if no member or no slot. */
export function giveOrder(ctx: SocietyCtx, faction: number, spec: OrderSpec): Result & { slot: number; members: number } {
  const fail = (message: string): Result & { slot: number; members: number } => ({ ok: false, message, slot: -1, members: 0 });
  const v = ctx.views;
  if (!validFaction(faction) || v.facActive[faction] === 0) return fail('No such faction.');
  if (ORDER_LABELS[spec.kind] === undefined) return fail('Unknown order.');
  const dv = ordersView(v);
  let slot = -1;
  for (let o = 0; o < ORDER_SLOTS; o++) {
    const st = dv.getUint8(o * ORDER_BYTES + 2);
    if (st === 0 || st === 2 || st === 3) { slot = o; break; }
  }
  if (slot < 0) return fail('No free order slot.');

  const lim = ctxLimit(ctx);
  const eligible = (i: number): boolean =>
    isLiveHuman(v, i) && v.agSocial[i] === SOC_SOCIETY && v.agGroup[i] === faction && v.ctrl[i] !== CTRL_PLAYER;
  const picks: number[] = [];
  if (spec.memberUids) {
    for (const uid of spec.memberUids) {
      const i = indexOfUid(v, uid, lim);
      if (i >= 0 && eligible(i) && !picks.includes(i)) picks.push(i);
    }
  } else if (spec.bestN) {
    const arch = spec.bestN.archetype;
    const pool: number[] = [];
    for (let i = 0; i < lim; i++) if (eligible(i) && (arch === undefined || v.agSubkind[i] === arch)) pool.push(i);
    pool.sort((a, b) => v.standing[b] - v.standing[a] || v.agUid[a] - v.agUid[b]);
    picks.push(...pool.slice(0, Math.max(0, Math.floor(spec.bestN.n))));
  }
  const chosen = picks.slice(0, 255);
  if (chosen.length === 0) return fail('No member can take that order.');

  for (let i = 0; i < lim; i++) if (v.order[i] === slot + 1) v.order[i] = 0;
  const base = slot * ORDER_BYTES;
  dv.setUint8(base, spec.kind & 0xff);
  dv.setUint8(base + 1, faction);
  dv.setUint8(base + 2, 1);
  dv.setUint8(base + 3, chosen.length);
  dv.setUint16(base + 4, Math.round(clampNum(spec.targetX - ctx.originX, 0, 0xffff)), true);
  dv.setUint16(base + 6, Math.round(clampNum(spec.targetY - ctx.originY, 0, 0xffff)), true);
  dv.setUint32(base + 8, (spec.targetUid ?? 0) >>> 0, true);
  dv.setUint32(base + 12, (ctx.tick + (spec.durationTicks ?? SOCIETY.orderDefaultTicks)) >>> 0, true);
  for (const i of chosen) v.order[i] = slot + 1;
  return { ok: true, message: `${ORDER_LABELS[spec.kind]} given to ${chosen.length} gnome(s).`, slot, members: chosen.length };
}

/** Orders of this faction that are active, or ended (done 2 / failed 3) and not yet cleared. */
export function listOrders(views: KernelViews, faction: number, originX: number, originY: number): OrderInfo[] {
  if (!validFaction(faction)) return [];
  const dv = ordersView(views);
  const out: OrderInfo[] = [];
  for (let o = 0; o < ORDER_SLOTS; o++) {
    const base = o * ORDER_BYTES;
    const status = dv.getUint8(base + 2);
    if (status !== 1 && status !== 2 && status !== 3) continue;
    if (dv.getUint8(base + 1) !== faction) continue;
    const kind = dv.getUint8(base);
    out.push({
      slot: o, kind, label: ORDER_LABELS[kind] ?? 'Order', status, members: dv.getUint8(base + 3),
      targetX: dv.getUint16(base + 4, true) + originX, targetY: dv.getUint16(base + 6, true) + originY,
      expiresTick: dv.getUint32(base + 12, true),
    });
  }
  return out;
}

/** Marks the order failed (status 3), frees its members. */
export function cancelOrder(views: KernelViews, slot: number, activeAgents: number): void {
  if (slot < 0 || slot >= ORDER_SLOTS) return;
  ordersView(views).setUint8(slot * ORDER_BYTES + 2, 3);
  const lim = agentLimit(views, activeAgents);
  for (let i = 0; i < lim; i++) if (views.order[i] === slot + 1) views.order[i] = 0;
}

/** Player puts stock into the faction stores (facFood / facWater / facMats; meds are not stored): standing += max(1, ceil(n / 2)) up to 255. */
export function deposit(ctx: SocietyCtx, wallet: Wallet, playerUid: number, item: PayItem, n: number): Result {
  if (item === 'meds') return { ok: false, message: 'Meds are not kept in the stores.' };
  if (!Number.isInteger(n) || n < 1) return { ok: false, message: 'Pick an amount.' };
  const v = ctx.views;
  const pi = findUid(ctx, playerUid);
  if (pi < 0) return { ok: false, message: 'You are not in the world.' };
  const f = factionOfIdx(v, pi);
  const store = storeArray(v, item);
  if (f < 0 || store === null) return { ok: false, message: 'You have no faction stores.' };
  if (wallet.count(item) < n || !wallet.take(item, n)) return { ok: false, message: `You carry less than ${n} ${item}.` };
  store[f] += n;
  v.standing[pi] = byte(v.standing[pi] + Math.max(1, Math.ceil(n / 2)));
  return { ok: true, message: `Stored ${n} ${item}.` };
}

/** Player takes from the stores beyond a ration of 3 per draw (needs rank >= 1 Trusted, or leader): standing -= 3 per unit past the ration. */
export function draw(ctx: SocietyCtx, wallet: Wallet, playerUid: number, item: Exclude<PayItem, 'meds'>, n: number): Result {
  const v = ctx.views;
  const pi = findUid(ctx, playerUid);
  if (pi < 0) return { ok: false, message: 'You are not in the world.' };
  const f = factionOfIdx(v, pi);
  const store = storeArray(v, item);
  if (f < 0 || store === null) return { ok: false, message: 'You have no faction stores.' };
  if (v.rank[pi] < 1) return { ok: false, message: 'Only Trusted members and the leader may draw from the stores.' };
  if (!Number.isInteger(n) || n < 1) return { ok: false, message: 'Pick an amount.' };
  if (Math.floor(store[f]) < n) return { ok: false, message: 'The stores do not have that much.' };
  const given = wallet.give(item, n);
  if (given <= 0) return { ok: false, message: 'Your bag is full.' };
  store[f] -= given;
  const extra = Math.max(0, given - DRAW_RATION);
  v.standing[pi] = byte(v.standing[pi] - 3 * extra);
  return { ok: true, message: `Drew ${given} ${item}.` };
}

/** Diplomacy level from FAC_REL: 0 hostile (< -20), 1 truce (-20..9), 2 neutral (10..39), 3 friendly (40+); uses the lower of the two directions. */
export function diplomacyLevel(views: KernelViews, a: number, b: number): number {
  if (!validFaction(a) || !validFaction(b)) return 0;
  const rel = Math.min(views.facRel[a * MAX_FACTIONS + b], views.facRel[b * MAX_FACTIONS + a]);
  if (rel < -20) return 0;
  if (rel < 10) return 1;
  if (rel < 40) return 2;
  return 3;
}
export const LEVEL_NAMES = ['hostile', 'truce', 'neutral', 'friendly'] as const;

/** Pays SOCIETY.tribute[level] mats (level = the level being reached, 1..3) and sets both relation directions to SOCIETY.ladder[level] + 5; reaching 1 also clears facWarTarget between them. Cannot jump levels; refuses while at war unless going to 1. */
export function improveRelations(ctx: SocietyCtx, wallet: Wallet, a: number, b: number): Result & { level: number } {
  const v = ctx.views;
  const fail = (message: string): Result & { level: number } => ({ ok: false, message, level: 0 });
  if (!validFaction(a) || !validFaction(b) || a === b) return fail('Pick two different factions.');
  if (v.facActive[a] === 0 || v.facActive[b] === 0) return fail('Both factions must exist.');
  const cur = diplomacyLevel(v, a, b);
  if (cur >= 3) return fail('Already friendly.');
  const target = cur + 1;
  const atWar = v.facWarTarget[a] === b || v.facWarTarget[b] === a;
  if (atWar && target !== 1) return fail('At war: a truce comes first.');
  // The tribute table is indexed by the level being climbed to, minus one (tribute[0] pays for level 1).
  const cost = SOCIETY.tribute[target - 1];
  if (wallet.count('mats') < cost || !wallet.take('mats', cost)) return fail(`You need ${cost} mats.`);
  const rel = SOCIETY.ladder[target] + 5;
  v.facRel[a * MAX_FACTIONS + b] = rel;
  v.facRel[b * MAX_FACTIONS + a] = rel;
  if (target === 1) {
    if (v.facWarTarget[a] === b) v.facWarTarget[a] = NO_TARGET;
    if (v.facWarTarget[b] === a) v.facWarTarget[b] = NO_TARGET;
  }
  return { ok: true, message: `Relations are now ${LEVEL_NAMES[target]}.`, level: target };
}

/** Faction folk (policy byte 19): 0 gnome, 1 goblin. */
export function factionFolk(views: KernelViews, f: number): 0 | 1 {
  if (!validFaction(f)) return 0;
  return views.facPolicy[f * POLICY_BYTES + 19] === 1 ? 1 : 0;
}

/** Slot of the faction the agent is a society member of, or -1. */
export function factionOf(views: KernelViews, uid: number): number {
  return factionOfIdx(views, indexOfUid(views, uid, agentLimit(views)));
}
