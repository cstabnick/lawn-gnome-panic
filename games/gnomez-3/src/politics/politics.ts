// Faction politics, host-side, every in-game hour: ranks from standing, approval, succession, Reckonings, coups,
// breakaways. The state and event shapes are the contract. All functions are pure over KernelViews and PoliticsState.
//
// Membership: an agent belongs to faction `slot` when it is a live human (agKind 1, agHp > 0), in a Society
// (agSocial 2) whose agGroup is `slot`. Loyalty: agLoyal holds the uid the agent follows (0 = its faction).
// Leader: facLeader[slot] holds a uid. Player-led: the leader has ctrl 2.
//
// Approval terms this module cannot read from views are 0: deaths/desertions and battles (no per-faction baseline is
// kept in PoliticsState). Ethos is read from the leader's pledges (state.pledges), not the policy bytes.
import type { KernelViews } from '../sim/kernelStream';
import type { FactionPolicy } from '../game/types';
import { CLOCK, POLITICS } from '../config';

export interface PoliticsState {
  officers: Record<number, { recruit?: number; base?: number; trade?: number; squad?: number }>;
  officerSince: Record<number, number>;
  lowApprovalSince: Record<number, number>;
  pledges: Record<number, Partial<FactionPolicy>>;
  /** E10.4: members per faction at the previous politics hour (for grief). */
  lastPop?: Record<number, number>;
  /** E10.4: decaying count of recent deaths and desertions per faction (approval term). */
  grief?: Record<number, number>;
  /** E12.11: tick of the last leader change (succession, NPC Reckoning or coup) per faction: a new leader gets a grace period. */
  lastChange?: Record<number, number>;
}

export type PoliticsEvent = {
  kind: 'succession' | 'reckoning-called' | 'reckoning-won' | 'coup' | 'breakaway' | 'appointed' | 'rank';
  faction: number;
  uid: number;
  other?: number;
};

export function createPoliticsState(): PoliticsState {
  return { officers: {}, officerSince: {}, lowApprovalSince: {}, pledges: {}, lastPop: {}, grief: {} };
}

/** Rank plane values (agents' rank byte). */
export const RANK = { member: 0, trusted: 1, officer: 2, council: 3, leader: 4 } as const;
/** Officer roles, in the order they are indexed in 'appointed' events (other = index). */
export const OFFICER_ROLES = ['recruit', 'base', 'trade', 'squad'] as const;

const MAX_FACTIONS = 32;
const KIND_HUMAN = 1;
const SOC_SOCIETY = 2;
const PLAYER_CTRL = 2;
const DAY = CLOCK.dayTicks;
/** Per-head units of a store (food, water) that count as neutral; 2 or more is the full +10. */
const NEUTRAL_PER_HEAD = 1;
/** NPC Council coup: chance per hour (percent) when approval is below this. */
const COUP_APPROVAL = 32;
const COUP_PERCENT = 1;
/** E12.11: after a leader change the faction runs on without an automatic Reckoning or NPC coup for this many days (a chronic low approval used to unseat a leader every day or two). */
const GRACE_DAYS = 6;
/** Below this approval, NPC members drift their loyalty to the strongest Council challenger (percent per hour each). */
const DRIFT_APPROVAL = 40;
const DRIFT_PERCENT = 6;

export interface Member {
  idx: number;
  uid: number;
  standing: number;
  age: number;
  personality: number;
  loyal: number;
  betrayals: number;
  player: boolean;
}
export type Roster = Map<number, Member[]>;

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Live members of every faction, keyed by faction slot. */
export function scanRoster(views: KernelViews): Roster {
  const roster: Roster = new Map();
  const n = views.agKind.length;
  for (let i = 0; i < n; i++) {
    if (views.agKind[i] !== KIND_HUMAN || !(views.agHp[i] > 0) || views.agSocial[i] !== SOC_SOCIETY) continue;
    const slot = views.agGroup[i];
    const uid = views.agUid[i];
    if (slot >= MAX_FACTIONS || !uid) continue;
    let list = roster.get(slot);
    if (!list) { list = []; roster.set(slot, list); }
    list.push({
      idx: i, uid, standing: views.standing[i], age: views.agAge[i], personality: views.agPersonality[i],
      loyal: views.loyal[i], betrayals: (views.agPdMem[i] >> 3) & 7, player: views.ctrl[i] === PLAYER_CTRL,
    });
  }
  return roster;
}

