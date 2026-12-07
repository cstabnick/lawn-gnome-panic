// Player politics (E10.4): hosts src/politics/politics.ts for the play session and gives the player the leadership
// actions: appoint officers, call a Reckoning, campaign (pledges), attempt a coup, break away. Pure TypeScript over
// KernelViews. Signatures fixed by the E10 orchestrator; bodies are filled by E10.4.
import type { KernelViews } from '../sim/kernelStream';
import type { FactionPolicy } from './types';
import { POLITICS, CLOCK } from '../config';
import {
  attemptCoup, breakaway as loyalistsOf, callReckoning as runCallReckoning, councilEligible, createPoliticsState,
  OFFICER_ROLES, RANK, scanRoster, stepPolitics, type Member, type PoliticsEvent, type PoliticsState,
} from '../politics/politics';

export type OfficerRole = 'recruit' | 'base' | 'trade' | 'squad';

/** Injected by main3d (it calls society.foundFactionWith). Window-local hub tile is the leader's tile. */
export interface PoliticsDeps {
  foundRival(spec: { leaderUid: number; memberUids: number[]; hostileTo: number; fromFaction: number }): { ok: boolean; slot: number };
}

export interface PlayerPolitics {
  state: PoliticsState;
  /** Call once per kernel tick (1 Hz). Runs stepPolitics on its hour boundary; processes 'coup'/'breakaway' events from NPC factions by calling deps.foundRival with breakaway(...) uids; returns every event of this tick. */
  step(views: KernelViews, tick: number): PoliticsEvent[];
  /** Leader only: puts a Trusted-or-higher member in an officer role (state.officers[faction][role] = uid; officerSince = tick). Returns a message. */
  appoint(views: KernelViews, faction: number, byUid: number, uid: number, role: OfficerRole, tick: number): { ok: boolean; message: string };
  dismiss(views: KernelViews, faction: number, byUid: number, role: OfficerRole): { ok: boolean; message: string };
  /** Can this uid call a Reckoning now, and if not why not (rank below Council, approval at or above 35, not low for a full day). */
  canCallReckoning(views: KernelViews, faction: number, uid: number, tick: number): { ok: boolean; reason: string };
  callReckoning(views: KernelViews, faction: number, uid: number, tick: number): { events: PoliticsEvent[]; message: string };
  /** Campaign: store pledges for the faction (state.pledges[faction] = patch merged). Returns the pledge text lines. */
  pledge(faction: number, patch: Partial<FactionPolicy>): string[];
  /** Breaking a pledge (policy set against it while it stands) costs the leader 20 standing; call from the policy setter. Returns the standing lost. */
  checkPledges(views: KernelViews, faction: number, leaderUid: number): number;
  /** Count of members loyal to uid, and loyal to the current leader, for the board's loyalty read. */
  loyalty(views: KernelViews, faction: number, uid: number): { loyalToYou: number; loyalToLeader: number; members: number };
  canCoup(views: KernelViews, faction: number, uid: number, tick: number): { ok: boolean; reason: string };
  /** attemptCoup; on success deps.foundRival for the old leader's loyalists (old leader's faction relations hostile). */
  coup(views: KernelViews, faction: number, uid: number, tick: number): { events: PoliticsEvent[]; message: string };
  /** Trusted or higher leaves with their loyal members: deps.foundRival with hostileTo = old faction; the leader pays nothing here (the adapter charges the wallet). */
  canBreakaway(views: KernelViews, faction: number, uid: number): { ok: boolean; reason: string; followers: number };
  breakaway(views: KernelViews, faction: number, uid: number): { ok: boolean; slot: number; message: string };
  /** Plain JSON for E11 saves. */
  save(): unknown;
  load(data: unknown): void;
}

