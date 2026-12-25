// Glue between the play loop and the society modules (E10): builds the BoardHost and TalkHost the UI uses over
// society.ts and politicsPlayer.ts, runs politics and site effects each kernel tick, claims sites for finished
// "take site" orders and feeds the achievements. No DOM here.
import type { KernelViews, StreamKernel } from '../sim/kernelStream';
import type { PlacedSite, SiteId } from '../game/types';
import { SOCIETY } from '../config';
import {
  ARCHETYPES, ORDER_LABELS, POLICY_SECTIONS, LEVEL_NAMES, createSocietyState, diplomacyLevel, deposit, encounter, factionFolk, factionOf,
  foundCheck, foundFaction, foundFactionWith, giveGift, giveOrder, cancelOrder, improveRelations, isSectionAuto, listOrders,
  readPolicy, recruit, recruitCandidates, setPolicy, setSectionAuto, trustOf,
  type Candidate, type Offer, type PayItem, type PolicySection, type SocietyCtx, type SocietyState, type Wallet,
} from '../game/society';
import { createDelegateState, stepDelegates } from '../game/delegate';
import { createPlayerPolitics, type PlayerPolitics } from '../game/politicsPlayer';
import { RANK, scanRoster, type PoliticsEvent } from '../politics/politics';
import { nameOfFaction, exportFactionNames, setFactionNames } from '../game/factionNames';
import { gnomeName } from '../game/spawn';
import { createSiteEffectsState, stepSiteEffects } from '../sites/siteEffects';
import { claimSite, siteOwners } from '../sites/siteState';
import { SITE_PACKS } from '../sites/packs';
import type { SpawnContext } from '../game/spawn';
import type { Gz3Achievements } from '../game/achievements';
import type { BoardHost, BoardView, TalkHost, TalkView } from '../ui/societyHost';

export interface AdapterDeps {
  kernel: StreamKernel;
  origin: () => { x: number; y: number };
  tick: () => number;
  playerUid: () => number;
  /** World tile of the player. */
  playerTile: () => { x: number; y: number };
  wallet: () => Wallet;
  sites: () => readonly PlacedSite[];
  say: (text: string, ms?: number) => void;
  ach: Pick<Gz3Achievements, 'founded' | 'recruited' | 'rank' | 'wonReckoning' | 'coup' | 'claimedSites' | 'heldGreyGarden' | 'goblinTruce' | 'brokeAway'>;
  /** The player's gnome gets old news: called with every politics event for the player's own faction. */
  onEvent?: (e: PoliticsEvent) => void;
  /** Mast reveal due: ink the map. */
  onReveal?: () => void;
  spawnCtx: () => SpawnContext;
}

export interface SocietyAdapter {
  board: BoardHost;
  talk: TalkHost;
  /** Once per kernel tick (1 Hz). */
  step(tick: number): void;
  /** Slot of the player's faction, or -1; stays the last known one while the player has none (used for the Kiln spawn). */
  myFaction(): number;
  /** Nearest NPC within talk range, or null. */
  nearest(): Candidate | null;
  state: SocietyState;
  politics: PlayerPolitics;
  /** Test hooks. */
  societyState(): { soc: SocietyState; pol: unknown; recruited: number; names: Record<string, string> };
  /** E11.7: put saved society state back. A corrupt part is ignored. */
  restoreState(s: { soc: unknown; pol: unknown; recruited: number; names?: Record<string, string> }): void;
}

const RANK_NAMES = ['Member', 'Trusted', 'Officer', 'Council', 'Leader'];
const BUILD_NAMES = ['Water works', 'Workshop', 'Clinic', 'Power', 'Tower', 'Radio', 'Greenhouse', 'Wall'];