function roleOf(state: PoliticsState, slot: number, uid: number): number {
  const o = state.officers[slot];
  if (!o) return -1;
  for (let r = 0; r < OFFICER_ROLES.length; r++) if (o[OFFICER_ROLES[r]] === uid) return r;
  return -1;
}

function isOfficerAnywhere(state: PoliticsState, uid: number): boolean {
  for (const slot of Object.keys(state.officers)) if (roleOf(state, Number(slot), uid) >= 0) return true;
  return false;
}

export function councilEligible(state: PoliticsState, slot: number, m: Member, tick: number): boolean {
  if (m.standing < POLITICS.councilStanding || roleOf(state, slot, m.uid) < 0) return false;
  const since = state.officerSince[m.uid];
  return since !== undefined && tick - since >= POLITICS.councilOfficerDays * DAY;
}

/** Rank of a member in its faction (leader is leaderUid). */
function tierOf(state: PoliticsState, slot: number, m: Member, leaderUid: number, tick: number): number {
  if (m.uid === leaderUid) return RANK.leader;
  if (councilEligible(state, slot, m, tick)) return RANK.council;
  if (roleOf(state, slot, m.uid) >= 0) return RANK.officer;
  if (m.standing >= POLITICS.trustedStanding) return RANK.trusted;
  return RANK.member;
}

/** Highest tier, then standing, then eldest, then lowest uid. */
function pickSuccessor(state: PoliticsState, slot: number, members: Member[], tick: number): Member | undefined {
  let best: Member | undefined;
  let bestTier = -1;
  for (const m of members) {
    const t = tierOf(state, slot, m, -1, tick);
    if (!best || t > bestTier || (t === bestTier && better(m, best))) { best = m; bestTier = t; }
  }
  return best;
}

function better(a: Member, b: Member): boolean {
  if (a.standing !== b.standing) return a.standing > b.standing;
  if (a.age !== b.age) return a.age > b.age;
  return a.uid < b.uid;
}

function sitesHeld(views: KernelViews): number[] {
  const held = new Array<number>(MAX_FACTIONS).fill(0);
  const n = views.baseKind.length;
  for (let b = 0; b < n; b++) {
    if (views.baseKind[b] === 0) continue;
    const o = views.baseOwner[b];
    if (o >= 0 && o < MAX_FACTIONS) held[o]++;
  }
  return held;
}

/** Personality fit for a pledged warStance: brave 10+ is 2 (aggressive), 5..9 is 1, below 5 is 0. */
function warFit(personality: number, pledge: number): number {
  const brave = (personality >> 4) & 15;
  const expected = brave >= 10 ? 2 : brave >= 5 ? 1 : 0;
  return expected === pledge ? 1 : 0;
}

function ethosTerm(state: PoliticsState, slot: number, members: Member[]): number {
  const warStance = state.pledges[slot]?.warStance;
  if (warStance === undefined || members.length === 0) return 0;
  let fit = 0;
  for (const m of members) fit += warFit(m.personality, warStance);
  return Math.round(10 * (2 * (fit / members.length) - 1));
}

function storeTerm(perHead: number): number {
  return clamp((perHead - NEUTRAL_PER_HEAD) * 10, -10, 10);
}

/** Grief decays by GRIEF_DECAY per hour; each member lost since the last hour adds GRIEF_PER_LOSS. Tuned in E10.4 (was 0.8 and 6): a sustained loss rate of about one member every few hours now brings a Reckoning, a one-off loss does not. */
const GRIEF_DECAY = 0.95;
const GRIEF_PER_LOSS = 8;
/** Hunger/thirst term: average of the two planes; 55 is neutral, each 3 points past it is one approval point. */
const WELFARE_NEUTRAL = 55;
const WELFARE_PER_POINT = 3;
/** Cap on the summed negative welfare terms (hunger, infection, grief). */
const WELFARE_FLOOR = -45;

