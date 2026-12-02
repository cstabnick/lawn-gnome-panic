// E26: the "Race Club" Gnomlet app, the race-mode picker: every registered track with its best time, a solo time trial
// on any of them, and online races (host a lobby, join one, start it). Pure helpers (fmtTime, trackRows) run in node.
import { registerGnomletApp, type GnomletCtx } from '../gnomlet/registry';
import { kitBtn, kitCard, kitEl, kitMsg, kitSection, NONE } from '../gnomlet/kit';
import { isStreetTrack, TRACK_IDS, TRACKS, type TrackId } from '../raceTrack/tracks';
import type { VehicleKind } from '../types';
import type { RacingStore } from './save';
import type { RaceLobby, RaceNet, RaceSession } from './types';

export const RACE_APP_ID = 'race-club';

export interface RaceAppCtx {
  session: RaceSession;
  store: RacingStore;
  net(): RaceNet | null;
  /** The ground vehicle kind the player drives now, or null on foot / in a boat or aircraft. */
  drivingKind(): VehicleKind | null;
  toast(text: string): void;
}

/** m:ss.s for a time in seconds, or "—" for none. */
export function fmtTime(s: number | null | undefined): string {
  if (s === null || s === undefined || !Number.isFinite(s) || s < 0) return NONE;
  const tenths = Math.round(s * 10);
  const m = Math.floor(tenths / 600);
  const rest = tenths - m * 600;
  return `${m}:${String(Math.floor(rest / 10)).padStart(2, '0')}.${rest % 10}`;
}

export interface TrackRow {
  id: TrackId;
  name: string;
  street: boolean;
  closed: boolean;
  laps: number;
  best: number | null;
}

/** One row per registered track: street routes first, then the rest, each in registry order. */
export function trackRows(store: Pick<RacingStore, 'data'>): TrackRow[] {
  const best = store.data().best;
  const rows: TrackRow[] = TRACK_IDS.map((id) => {
    const t = TRACKS[id];
    return { id, name: t.name, street: isStreetTrack(id), closed: t.closed, laps: t.closed ? 2 : 1, best: best[id] ?? null };
  });
  return rows.sort((a, b) => Number(b.street) - Number(a.street));
}

/** Register the Race Club Gnomlet app. */
export function registerRaceClubApp(ctx: RaceAppCtx): void {
  registerGnomletApp({
    id: RACE_APP_ID,
    label: 'Race Club',
    icon: '🏁',
    group: 'fun',
    order: 20,
    detail: () => `${Object.keys(ctx.store.data().best).length} best times`,
    badge: () => ctx.net()?.lobbies().length || null,
    open: (root: HTMLElement, tablet: GnomletCtx) => {
      const status = kitMsg();
      let done = false;

      const vehicle = (): VehicleKind => ctx.drivingKind() ?? 'lowrider';
      const finish = (why: string | null): void => {
        if (why === null) {
          done = true;
          tablet.close();
        } else {
          status.textContent = why;
        }
      };

      // Racing now: only this, with a quit.
      const racing = kitEl('div', 'gnl-list');
      racing.append(kitSection('Racing now'), kitBtn('Quit race', () => ctx.session.stop('quit')));

      // Time trial: one card per track. Its online button hosts a lobby on that track.
      const trial = kitEl('div', 'gnl-list');
      const paintTrial = (): void => {
        trial.replaceChildren(kitSection('Time trial'), kitEl('div', 'gnl-note', 'The Club drives you to the grid.'));
        const net = ctx.net();
        const canHost = !!net && net.online() && !net.mine();
        for (const row of trackRows(ctx.store)) {
          const actions: HTMLElement[] = [kitBtn('Time trial', () => finish(ctx.session.start({
            kind: 'trial', trackId: row.id, vehicle: vehicle(), laps: row.laps,
          })))];
          if (canHost && net) {
            actions.push(kitBtn('Host a race', () => {
              net.host(row.id, row.laps, vehicle());
              ctx.toast('Lobby opened.');
            }, 'ghost'));
          }
          trial.append(kitCard({
            title: `${row.name} · ${row.street ? 'Street' : 'Track'}`,
            meta: row.best === null ? ['Not tried yet'] : undefined,
            stats: [['Best', fmtTime(row.best)], ['Laps', row.laps]],
            actions,
          }));
        }
      };

      // Online race.
      const online = kitEl('div', 'gnl-list');
      const paintOnline = (): void => {
        online.replaceChildren(kitSection('Online race'));
        const net = ctx.net();
        if (!net || !net.online()) {
          online.append(kitEl('div', 'gnl-note', 'Online races need another player in your room.'));
          return;
        }
        const mine = net.mine();
        if (!mine) {
          const open = net.lobbies();
          if (open.length === 0) online.append(kitEl('div', 'gnl-note', 'No open lobbies yet. Pick a track above to host one.'));
          for (const l of open) online.append(lobbyCard(l));
          return;
        }
        const isHost = mine.hostId === net.myId();
        const enough = mine.members.length >= 2;
        const actions: HTMLElement[] = [];
        if (isHost) {
          actions.push(kitBtn(enough ? 'Start' : 'Start (needs 2 or more)', () => {
            net.go();
            finish(ctx.session.start({ kind: 'online', trackId: mine.trackId, vehicle: vehicle(), laps: mine.laps }));
          }));
          if (!enough) (actions[0] as HTMLButtonElement).disabled = true;
        }
        actions.push(kitBtn('Leave', () => net.leave(), 'ghost'));
        online.append(kitCard({
          title: `${TRACKS[mine.trackId].name} · ${mine.laps} lap${mine.laps === 1 ? '' : 's'}`,
          meta: [`In the lobby (${mine.members.length}): ${mine.members
            .map((m) => `${m.name}${m.id === mine.hostId ? ' (host)' : ''}`).join(', ')}`],
          actions,
        }));
      };
      const lobbyCard = (l: RaceLobby): HTMLElement => kitCard({
        title: `${l.hostName}'s Race`,
        meta: [`${TRACKS[l.trackId].name} · ${l.members.length} in the lobby`],
        actions: [kitBtn('Join', () => ctx.net()?.join(l.hostId))],
      });

      const footer = kitEl('div', 'gnl-note', 'Pickup races and wagers: see the bookies at the street-race meets (map: chequered flags).');

      let shown: boolean | null = null;
      let wasStarted = false;
      let netSig = '';
      const sync = (): void => {
        if (done) return;
        const active = ctx.session.active() !== null;
        if (active !== shown) {
          shown = active;
          status.textContent = '';
          netSig = '';
          root.replaceChildren(...(active ? [racing, status] : [trial, online, footer, status]));
        }
        if (active) return;
        // Joiners: when the host says go while this app is open, the race starts here.
        const net = ctx.net();
        const started = net?.started() ?? false;
        const mine = net?.mine() ?? null;
        if (started && !wasStarted && mine) {
          wasStarted = started;
          finish(ctx.session.start({ kind: 'online', trackId: mine.trackId, vehicle: vehicle(), laps: mine.laps }));
          return;
        }
        wasStarted = started;
        // Repaint only when the lobby picture changed, so a tap is never lost to a rebuild.
        const sig = JSON.stringify([net?.online() ?? false, net?.myId() ?? null, mine, net?.lobbies() ?? []]);
        if (sig === netSig) return;
        netSig = sig;
        paintTrial();
        paintOnline();
      };
      sync();
      const timer = setInterval(sync, 500);

      return () => {
        clearInterval(timer);
        root.replaceChildren();
      };
    },
  });
}
