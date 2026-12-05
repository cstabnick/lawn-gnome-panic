// E26 race modes: pickup races at the meets (rivals + a wager), solo time trials (best time + ghost) and online races
// (other players via RaceNet), all run on the quest race runner (quests/objectivesRace.ts raceRun with RaceRunOpts).
import { raceRun, type RaceEvent, type RaceRunOpts, type RaceTick } from '../quests/objectivesRace';
import type { QuestDeps, RaceRival, Run } from '../quests/types';
import { isStreetTrack, trackById } from '../raceTrack/tracks';
import type { Blip, Vehicle } from '../types';
import { createGhostRecorder, ghostTimeAtGate, loadGhost, saveGhost } from './ghost';
import { createGhostView, type GhostView } from './ghostView';
import type { RacingStore } from './save';
import type { StakeCap } from './stakeCap';
import type { RaceModeStart, RaceNet, RaceResult, RaceSession } from './types';

export interface RaceSessionDeps {
  /** What a quest race gets (scene, world, hud, player, vehicles, watch, traffic, economy, atmosphere...). */
  quest: QuestDeps;
  /** Put the player in the driver's seat of v at once (app.ts, no walk-up). */
  seat(v: Vehicle): void;
  store: RacingStore;
  /** True while a quest step runs that owns the player (a quest race, a chase...): modes refuse to start then. */
  questBusy(): boolean;
  /** The online race link, or null offline. */
  net(): RaceNet | null;
  /** Add to a counting achievement. */
  increment(id: string, by?: number): void;
  /** R2-FX06 (D66): the top-stake cap (index.ts). Absent: no cap (tests, old callers). */
  stakeCap?: StakeCap;
  /** The in-game day number now (index.ts: gameDay of its game clock). Needed with stakeCap. */
  day?(): number;
}

/**
 * The bookie's cut and the stake field (FX18). A win pays back WIN_MULT x the stake (net +0.8x, not +1x); a friendly
 * (0 stake) win pays a small purse so a free race is still worth finishing. A bigger stake brings faster rivals:
 * `bigStake` and up: the roster's `bigCount` fastest by pace only, pace x`bigPace`, grip x`bigGrip`; `midStake` and up
 * (below bigStake): the whole roster at pace x`midPace`; under that, the roster as given.
 */
export const STAKE_FIELD = {
  winMult: 1.8,
  purse: 15,
  midStake: 100,
  midPace: 1.03,
  bigStake: 250,
  bigCount: 2,
  bigPace: 1.06,
  bigGrip: 1.03,
} as const;

/** Acorns paid back for a pickup race: 1.8x the wager on a win (the purse when it was free), nothing otherwise. */
export function pickupPayout(wager: number, place: number): number {
  if (place !== 1) return 0;
  return wager > 0 ? Math.round(STAKE_FIELD.winMult * wager) : STAKE_FIELD.purse;
}

/** The rivals a stake brings from the meet's roster (see STAKE_FIELD). Pure: the roster is not changed. */
export function rivalsForStake(roster: readonly RaceRival[], wager: number): RaceRival[] {
  const F = STAKE_FIELD;
  if (wager >= F.bigStake) {
    return [...roster]
      .sort((a, b) => b.pace - a.pace)
      .slice(0, F.bigCount)
      .map((r) => ({ ...r, pace: r.pace * F.bigPace, grip: r.grip * F.bigGrip }));
  }
  if (wager >= F.midStake) return roster.map((r) => ({ ...r, pace: r.pace * F.midPace }));
  return roster.map((r) => ({ ...r }));
}

/** The time-trial HUD pill: `BEST 1:02.3 · GHOST −0.8` (green ahead, red behind). No best yet: `BEST --`; no gap: no ghost part. */
export function trialPill(best: number | undefined, gap: number | null): string {
  let html = `BEST ${best === undefined ? '--' : fmtTime(best)}`;
  if (gap !== null) {
    const rounded = Math.round(gap * 10) / 10;
    const text = rounded < 0 ? `−${(-rounded).toFixed(1)}` : `+${rounded.toFixed(1)}`;
    const color = gap < 0 ? '#7ddc7d' : '#ff7a7a';
    html += ` · GHOST <span style="color:${color}">${text}</span>`;
  }
  return html;
}

function fmtTime(t: number): string {
  const s = (t % 60).toFixed(1).padStart(4, '0');
  return `${Math.floor(t / 60)}:${s}`;
}

/** "1. Name 1:02.3, Other DNF": finished racers by time first, the rest after. */
export function standingsText(rows: { name: string; time: number | null }[]): string {
  const done = rows.filter((r) => r.time !== null).sort((a, b) => (a.time as number) - (b.time as number));
  const rest = rows.filter((r) => r.time === null);
  return [
    ...done.map((r, i) => `${i + 1}. ${r.name} ${fmtTime(r.time as number)}`),
    ...rest.map((r) => `${r.name} DNF`),
  ].join(', ');
}