function updateGrief(state: PoliticsState, slot: number, pop: number): void {
  const lastPop = (state.lastPop ??= {});
  const grief = (state.grief ??= {});
  const prev = lastPop[slot] ?? pop;
  grief[slot] = (grief[slot] ?? 0) * GRIEF_DECAY + GRIEF_PER_LOSS * Math.max(0, prev - pop);
  lastPop[slot] = pop;
}

/** E10.4: hunger and thirst, infection, and grief. Planes missing from the views count as 0. */
function welfareTerm(views: KernelViews, state: PoliticsState, slot: number, members: Member[]): number {
  let hunger = 0;
  let infection = 0;
  if (members.length > 0) {
    if (views.agHunger && views.agThirst) {
      let sum = 0;
      for (const m of members) sum += (views.agHunger[m.idx] + views.agThirst[m.idx]) / 2;
      hunger = clamp((sum / members.length - WELFARE_NEUTRAL) / WELFARE_PER_POINT, -15, 5);
    }
    if (views.agInfection) {
      let sick = 0;
      for (const m of members) if (views.agInfection[m.idx] > 0) sick++;
      infection = -20 * (sick / members.length);
    }
  }
  const grief = state.grief?.[slot] ?? 0;
  const negative = Math.min(0, hunger) + infection - grief;
  return Math.max(0, hunger) + Math.max(WELFARE_FLOOR, negative);
}

/** Approval 0..100: 50 + food/water per head (+-20) + sites held (0..10) + pledge ethos match (+-10) + welfare (E10.4: hunger/thirst, infection, grief). */
export function computeApproval(views: KernelViews, state: PoliticsState, slot: number, members: Member[], sites: number): number {
  const pop = Math.max(1, members.length);
  const foodWater = clamp(storeTerm(views.facFood[slot] / pop) + storeTerm(views.facWater[slot] / pop), -20, 20);
  const sitesTerm = Math.min(10, sites * 2);
  const total = 50 + foodWater + sitesTerm + ethosTerm(state, slot, members) + welfareTerm(views, state, slot, members);
  return clamp(Math.round(total), 0, 100);
}

function voteScore(voter: Member, cand: Member, pledge: Partial<FactionPolicy> | undefined): number {
  const trust = (cand.personality >> 12) & 15;
  let s = 2 * trust + (30 * cand.standing) / 255 - 3 * cand.betrayals;
  // A pledge only exists for the player campaigning; NPC candidates score neutral (half the pledge weight).
  if (cand.player && pledge && pledge.warStance !== undefined) s += 20 * warFit(cand.personality, pledge.warStance);
  else s += 10;
  if (voter.loyal !== 0 && voter.loyal === cand.uid) s += 40;
  return s;
}

function runReckoning(views: KernelViews, state: PoliticsState, slot: number, members: Member[], caller: Member, tick: number): PoliticsEvent[] {
  const events: PoliticsEvent[] = [{ kind: 'reckoning-called', faction: slot, uid: caller.uid }];
  const candidates = members.filter((m) => councilEligible(state, slot, m, tick));
  if (candidates.length === 0) return events;
  const pledge = state.pledges[slot];
  const votes = new Map<number, number>();
  for (const voter of members) {
    let best: Member | undefined;
    let bestScore = -Infinity;
    for (const cand of candidates) {
      const sc = voteScore(voter, cand, pledge);
      if (sc > bestScore || (sc === bestScore && best && better(cand, best))) { best = cand; bestScore = sc; }
    }
    if (best) votes.set(best.uid, (votes.get(best.uid) ?? 0) + 1);
  }
  let winner: Member | undefined;
  let winVotes = -1;
  for (const cand of candidates) {
    const v = votes.get(cand.uid) ?? 0;
    if (v > winVotes || (v === winVotes && winner && better(cand, winner))) { winner = cand; winVotes = v; }
  }
  const old = views.facLeader[slot];
  if (winner) views.facLeader[slot] = winner.uid;
  events.push({ kind: 'reckoning-won', faction: slot, uid: winner ? winner.uid : old, other: old });
  delete state.lowApprovalSince[slot];
  return events;
}

