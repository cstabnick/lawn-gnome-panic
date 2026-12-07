// Delegated recruiting (E12.6): with the Recruiting policy set to officers (1) or open (2), NPC members of the player's
// faction court and recruit unaffiliated neighbours by themselves, even while the player is away. Plain functions, no DOM.
import { CLOCK, DELEGATE } from '../config';
import { addTrust, factionOfIdx, isLiveNpc, joinFaction, readPolicy, recruitAllowed, trustOf, type SocietyCtx, type SocietyState } from './society';

export interface DelegateState { lastTick: number; day: number; today: number }
export function createDelegateState(): DelegateState { return { lastTick: -1e9, day: -1, today: 0 }; }

const SOC_SOCIETY = 2;

/**
 * Once per kernel tick; acts at most every DELEGATE.everyTicks. One attempt: a recruiter (NPC member of `faction`, rank 2+
 * for officers-only, rank 1+ for open) courts the nearest-trusted unaffiliated human within DELEGATE.radiusTiles. The attempt
 * costs food from the stores and raises that NPC's trust; at DELEGATE.trustNeeded a roll of DELEGATE.chance recruits.
 * `soc` is the society state (trust memory); without it trust stays at its start value. Returns who joined this call.
 */
export function stepDelegates(ctx: SocietyCtx, faction: number, state: DelegateState, rng: () => number, soc?: SocietyState): { uid: number; byUid: number; faction: number }[] {
  const out: { uid: number; byUid: number; faction: number }[] = [];
  if (ctx.tick - state.lastTick < DELEGATE.everyTicks) return out;
  state.lastTick = ctx.tick;
  const day = Math.floor(ctx.tick / CLOCK.dayTicks);
  if (day !== state.day) { state.day = day; state.today = 0; }
  if (state.today >= DELEGATE.perDayMax) return out;

  const v = ctx.views;
  if (faction < 0 || faction >= 32 || v.facActive[faction] === 0) return out;
  const pol = readPolicy(v, faction);
  if (pol.recruiter < 1) return out;
  if (v.facFood[faction] < DELEGATE.foodCost) return out;

  const minRank = pol.recruiter === 1 ? 2 : 1;
  const n = Math.min(ctx.activeAgents, v.agUid.length);
  const recruiters: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!isLiveNpc(v, i) || v.agSocial[i] !== SOC_SOCIETY || factionOfIdx(v, i) !== faction) continue;
    if ((v.ctrl[i] !== 0 && v.ctrl[i] !== 1) || v.rank[i] < minRank) continue;
    recruiters.push(i);
  }
  if (recruiters.length === 0) return out;

  // Start from a random recruiter; the first one with someone in reach acts.
  const start = Math.floor(rng() * recruiters.length) % recruiters.length;
  const r2 = DELEGATE.radiusTiles * DELEGATE.radiusTiles;
  for (let k = 0; k < recruiters.length; k++) {
    const ri = recruiters[(start + k) % recruiters.length];
    let best = -1;
    let bestTrust = -1;
    for (let i = 0; i < n; i++) {
      if (i === ri || !isLiveNpc(v, i) || v.folk[i] === 1 || v.agSocial[i] === SOC_SOCIETY) continue;
      if (soc?.followers.includes(v.agUid[i])) continue;
      const dx = v.agX[i] - v.agX[ri], dy = v.agY[i] - v.agY[ri];
      if (dx * dx + dy * dy > r2 || !recruitAllowed(v, faction, i)) continue;
      const t = soc ? trustOf(v, soc, 0, v.agUid[i]) : trustOf(v, { trust: {}, followers: [] }, 0, v.agUid[i]);
      if (t > bestTrust) { bestTrust = t; best = i; }
    }
    if (best < 0) continue;
    // The attempt: food spent, the NPC warms to the table whether or not they sign up today.
    v.facFood[faction] -= DELEGATE.foodCost;
    const uid = v.agUid[best];
    const trust = soc ? addTrust(soc, uid, DELEGATE.trustBump) : bestTrust + DELEGATE.trustBump;
    if (trust >= DELEGATE.trustNeeded && rng() < DELEGATE.chance) {
      joinFaction(v, best, faction, v.agUid[ri]);
      if (soc) soc.trust[uid] = 100;
      state.today++;
      out.push({ uid, byUid: v.agUid[ri], faction });
    }
    return out;
  }
  return out;
}