const WRAP_MAX = 45;

export function createRaceSession(deps: RaceSessionDeps): RaceSession {
  let current: RaceModeStart | null = null;
  let run: Run | null = null;
  let ghostView: GhostView | null = null;
  let last: RaceResult | null = null;
  let resolved = false;
  let staked = 0;
  let lightsOut = false;
  // The meet of the pickup race running now (for the top-stake cap, taken at lights out).
  let runMeet: RaceModeStart['meetId'] | undefined;
  // Online wrap-up after my own finish.
  let wrapT = -1;
  let wrapTime = 0;
  let wrapNet: RaceNet | null = null;
  let myDist = 0;

  const toast = (t: string): void => deps.quest.hud.toast(t, 3500);

  function endRun(): void {
    try { run?.cleanup(); } catch { /* ignore */ }
    run = null;
    runMeet = undefined;
    ghostView?.dispose();
    ghostView = null;
    deps.quest.watch?.setCap?.(null);
    current = null;
    wrapT = -1;
    wrapNet = null;
  }

  function wrapRows(net: RaceNet): { name: string; time: number | null; over: boolean }[] {
    const me = net.mine()?.members.find((m) => m.id === net.myId());
    const rows = [{ name: me?.name ?? 'You', time: wrapTime as number | null, over: true }];
    for (const r of net.racers()) rows.push({ name: r.name, time: r.finishedAt, over: r.finishedAt !== null || r.dnf });
    return rows;
  }

  function finishWrap(): void {
    const net = wrapNet;
    if (net) {
      toast(standingsText(wrapRows(net)));
      net.leave();
    }
    endRun();
  }

  function start(s: RaceModeStart): string | null {
    if (current) return 'A race is already on.';
    if (deps.questBusy()) return 'Finish what you are doing first.';
    const q = deps.quest;
    if (q.cutscene.active) return 'Not now.';
    if (!q.player || !q.vehicles || q.player.health <= 0) return 'You are in no state to race.';
    const wager = s.kind === 'pickup' ? s.wager ?? 0 : 0;
    const net = s.kind === 'online' ? deps.net() : null;
    if (s.kind === 'pickup') {
      if (!s.rivals || s.rivals.length === 0) return 'Nobody here to race.';
      if (wager > 0 && (!q.economy || q.economy.state().acorns < wager)) return 'You cannot cover that wager.';
      if (s.meetId && deps.stakeCap && !deps.stakeCap.allowed(s.meetId, wager, deps.day?.() ?? 0)) {
        return 'The big stake is spoken for until tomorrow.';
      }
    }
    if (s.kind === 'online') {
      if (!net || !net.online()) return 'You need to be online to race others.';
      if (!net.mine()) return 'Join or host a lobby first.';
    }

    const trackId = s.trackId;
    const track = trackById(trackId);
    const kind = s.kind;
    const wasUntimed = deps.store.data().best[trackId] === undefined;
    const rec = kind === 'trial' ? createGhostRecorder() : null;
    const stored = kind === 'trial' ? loadGhost(trackId) : null;
    const ghost = stored && stored.vehicle === s.vehicle ? stored : null;

    if (wager > 0) {
      if (!q.economy?.spend(wager, 'Street race stake')) return 'You cannot cover that wager.';
      staked = wager;
    } else staked = 0;
    lightsOut = false;
    resolved = false;
    last = null;

    const obj = {
      kind: 'race' as const,
      text: kind === 'trial' ? `Time trial: ${track.name}` : track.name,
      raceId: 'mode-' + kind,
      trackId,
      vehicle: s.vehicle,
      laps: s.laps,
      rivals: kind === 'pickup' ? rivalsForStake(s.rivals ?? [], wager) : [...(s.rivals ?? [])],
      mustPlace: 1,
      hint: track.name,
    };

    const onEvent = (e: RaceEvent): void => {
      if (e.type === 'go') {
        lightsOut = true;
        // The stake is really taken now (a stop before this refunds it): the meet's top-stake day is used up.
        if (kind === 'pickup' && runMeet) deps.stakeCap?.use(runMeet, wager, deps.day?.() ?? 0);
        return;
      }
      if (resolved) return;
      if (e.type === 'abandon') {
        resolved = true;
        last = { kind, trackId, time: null, place: 0, of: obj.rivals.length + 1, best: false, won: 0 };
        if (net) net.progress({ dist: myDist, finishedAt: null, dnf: true });
        return;
      }
      if (e.type !== 'finish') return;
      resolved = true;
      const { best } = deps.store.recordFinish(trackId, e.t);
      let won = 0;
      if (kind === 'pickup') {
        won = pickupPayout(wager, e.place);
        if (won > 0) {
          q.economy?.earn(won, wager > 0 ? 'Street race winnings' : 'Street race purse');
          deps.store.notePickupWin(Math.max(0, won - wager));
          if (wager > 0) deps.increment('gta-street-wager', wager);
        }
      } else if (kind === 'trial') {
        if (best && rec) saveGhost(rec.finish(trackId, s.vehicle, e.t));
        if (isStreetTrack(trackId) && wasUntimed) deps.increment('gta-time-trial', 1);
      } else if (net) {
        net.progress({ dist: myDist, finishedAt: e.t, dnf: false });
        if (e.place === 1 && (net.mine()?.members.length ?? 1) > 1) {
          deps.store.noteOnlineWin();
          q.unlock('gta-online-race');
        }
        wrapT = 0;
        wrapTime = e.t;
        wrapNet = net;
      }
      last = { kind, trackId, time: e.t, place: e.place, of: e.of, best, won };
    };

    // Trial HUD: the gap to the ghost at the last gate passed (race time there minus the ghost's), BEST from the store.
    let ghostGap: number | null = null;
    let nextCross = 0;
    let lastGhostT = 0;
    const crossings: { d: number; x: number; z: number }[] = [];
    if (kind === 'trial' && ghost) {
      const L = track.length();
      const lapCount = track.closed ? Math.max(1, s.laps) : 1;
      const total = track.closed ? lapCount * L : track.finishS() - track.startS();
      for (let lap = 0; lap < lapCount; lap++) {
        for (const g of track.gates()) {
          const rel = track.closed ? (((g.s - track.startS()) % L) + L) % L : g.s - track.startS();
          const d = rel + lap * L;
          if (d > 1 && d < total - 1) crossings.push({ d, x: g.x, z: g.z });
        }
      }
      crossings.sort((a, b) => a.d - b.d);
    }

    const opts: RaceRunOpts = {
      seat: deps.seat,
      pill: kind === 'trial' ? () => trialPill(deps.store.data().best[trackId], ghostGap) : undefined,
      anyPlace: true,
      noPodium: true,
      endOnAbandon: true,
      onEvent,
      onTick: (t: RaceTick) => {
        myDist = t.dist;
        if (rec && t.phase === 'racing') rec.sample(t.t, t.x, t.y, t.z, t.yaw);
        ghostView?.update(t.phase === 'racing' ? t.t : 0);
        if (ghost && t.phase === 'racing') {
          while (nextCross < crossings.length && t.dist >= crossings[nextCross].d) {
            const gt = ghostTimeAtGate(ghost, crossings[nextCross], lastGhostT);
            if (gt !== null) {
              ghostGap = t.t - gt;
              lastGhostT = gt;
            }
            nextCross++;
          }
        }
        if (net && !resolved && t.phase === 'racing') net.progress({ dist: t.dist, finishedAt: null, dnf: false });
      },
    };
    if (net) {
      const lobby = net.mine();
      opts.slot = Math.max(0, lobby?.members.findIndex((m) => m.id === net.myId()) ?? 0);
      opts.canStart = () => net.started();
      opts.others = () => net.racers().map((r) => ({ id: String(r.id), name: r.name, dist: r.dist, finishedAt: r.finishedAt }));
    }

    current = s;
    runMeet = kind === 'pickup' ? s.meetId : undefined;
    q.watch?.setCap?.(kind === 'pickup' ? 1 : 0);
    try {
      run = raceRun(obj, q, () => undefined, toast, opts);
    } catch (err) {
      if (staked > 0) q.economy?.earn(staked, 'Street race stake refunded');
      staked = 0;
      endRun();
      return String(err instanceof Error ? err.message : err);
    }
    if (ghost) ghostView = createGhostView(q.scene, ghost);
    return null;
  }

  function update(dt: number): void {
    if (!run || !current) return;
    if (wrapT >= 0) {
      wrapT += dt;
      const net = wrapNet;
      if (!net || wrapRows(net).every((r) => r.over) || wrapT >= WRAP_MAX) finishWrap();
      return;
    }
    const p = deps.quest.player;
    if (p) run.update(dt, p.x, p.z);
    if (!run.done() || wrapT >= 0) return;
    if (!resolved) {
      last = { kind: current.kind, trackId: current.trackId, time: null, place: 0, of: 0, best: false, won: 0 };
      if (current.kind === 'online') deps.net()?.leave();
    }
    endRun();
  }

  function stop(why?: string): void {
    if (!current) return;
    const s = current;
    if (s.kind === 'online') {
      const net = wrapNet ?? deps.net();
      if (net && wrapT < 0 && !resolved) net.progress({ dist: myDist, finishedAt: null, dnf: true });
      net?.leave();
    }
    if (s.kind === 'pickup' && staked > 0 && !lightsOut) deps.quest.economy?.earn(staked, 'Street race stake refunded');
    if (why) toast(why);
    endRun();
  }

  return {
    active: () => current,
    start,
    stop,
    update,
    blips: (): Blip[] => (run ? run.blips() : []),
    lastResult: () => last,
  };
}