/**
 * A player (or any caller) calls a Reckoning. Only a Council member may call, and only while approval is below
 * POLITICS.reckoningApproval for a full day (lowApprovalSince is set by stepPolitics). Runs the vote at once.
 */
export function callReckoning(views: KernelViews, state: PoliticsState, faction: number, callerUid: number, tick: number): PoliticsEvent[] {
  const members = scanRoster(views).get(faction) ?? [];
  const caller = members.find((m) => m.uid === callerUid);
  if (!caller || !councilEligible(state, faction, caller, tick)) return [];
  if (views.facApproval[faction] >= POLITICS.reckoningApproval || state.lowApprovalSince[faction] === undefined) return [];
  return runReckoning(views, state, faction, members, caller, tick);
}

/** Uids of the faction's live members loyal to uid (excluding uid itself). Used for coups and breakaways. */
export function breakaway(views: KernelViews, state: PoliticsState, faction: number, uid: number): number[] {
  void state;
  const members = scanRoster(views).get(faction) ?? [];
  return members.filter((m) => m.loyal === uid && m.uid !== uid).map((m) => m.uid);
}

function coupWith(views: KernelViews, state: PoliticsState, slot: number, members: Member[], cand: Member, tick: number): PoliticsEvent[] {
  const leaderUid = views.facLeader[slot];
  if (!councilEligible(state, slot, cand, tick) || cand.uid === leaderUid) return [];
  let candN = 0;
  let leadN = 0;
  for (const m of members) {
    if (m.loyal === cand.uid) candN++;
    else if (leaderUid !== 0 && m.loyal === leaderUid) leadN++;
  }
  if (candN <= leadN) return [];
  views.facLeader[slot] = cand.uid;
  // The split: the old leader's loyalists found a rival faction (see breakaway()).
  return [
    { kind: 'coup', faction: slot, uid: cand.uid, other: leaderUid },
    { kind: 'breakaway', faction: slot, uid: leaderUid, other: leadN },
  ];
}

/**
 * A Council member seizes leadership by force. Succeeds only with more members loyal to uid than loyal to the leader.
 * On success the old leader's loyalists split off: 'breakaway' carries the old leader's uid and their count, and
 * the caller founds the rival faction with breakaway(views, state, faction, oldLeaderUid).
 */
export function attemptCoup(views: KernelViews, state: PoliticsState, faction: number, uid: number, tick: number): PoliticsEvent[] {
  const members = scanRoster(views).get(faction) ?? [];
  const cand = members.find((m) => m.uid === uid);
  if (!cand) return [];
  return coupWith(views, state, faction, members, cand, tick);
}

/** Deterministic 0..2^32 hash of two integers (no Math.random). */
function hash2(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 13;
  h = Math.imul(h, 0x27d4eb2d);
  h ^= h >>> 15;
  return h >>> 0;
}