const DAY = CLOCK.dayTicks;
const PLEDGE_BREAK_COST = 20;
const ROLE_SET: readonly string[] = OFFICER_ROLES;
const PLEDGE_LABELS: Partial<Record<keyof FactionPolicy, { name: string; values: string[] }>> = {
  warStance: { name: 'war stance', values: ['never', 'when attacked', 'always'] },
};
/** Policy record (facPolicy, 32 B per faction): byte 0 auto flags (bit 32 stance Auto, bit 1 size Auto), 9 war stance. */
const POLICY_BYTES = 32;
const POLICY_AUTO = 0;
const POLICY_WAR_STANCE = 9;
const AUTO_STANCE = 32;

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function memberOf(views: KernelViews, faction: number, uid: number): Member | undefined {
  return scanRoster(views).get(faction)?.find((m) => m.uid === uid);
}

function idxOfUid(views: KernelViews, uid: number): number {
  const n = views.agUid.length;
  for (let i = 0; i < n; i++) if (views.agUid[i] === uid) return i;
  return -1;
}

function officerRole(state: PoliticsState, faction: number, uid: number): number {
  const o = state.officers[faction];
  if (!o) return -1;
  for (let r = 0; r < OFFICER_ROLES.length; r++) if (o[OFFICER_ROLES[r]] === uid) return r;
  return -1;
}

function isOfficerAnywhere(state: PoliticsState, uid: number): boolean {
  for (const slot of Object.keys(state.officers)) if (officerRole(state, Number(slot), uid) >= 0) return true;
  return false;
}