export function createSocietyAdapter(deps: AdapterDeps): SocietyAdapter {
  const soc = createSocietyState();
  const fxState = createSiteEffectsState();
  let last = -1;
  let recruited = 0;
  const delegateState = createDelegateState();
  let rngSeed = 0x2f6e2b1;
  const delegateRng = (): number => {
    rngSeed = (Math.imul(rngSeed, 1664525) + 1013904223) >>> 0;
    return rngSeed / 4294967296;
  };
  let sitesHeld = 0;
  let nearestCache: { at: number; c: Candidate | null } = { at: -1, c: null };
  const orderSeen = new Map<number, number>(); // order slot -> last status we handled
  const views = (): KernelViews => deps.kernel.views;

  const ctx = (): SocietyCtx => {
    const o = deps.origin();
    return { views: views(), kernel: deps.kernel, originX: o.x, originY: o.y, tick: deps.tick(), activeAgents: deps.kernel.activeAgents };
  };

  const pol = createPlayerPolitics({
    foundRival: (spec) => {
      const v = views();
      let idx = -1;
      for (let i = 0; i < deps.kernel.activeAgents; i++) if (v.agUid[i] === spec.leaderUid) { idx = i; break; }
      if (idx < 0) return { ok: false, slot: -1 };
      const r = foundFactionWith(ctx(), {
        leaderUid: spec.leaderUid, memberUids: [spec.leaderUid, ...spec.memberUids.filter((u) => u !== spec.leaderUid)],
        x: Math.floor(v.agX[idx]), y: Math.floor(v.agY[idx]), stores: { mats: 2, food: 6, water: 6 }, hostileTo: spec.hostileTo,
      });
      return { ok: r.ok, slot: r.slot };
    },
  });

  const uidIdx = (uid: number): number => {
    const v = views();
    const n = Math.min(deps.kernel.activeAgents, v.agUid.length);
    for (let i = 0; i < n; i++) if (v.agUid[i] === uid) return i;
    return -1;
  };
  const nameOf = (uid: number): string => (uid ? gnomeName(uid) : 'nobody');
  const myFac = (): number => {
    const uid = deps.playerUid();
    return uid < 0 ? -1 : factionOf(views(), uid);
  };
  const facName = (slot: number): string => (slot < 0 ? 'no faction' : nameOfFaction(slot, views().facFounded[slot] >>> 0));
  const bag = (): Record<PayItem, number> => {
    const w = deps.wallet();
    return { mats: w.count('mats'), food: w.count('food'), water: w.count('water'), meds: w.count('meds') };
  };
  const siteName = (id: string): string => SITE_PACKS.find((p) => p.id === id)?.name ?? id;

  const handleEvents = (events: PoliticsEvent[]): void => {
    const uid = deps.playerUid();
    const mine = myFac();
    for (const e of events) {
      if (e.faction === mine && mine >= 0) deps.onEvent?.(e);
      if (e.uid !== uid) continue;
      if (e.kind === 'rank' && e.other !== undefined) deps.ach.rank(e.other);
      if (e.kind === 'reckoning-won') deps.ach.wonReckoning();
      if (e.kind === 'coup') deps.ach.coup();
    }
  };

  const claimFinishedOrders = (f: number): void => {
    const v = views();
    const o = deps.origin();
    for (const info of listOrders(v, f, o.x, o.y)) {
      const prev = orderSeen.get(info.slot);
      orderSeen.set(info.slot, info.status);
      if (info.status !== 2 || prev === 2 || info.kind !== 1) continue;
      let best: PlacedSite | null = null;
      let bestD = 24;
      for (const s of deps.sites()) {
        const d = Math.hypot(s.tileX - info.targetX, s.tileY - info.targetY);
        if (d < bestD) { bestD = d; best = s; }
      }
      if (best && claimSite(deps.kernel, best.id, f, o.x, o.y, best.tileX, best.tileY)) {
        deps.say(`Your squad took ${siteName(best.id)}.`, 4000);
      }
    }
  };

  const step = (tick: number): void => {
    const v = views();
    const f = myFac();
    if (f >= 0) last = f;
    guardRun(() => handleEvents(pol.step(v, tick)));
    if (f >= 0) guardRun(() => claimFinishedOrders(f));
    guardRun(() => {
      if (f < 0 || tick % 10 !== 0) return;
      const c = { ...ctx(), tick };
      for (const j of stepDelegates(c, f, delegateState, delegateRng, soc)) {
        recruited++;
        deps.say(`${nameOf(j.byUid)} recruited ${nameOf(j.uid)} for the society.`, 3500);
        deps.ach.recruited(recruited);
      }
    });
    guardRun(() => {
      const fx = stepSiteEffects(fxState, deps.spawnCtx(), tick, f, deps.sites() as PlacedSite[]);
      if (fx.reveal) deps.onReveal?.();
    });
    guardRun(() => {
      if (f < 0) return;
      const owners = siteOwners(v);
      let n = 0;
      for (const id of Object.keys(owners) as SiteId[]) if (owners[id] === f) n++;
      if (n !== sitesHeld) { sitesHeld = n; deps.ach.claimedSites(n); }
      if (owners['grey-garden'] === f) deps.ach.heldGreyGarden();
    });
  };

  // ---- Board ----
  const boardView = (): BoardView => {
    const v = views();
    const uid = deps.playerUid();
    const f = myFac();
    const tick = deps.tick();
    const w = deps.wallet();
    const auto = {} as Record<PolicySection, boolean>;
    const base: BoardView = {
      hasFaction: f >= 0, faction: null, you: null, policy: null, auto, members: [], orders: [], found: null,
      followerNames: soc.followers.map(nameOf), sites: [], buildNames: BUILD_NAMES, bag: bag(),
    };
    const owners = siteOwners(v);
    // Index = the kernel's site def index (SITE_PACKS order), so the board's target-site select can write it straight into the policy.
    base.sites = SITE_PACKS.map((pk) => {
      const s = deps.sites().find((x) => x.id === pk.id);
      const ow = owners[pk.id] ?? -1;
      return {
        id: pk.id, name: pk.name, tileX: s ? s.tileX : NaN, tileY: s ? s.tileY : NaN,
        owner: !s ? 'not in this world' : ow < 0 ? 'unclaimed' : ow === f ? 'yours' : facName(ow),
      };
    });
    if (f < 0 || uid < 0) {
      for (const sec of POLICY_SECTIONS) auto[sec] = true;
      if (uid >= 0) {
        const fc = foundCheck(ctx(), soc, w, uid);
        base.found = { ok: fc.ok, reasons: fc.reasons, need: fc.need, have: fc.have };
      }
      return base;
    }
    for (const sec of POLICY_SECTIONS) auto[sec] = isSectionAuto(v, f, sec);
    const policy = readPolicy(v, f);
    const roster = scanRoster(v).get(f) ?? [];
    const leaderUid = v.facLeader[f];
    const officers = pol.state.officers[f] ?? {};
    const roleOf = (u: number): string | null => {
      for (const r of ['recruit', 'base', 'trade', 'squad'] as const) if (officers[r] === u) return r;
      return null;
    };
    const o = deps.origin();
    const orderInfos = listOrders(v, f, o.x, o.y);
    base.members = roster.map((m) => {
      const orderSlot = v.order[m.idx];
      const oi = orderSlot > 0 ? orderInfos.find((x) => x.slot === orderSlot - 1) : undefined;
      return {
        uid: m.uid, name: nameOf(m.uid), archetype: ARCHETYPES[v.agSubkind[m.idx]] ?? 'gnome', folk: (v.folk[m.idx] === 1 ? 1 : 0) as 0 | 1,
        rank: v.rank[m.idx], rankName: RANK_NAMES[v.rank[m.idx]] ?? 'Member', standing: v.standing[m.idx],
        loyalTo: m.loyal === 0 || m.loyal === leaderUid ? 'the faction' : m.loyal === uid ? 'you' : nameOf(m.loyal),
        order: oi ? oi.label : null, officerRole: roleOf(m.uid), hp: v.agHp[m.idx], isYou: m.uid === uid, isLeader: m.uid === leaderUid,
      };
    });
    const relations: BoardView['faction'] extends infer T ? (T extends { relations: infer R } ? R : never) : never = [];
    const owned: string[] = [];
    for (const id of Object.keys(owners) as SiteId[]) if (owners[id] === f) owned.push(siteName(id));
    const atWar: string[] = [];
    for (let s = 0; s < 32; s++) {
      if (s === f || v.facActive[s] === 0) continue;
      const lvl = diplomacyLevel(v, f, s);
      const war = v.facWarTarget[f] === s || v.facWarTarget[s] === f;
      if (war) atWar.push(facName(s));
      relations.push({ slot: s, name: facName(s), folk: factionFolk(v, s), level: lvl, levelName: LEVEL_NAMES[lvl] ?? 'neutral', atWar: war });
    }
    const since = pol.state.lowApprovalSince[f];
    base.faction = {
      slot: f, name: facName(f), leaderName: nameOf(leaderUid), youLead: leaderUid === uid, pop: v.facPop[f], popCap: policy.popCap * 4,
      approval: v.facApproval[f], food: Math.floor(v.facFood[f]), water: Math.floor(v.facWater[f]), mats: Math.floor(v.facMats[f]),
      sites: owned, atWar, relations, lowApprovalHours: since === undefined ? 0 : Math.floor((tick - since) / 60),
      officers: {
        recruit: officers.recruit ? nameOf(officers.recruit) : null, base: officers.base ? nameOf(officers.base) : null,
        trade: officers.trade ? nameOf(officers.trade) : null, squad: officers.squad ? nameOf(officers.squad) : null,
      },
    };
    const loy = pol.loyalty(v, f, uid);
    const idx = uidIdx(uid);
    base.you = {
      rank: idx >= 0 ? v.rank[idx] : 0, rankName: idx >= 0 ? RANK_NAMES[v.rank[idx]] ?? 'Member' : 'Member', standing: idx >= 0 ? v.standing[idx] : 0,
      canCallReckoning: pol.canCallReckoning(v, f, uid, tick), canCoup: pol.canCoup(v, f, uid, tick), canBreakaway: pol.canBreakaway(v, f, uid),
      loyalToYou: loy.loyalToYou, loyalToLeader: loy.loyalToLeader, pledges: pol.pledge(f, {}),
    };
    base.policy = policy;
    base.orders = orderInfos.map((oi) => ({
      slot: oi.slot, kind: oi.kind, label: oi.label, members: oi.members, status: oi.status === 1 ? 'active' : oi.status === 2 ? 'done' : 'failed',
      targetX: oi.targetX, targetY: oi.targetY,
    }));
    return base;
  };

  const leaderOnly = (): { f: number; uid: number } | null => {
    const f = myFac();
    const uid = deps.playerUid();
    if (f < 0 || uid < 0 || views().facLeader[f] !== uid) return null;
    return { f, uid };
  };

  const board: BoardHost = {
    view: boardView,
    act: {
      found: () => {
        const uid = deps.playerUid();
        if (uid < 0) return 'You are not a gnome right now.';
        const fc = foundCheck(ctx(), soc, deps.wallet(), uid);
        const n = fc.followerUids.length;
        const r = foundFaction(ctx(), soc, deps.wallet(), uid);
        if (!r.ok) return r.reason || 'Cannot found a faction here.';
        recruited += n;
        deps.ach.founded();
        deps.ach.recruited(recruited);
        last = r.slot;
        return `You set the table. ${facName(r.slot)} is founded.`;
      },
      setPolicy: (patch) => {
        const l = leaderOnly();
        if (!l) return 'Only the leader sets policy.';
        setPolicy(views(), l.f, patch);
        const lost = pol.checkPledges(views(), l.f, l.uid);
        return lost > 0 ? `Policy set. Breaking a pledge cost you ${lost} standing.` : 'Policy set.';
      },
      setAuto: (section, auto) => {
        const l = leaderOnly();
        if (!l) return 'Only the leader sets policy.';
        setSectionAuto(views(), l.f, section, auto);
        return auto ? `${section}: Auto.` : `${section}: set by you.`;
      },
      giveOrder: (spec) => {
        const l = leaderOnly();
        if (!l) return 'Only the leader gives orders.';
        const t = deps.playerTile();
        const s = { ...spec };
        if (!Number.isFinite(s.targetX) || !Number.isFinite(s.targetY)) { s.targetX = Math.floor(t.x); s.targetY = Math.floor(t.y); }
        const r = giveOrder(ctx(), l.f, s);
        return r.ok ? `${ORDER_LABELS[s.kind] ?? 'Order'} given to ${r.members}.` : r.message;
      },
      cancelOrder: (slot) => {
        if (!leaderOnly()) return 'Only the leader cancels orders.';
        cancelOrder(views(), slot, deps.kernel.activeAgents);
        return 'Order called off.';
      },
      appoint: (uid, role) => {
        const l = leaderOnly();
        if (!l) return 'Only the leader names officers.';
        if (role === null) {
          for (const r of ['recruit', 'base', 'trade', 'squad'] as const) if (pol.state.officers[l.f]?.[r] === uid) return pol.dismiss(views(), l.f, l.uid, r).message;
          return 'They hold no role.';
        }
        return pol.appoint(views(), l.f, l.uid, uid, role, deps.tick()).message;
      },
      callReckoning: () => {
        const f = myFac();
        const uid = deps.playerUid();
        if (f < 0) return 'No faction.';
        const r = pol.callReckoning(views(), f, uid, deps.tick());
        handleEvents(r.events);
        return r.message;
      },
      coup: () => {
        const f = myFac();
        const uid = deps.playerUid();
        if (f < 0) return 'No faction.';
        const r = pol.coup(views(), f, uid, deps.tick());
        handleEvents(r.events);
        return r.message;
      },
      breakaway: () => {
        const f = myFac();
        const uid = deps.playerUid();
        if (f < 0) return 'No faction.';
        const w = deps.wallet();
        const c = SOCIETY.found;
        if (w.count('mats') < c.mats || w.count('food') < c.food || w.count('water') < c.water) {
          return `Founding your own needs ${c.mats} scrap, ${c.food} food and ${c.water} water in your bag.`;
        }
        const r = pol.breakaway(views(), f, uid);
        if (!r.ok) return r.message;
        w.take('mats', c.mats); w.take('food', c.food); w.take('water', c.water);
        const v = views();
        v.facMats[r.slot] += c.mats; v.facFood[r.slot] += c.food; v.facWater[r.slot] += c.water;
        deps.ach.brokeAway();
        return r.message;
      },
      pledge: (patch) => {
        const f = myFac();
        if (f < 0) return 'No faction.';
        return pol.pledge(f, patch).join(' ') || 'Pledged.';
      },
      deposit: (item, n) => {
        const uid = deps.playerUid();
        const r = deposit(ctx(), deps.wallet(), uid, item, n);
        return r.message;
      },
      improveRelations: (slot) => {
        const f = myFac();
        if (f < 0) return 'No faction.';
        const r = improveRelations(ctx(), deps.wallet(), f, slot);
        if (r.ok && r.level >= 1 && factionFolk(views(), slot) === 1) deps.ach.goblinTruce();
        return r.message;
      },
    },
  };

  // ---- Talk ----
  const candidateFor = (uid: number): Candidate | null => {
    const p = deps.playerUid();
    if (p < 0) return null;
    return recruitCandidates(ctx(), soc, p, SOCIETY.talkRadiusTiles + 4, 24).find((c) => c.uid === uid) ?? null;
  };
  const mood = (c: Candidate, hunger: number, thirst: number): string => {
    if (hunger < 30 || thirst < 30) return 'hungry and parched';
    if (c.hp < 40) return 'hurt';
    if (c.trust >= 60) return 'warm';
    if (c.trust < 20) return 'wary';
    return 'civil';
  };

  const talkView = (uid: number): TalkView | null => {
    const c = candidateFor(uid);
    const p = deps.playerUid();
    if (!c || p < 0) return null;
    const v = views();
    const mine = myFac();
    const tNote: { can: boolean; note: string } = (() => {
      if (c.faction >= 0 && c.faction !== mine) return { can: false, note: 'They follow another faction.' };
      if (c.faction >= 0 && c.faction === mine) return { can: false, note: 'They already sit at your table.' };
      if (mine < 0) return { can: c.folk === 0, note: c.folk === 0 ? 'They would follow you until you found a faction.' : 'Goblins sit only at a faction table.' };
      return { can: true, note: 'Make an offer.' };
    })();
    let goblinRelation: TalkView['goblinRelation'] = null;
    if (c.folk === 1 && c.faction >= 0 && mine >= 0) {
      const lvl = diplomacyLevel(v, mine, c.faction);
      goblinRelation = { level: lvl, levelName: LEVEL_NAMES[lvl] ?? 'neutral' };
    }
    return {
      uid: c.uid, name: c.name, archetype: ARCHETYPES[c.archetype] ?? 'gnome', folk: c.folk, factionName: c.faction >= 0 ? facName(c.faction) : null,
      sameFaction: mine >= 0 && c.faction === mine, trust: trustOf(v, soc, p, c.uid), rank: c.faction >= 0 ? v.rank[c.idx] : 0,
      rankName: c.faction >= 0 ? RANK_NAMES[v.rank[c.idx]] ?? 'Member' : 'Wanderer', mood: mood(c, v.agHunger[c.idx], v.agThirst[c.idx]),
      values: c.values, hp: c.hp, hunger: v.agHunger[c.idx], thirst: v.agThirst[c.idx], bag: bag(),
      canRecruit: tNote.can, recruitNote: tNote.note, followerCount: soc.followers.length, goblinRelation,
    };
  };

  const talk: TalkHost = {
    view: talkView,
    act: (uid) => ({
      give: (item) => {
        const r = giveGift(ctx(), soc, deps.wallet(), deps.playerUid(), uid, item);
        return { message: r.message, trust: r.trust };
      },
      encounter: (choice) => {
        const r = encounter(ctx(), soc, deps.playerUid(), uid, choice);
        return { message: r.message, trust: r.trust };
      },
      offer: (offer: Offer) => {
        const r = recruit(ctx(), soc, deps.playerUid(), uid, offer);
        if (r.ok && r.joined === 'faction') { recruited++; deps.ach.recruited(recruited); }
        return { message: r.message, joined: r.ok };
      },
    }),
  };

  function guardRun(fn: () => void): void {
    try { fn(); } catch (e) { if (!warnedOnce) { warnedOnce = true; console.warn('[society] step failed:', e); } }
  }
  let warnedOnce = false;

  return {
    board, talk, step, state: soc, politics: pol,
    myFaction: () => { const f = myFac(); return f >= 0 ? f : last; },
    nearest: () => {
      const now = deps.tick();
      const p = deps.playerUid();
      if (p < 0) return null;
      if (nearestCache.at !== now) {
        nearestCache = { at: now, c: recruitCandidates(ctx(), soc, p, SOCIETY.talkRadiusTiles, 1)[0] ?? null };
      }
      return nearestCache.c;
    },
    societyState: () => ({ soc, pol: pol.save(), recruited, names: exportFactionNames() }),
    restoreState: (s) => {
      if (!s || typeof s !== 'object') return;
      const rec = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
      const sc = s.soc;
      if (rec(sc)) {
        if (rec(sc.trust)) {
          for (const k of Object.keys(soc.trust)) delete soc.trust[Number(k)];
          for (const [k, n] of Object.entries(sc.trust)) if (typeof n === 'number' && Number.isFinite(n)) soc.trust[Number(k)] = n;
        }
        if (Array.isArray(sc.followers)) soc.followers.splice(0, soc.followers.length, ...sc.followers.filter((u): u is number => typeof u === 'number' && Number.isFinite(u)));
      }
      if (s.pol !== undefined && s.pol !== null) { try { pol.load(s.pol); } catch { /* corrupt politics: keep the fresh state */ } }
      if (typeof s.recruited === 'number' && Number.isFinite(s.recruited)) recruited = Math.max(0, Math.floor(s.recruited));
      if (rec(s.names)) setFactionNames(s.names as Record<string, string>);
    },
  };
}