/** One politics hour. Runs only when tick is a multiple of POLITICS.approvalEveryTicks. */
export function stepPolitics(views: KernelViews, tick: number, state: PoliticsState): PoliticsEvent[] {
  if (tick % POLITICS.approvalEveryTicks !== 0) return [];
  const events: PoliticsEvent[] = [];
  const roster = scanRoster(views);
  const held = sitesHeld(views);

  for (let slot = 0; slot < MAX_FACTIONS; slot++) {
    if (views.facActive[slot] === 0) continue;
    const members = roster.get(slot) ?? [];
    updateGrief(state, slot, members.length);
    if (members.length === 0) continue;

    const inGrace = tick - ((state.lastChange ??= {})[slot] ?? -Infinity) < GRACE_DAYS * DAY;

    // 1. Succession when the leader is dead, turned or gone from the faction.
    let leaderUid = views.facLeader[slot];
    if (!members.some((m) => m.uid === leaderUid)) {
      const next = pickSuccessor(state, slot, members, tick);
      const nextUid = next ? next.uid : 0;
      views.facLeader[slot] = nextUid;
      events.push({ kind: 'succession', faction: slot, uid: nextUid, other: leaderUid });
      state.lastChange![slot] = tick;
      leaderUid = nextUid;
    }
    const leader = members.find((m) => m.uid === leaderUid);

    // 2. Officer tenure, then NPC leaders fill empty roles with the highest-standing Trusted.
    for (const m of members) {
      if (isOfficerAnywhere(state, m.uid)) {
        if (state.officerSince[m.uid] === undefined) state.officerSince[m.uid] = tick;
      } else {
        delete state.officerSince[m.uid];
      }
    }
    if (leader && !leader.player) {
      const o = (state.officers[slot] ??= {});
      OFFICER_ROLES.forEach((role, r) => {
        const cur = o[role];
        if (cur !== undefined && members.some((m) => m.uid === cur) && cur !== leaderUid) return;
        const pool = members.filter((m) => m.uid !== leaderUid && m.standing >= POLITICS.trustedStanding && roleOf(state, slot, m.uid) < 0);
        pool.sort((a, b) => (better(a, b) ? -1 : better(b, a) ? 1 : 0));
        const pick = pool[0];
        if (!pick) { delete o[role]; return; }
        o[role] = pick.uid;
        state.officerSince[pick.uid] = tick;
        events.push({ kind: 'appointed', faction: slot, uid: pick.uid, other: r });
      });
    }

    // 3. Ranks (written to the rank plane; a change emits 'rank' with other = new rank).
    for (const m of members) {
      const r = tierOf(state, slot, m, leaderUid, tick);
      if (views.rank[m.idx] !== r) {
        views.rank[m.idx] = r;
        events.push({ kind: 'rank', faction: slot, uid: m.uid, other: r });
      }
    }

    // 4. Approval, then Reckoning timing.
    const approval = computeApproval(views, state, slot, members, held[slot]);
    views.facApproval[slot] = approval;
    if (approval < POLITICS.reckoningApproval) {
      const since = state.lowApprovalSince[slot];
      if (since === undefined) {
        state.lowApprovalSince[slot] = tick;
      } else if (tick - since >= POLITICS.reckoningDays * DAY && !inGrace) {
        const callers = members.filter((m) => councilEligible(state, slot, m, tick)).sort((a, b) => (better(a, b) ? -1 : better(b, a) ? 1 : 0));
        if (callers[0]) { events.push(...runReckoning(views, state, slot, members, callers[0], tick)); state.lastChange![slot] = tick; }
      }
    } else {
      delete state.lowApprovalSince[slot];
    }

    // 4b. Unhappy NPC members drift their loyalty toward the highest-standing Council challenger (so a coup can have more loyalists than the leader).
    if (approval < DRIFT_APPROVAL) {
      let challenger: Member | undefined;
      for (const m of members) {
        if (m.uid === views.facLeader[slot] || m.player || !councilEligible(state, slot, m, tick)) continue;
        if (!challenger || better(m, challenger)) challenger = m;
      }
      if (challenger) {
        for (const m of members) {
          if (m.player || m.uid === challenger.uid || m.uid === views.facLeader[slot]) continue;
          if (m.loyal === challenger.uid || hash2(tick, m.uid ^ 0x51ed) % 100 >= DRIFT_PERCENT) continue;
          views.loyal[m.idx] = challenger.uid;
          m.loyal = challenger.uid;
        }
      }
    }

    // 5. NPC Council members may attempt a coup when approval is very low (deterministic roll, one try per faction).
    if (approval < COUP_APPROVAL && !inGrace) {
      const cands = members.filter((m) => !m.player && m.uid !== views.facLeader[slot]).sort((a, b) => a.uid - b.uid);
      for (const cand of cands) {
        if (hash2(tick, cand.uid) % 100 >= COUP_PERCENT) continue;
        if (!councilEligible(state, slot, cand, tick)) continue;
        const coup = coupWith(views, state, slot, members, cand, tick);
        events.push(...coup);
        if (coup.length > 0) state.lastChange![slot] = tick;
        break;
      }
    }
  }
  return events;
}