export function createPlayerPolitics(deps: PoliticsDeps): PlayerPolitics {
  const state = createPoliticsState();
  const none: PoliticsEvent[] = [];

  /** Founds the rival faction for the old leader's loyalists. Members move only if foundRival returns ok. */
  function splitOff(views: KernelViews, faction: number, oldLeaderUid: number): { ok: boolean; slot: number; count: number } {
    if (oldLeaderUid === 0) return { ok: false, slot: -1, count: 0 };
    const memberUids = loyalistsOf(views, state, faction, oldLeaderUid);
    const res = deps.foundRival({ leaderUid: oldLeaderUid, memberUids, hostileTo: faction, fromFaction: faction });
    return { ok: res.ok, slot: res.ok ? res.slot : -1, count: memberUids.length };
  }

  function canCallReckoningNow(views: KernelViews, faction: number, uid: number, tick: number): { ok: boolean; reason: string } {
    const m = memberOf(views, faction, uid);
    if (!m) return { ok: false, reason: 'You are not a member of this faction.' };
    if (!councilEligible(state, faction, m, tick)) return { ok: false, reason: 'Only a Council member can call a Reckoning.' };
    const approval = views.facApproval[faction];
    if (approval >= POLITICS.reckoningApproval) {
      return { ok: false, reason: `Approval is ${approval}; a Reckoning needs it below ${POLITICS.reckoningApproval}.` };
    }
    const since = state.lowApprovalSince[faction];
    if (since === undefined || tick - since < POLITICS.reckoningDays * DAY) {
      return { ok: false, reason: 'Approval has not been low for a full day yet.' };
    }
    return { ok: true, reason: 'Call a Reckoning: the members vote for a new leader now.' };
  }

  const api: PlayerPolitics = {
    state,

    step(views: KernelViews, tick: number): PoliticsEvent[] {
      const events = stepPolitics(views, tick, state);
      // NPC coups: the old leader's loyalists found a rival faction. The 'breakaway' event follows its 'coup'.
      for (const ev of events) {
        if (ev.kind === 'breakaway') splitOff(views, ev.faction, ev.uid);
      }
      return events;
    },

    appoint(views: KernelViews, faction: number, byUid: number, uid: number, role: OfficerRole, tick: number): { ok: boolean; message: string } {
      if (views.facLeader[faction] !== byUid) return { ok: false, message: 'Only the leader can appoint officers.' };
      if (!ROLE_SET.includes(role)) return { ok: false, message: 'Unknown office.' };
      const m = memberOf(views, faction, uid);
      if (!m) return { ok: false, message: 'That gnome is not in this faction.' };
      if (uid === byUid) return { ok: false, message: 'The leader holds no office.' };
      if (m.standing < POLITICS.trustedStanding) {
        return { ok: false, message: `They need standing ${POLITICS.trustedStanding} to be trusted with an office.` };
      }
      const o = (state.officers[faction] ??= {});
      for (const r of OFFICER_ROLES) if (o[r] === uid) delete o[r];
      o[role] = uid;
      state.officerSince[uid] = tick;
      return { ok: true, message: `Appointed as ${role} officer.` };
    },

    dismiss(views: KernelViews, faction: number, byUid: number, role: OfficerRole): { ok: boolean; message: string } {
      if (views.facLeader[faction] !== byUid) return { ok: false, message: 'Only the leader can dismiss officers.' };
      const o = state.officers[faction];
      const uid = o?.[role];
      if (!o || uid === undefined) return { ok: false, message: `Nobody holds the ${role} office.` };
      delete o[role];
      if (!isOfficerAnywhere(state, uid)) delete state.officerSince[uid];
      return { ok: true, message: `The ${role} office is empty.` };
    },

    canCallReckoning(views: KernelViews, faction: number, uid: number, tick: number): { ok: boolean; reason: string } {
      return canCallReckoningNow(views, faction, uid, tick);
    },

    callReckoning(views: KernelViews, faction: number, uid: number, tick: number): { events: PoliticsEvent[]; message: string } {
      const check = canCallReckoningNow(views, faction, uid, tick);
      if (!check.ok) return { events: none, message: check.reason };
      const events = runCallReckoning(views, state, faction, uid, tick);
      const won = events.find((e) => e.kind === 'reckoning-won');
      const message = !won ? 'The Reckoning finds no candidate.'
        : won.uid === uid ? 'The Reckoning goes to you. You lead the faction now.'
        : 'The Reckoning is over. The members have chosen a new leader.';
      return { events, message };
    },

    pledge(faction: number, patch: Partial<FactionPolicy>): string[] {
      const merged = { ...state.pledges[faction], ...patch };
      state.pledges[faction] = merged;
      const lines: string[] = [];
      for (const key of Object.keys(patch) as (keyof FactionPolicy)[]) {
        const label = PLEDGE_LABELS[key];
        const value = patch[key];
        if (!label || typeof value !== 'number') continue;
        lines.push(`Pledge: ${label.name} ${label.values[value] ?? String(value)}.`);
      }
      return lines;
    },

    checkPledges(views: KernelViews, faction: number, leaderUid: number): number {
      const pledge = state.pledges[faction];
      if (!pledge || pledge.warStance === undefined) return 0;
      const base = faction * POLICY_BYTES;
      const stanceAuto = (views.facPolicy[base + POLICY_AUTO] & AUTO_STANCE) !== 0;
      if (stanceAuto || views.facPolicy[base + POLICY_WAR_STANCE] === pledge.warStance) return 0;
      // Broken: charged once, so the pledge field is removed.
      delete pledge.warStance;
      const idx = idxOfUid(views, leaderUid);
      if (idx < 0) return 0;
      const before = views.standing[idx];
      const after = Math.max(0, before - PLEDGE_BREAK_COST);
      views.standing[idx] = after;
      return before - after;
    },

    loyalty(views: KernelViews, faction: number, uid: number): { loyalToYou: number; loyalToLeader: number; members: number } {
      const members = scanRoster(views).get(faction) ?? [];
      const leaderUid = views.facLeader[faction];
      let loyalToYou = 0;
      let loyalToLeader = 0;
      for (const m of members) {
        if (m.uid === uid) continue;
        if (m.loyal === uid) loyalToYou++;
        if (leaderUid !== 0 && m.loyal === leaderUid) loyalToLeader++;
      }
      return { loyalToYou, loyalToLeader, members: members.length };
    },

    canCoup(views: KernelViews, faction: number, uid: number, tick: number): { ok: boolean; reason: string } {
      const m = memberOf(views, faction, uid);
      if (!m) return { ok: false, reason: 'You are not a member of this faction.' };
      if (views.facLeader[faction] === uid) return { ok: false, reason: 'You already lead this faction.' };
      const idx = idxOfUid(views, uid);
      if (idx < 0 || views.rank[idx] !== RANK.council || !councilEligible(state, faction, m, tick)) {
        return { ok: false, reason: 'Only a Council member can seize leadership.' };
      }
      const { loyalToYou, loyalToLeader } = api.loyalty(views, faction, uid);
      if (loyalToYou <= loyalToLeader) {
        return { ok: false, reason: `${loyalToYou} members follow you; the leader has ${loyalToLeader}. You need more.` };
      }
      return { ok: true, reason: `${loyalToYou} members follow you against ${loyalToLeader}.` };
    },

    coup(views: KernelViews, faction: number, uid: number, tick: number): { events: PoliticsEvent[]; message: string } {
      const check = api.canCoup(views, faction, uid, tick);
      if (!check.ok) return { events: none, message: check.reason };
      const oldLeader = views.facLeader[faction];
      const events = attemptCoup(views, state, faction, uid, tick);
      if (events.length === 0) return { events, message: 'The coup fails. The members stay loyal to the leader.' };
      const split = splitOff(views, faction, oldLeader);
      const message = split.ok && split.count > 0
        ? `You seize leadership. ${split.count} loyalists split off and found a rival faction.`
        : 'You seize leadership.';
      return { events, message };
    },

    canBreakaway(views: KernelViews, faction: number, uid: number): { ok: boolean; reason: string; followers: number } {
      const m = memberOf(views, faction, uid);
      if (!m) return { ok: false, reason: 'You are not a member of this faction.', followers: 0 };
      const followers = loyalistsOf(views, state, faction, uid).length;
      if (views.facLeader[faction] === uid) return { ok: false, reason: 'The leader cannot break away.', followers };
      const idx = idxOfUid(views, uid);
      if (idx < 0 || views.rank[idx] < RANK.trusted) {
        return { ok: false, reason: `You need standing ${POLITICS.trustedStanding} to break away.`, followers };
      }
      if (followers < 1) return { ok: false, reason: 'Nobody follows you yet.', followers };
      return { ok: true, reason: `${followers} followers would join you.`, followers };
    },

    breakaway(views: KernelViews, faction: number, uid: number): { ok: boolean; slot: number; message: string } {
      const check = api.canBreakaway(views, faction, uid);
      if (!check.ok) return { ok: false, slot: -1, message: check.reason };
      const split = splitOff(views, faction, uid);
      if (!split.ok) return { ok: false, slot: -1, message: 'The rival faction could not be founded.' };
      return { ok: true, slot: split.slot, message: `${split.count} followers break away and found a new faction.` };
    },

    save(): unknown {
      return {
        officers: state.officers, officerSince: state.officerSince,
        lowApprovalSince: state.lowApprovalSince, pledges: state.pledges,
      };
    },

    load(data: unknown): void {
      const d = isRecord(data) ? data : {};
      const fresh = createPoliticsState();
      state.officers = isRecord(d.officers) ? (d.officers as PoliticsState['officers']) : fresh.officers;
      state.officerSince = numMap(d.officerSince);
      state.lowApprovalSince = numMap(d.lowApprovalSince);
      state.pledges = isRecord(d.pledges) ? (d.pledges as PoliticsState['pledges']) : fresh.pledges;
      state.lastPop = {};
      state.grief = {};
    },
  };
  return api;
}

function numMap(v: unknown): Record<number, number> {
  const out: Record<number, number> = {};
  if (!isRecord(v)) return out;
  for (const [k, n] of Object.entries(v)) if (typeof n === 'number' && Number.isFinite(n)) out[Number(k)] = n;
  return out;
}
