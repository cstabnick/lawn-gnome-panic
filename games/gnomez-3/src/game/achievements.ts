// GnomeZ 3's achievements, unlocked from the play loop's own events (life length, cures, herd leaders, takeovers).
import { createAchievementTracker } from '@lawn/achievements';
import type { LandUse } from '../world/landuse';

/** Takeovers at or below this hp (0..100 scale) count as a gnome on their last legs. */
const LAST_LEGS_HP = 25;

export interface Gz3Achievements {
  /** Call when the player's life reaches `daysLived` whole world days (call every frame or day change; idempotent). Unlocks gz3-day-1 at 1, gz3-day-7 at 7, gz3-day-28 at 28, and gz3-last-legs at >= 1 if the life began as a last-legs takeover. */
  lived(daysLived: number): void;
  cured(): void;                       // gz3-cure
  putDownAlpha(): void;                // gz3-alpha-down
  /** The life began by taking over a gnome with hp <= 25 (0..100 scale). */
  tookOver(hp: number): void;
  /** A new life starts: clears the per-life flags (last-legs). Unlocked achievements stay. */
  newLife(): void;
  /** The player founded a faction (gz3-found). */
  founded(): void;
  /** Gnomes recruited into the player's faction so far, in total (gz3-recruit-5 at >= 5). */
  recruited(total: number): void;
  /** The player's rank in a faction: 1 Trusted (gz3-rank-trusted), 3 Council (gz3-rank-council). */
  rank(rank: number): void;
  wonReckoning(): void;                // gz3-reckoning
  coup(): void;                        // gz3-coup
  /** Key sites held by the player's faction at once (gz3-site-first at >= 1, gz3-sites-3 at >= 3). */
  claimedSites(total: number): void;
  heldGreyGarden(): void;              // gz3-grey-garden
  goblinTruce(): void;                 // gz3-truce
  brokeAway(): void;                   // gz3-breakaway
  /** Total world days the player has skipped or watched in Watch mode (E12: gz3-watcher at >= 7, gz3-long-view at >= 28). */
  watched(totalDays: number): void;
  /** Distinct wild areas entered this session (world revamp; the wayfinder issue fills the body). */
  explored(areas: number): void;
  /** The player walked onto a piece of land (its land use). Walking onto a golf links unlocks gz3-links. */
  visitedPlace(use: LandUse): void;
  /** The player landed a combo finisher on the Hatless (gz3-finisher). */
  finisher(): void;
  /** The player pulled off a rare move (gz3-rare-move). */
  rareMove(): void;
  /** Sockets filled on one weapon: gz3-kitted when sockets > 0 and filled >= sockets. */
  kitted(filled: number, sockets: number): void;
  /** The player stopped their own bleeding with a bandage (gz3-patched-up). */
  bandaged(): void;
  /** The player lost an eye this life; with `lived` reaching one more whole day after it, unlocks gz3-one-eye. */
  lostEye(daysLived: number): void;
  /** The player pulled their own bad tooth with pliers (gz3-pliers). */
  pulledTooth(): void;
}

/** The subset of the achievement tracker this module uses (the real one satisfies it). */
export interface Gz3Tracker {
  unlock(id: string): unknown;
  increment?(id: string, n?: number): unknown;
}

export function createGz3Achievements(ui: HTMLElement, tracker?: Gz3Tracker): Gz3Achievements {
  const t: Gz3Tracker = tracker ?? createAchievementTracker({ ui });
  /** Ids already sent this session, so repeated calls do not hit storage again. */
  const sent = new Set<string>();
  let lastLegsLife = false;
  /** The day count when this life first lost an eye, or null. */
  let eyeLostDay: number | null = null;

  const unlock = (id: string): void => {
    if (sent.has(id)) return;
    sent.add(id);
    try {
      // The tracker returns a promise; a failed store write must not break the play loop.
      void Promise.resolve(t.unlock(id)).catch(() => {});
    } catch {
      // Storage may be blocked; the achievement still counts for this visit.
    }
  };

  return {
    lived(daysLived: number): void {
      if (daysLived >= 1) unlock('gz3-day-1');
      if (daysLived >= 7) unlock('gz3-day-7');
      if (daysLived >= 28) unlock('gz3-day-28');
      if (daysLived >= 1 && lastLegsLife) unlock('gz3-last-legs');
      if (eyeLostDay !== null && daysLived >= eyeLostDay + 1) unlock('gz3-one-eye');
    },
    cured(): void {
      unlock('gz3-cure');
    },
    putDownAlpha(): void {
      unlock('gz3-alpha-down');
    },
    tookOver(hp: number): void {
      lastLegsLife = hp <= LAST_LEGS_HP;
    },
    newLife(): void {
      lastLegsLife = false;
      eyeLostDay = null;
    },
    founded(): void {
      unlock('gz3-found');
    },
    recruited(total: number): void {
      if (total >= 5) unlock('gz3-recruit-5');
    },
    rank(rank: number): void {
      if (rank >= 1) unlock('gz3-rank-trusted');
      if (rank >= 3) unlock('gz3-rank-council');
    },
    wonReckoning(): void {
      unlock('gz3-reckoning');
    },
    coup(): void {
      unlock('gz3-coup');
    },
    claimedSites(total: number): void {
      if (total >= 1) unlock('gz3-site-first');
      if (total >= 3) unlock('gz3-sites-3');
    },
    heldGreyGarden(): void {
      unlock('gz3-grey-garden');
    },
    goblinTruce(): void {
      unlock('gz3-truce');
    },
    brokeAway(): void {
      unlock('gz3-breakaway');
    },
    explored(areas: number): void {
      if (areas >= 5) unlock('gz3-wayfarer');
      if (areas >= 15) unlock('gz3-far-wanderer');
    },
    visitedPlace(use: LandUse): void {
      if (use === 'golf') unlock('gz3-links');
    },
    watched(totalDays: number): void {
      if (totalDays >= 7) unlock('gz3-watcher');
      if (totalDays >= 28) unlock('gz3-long-view');
    },
    finisher(): void {
      unlock('gz3-finisher');
    },
    rareMove(): void {
      unlock('gz3-rare-move');
    },
    kitted(filled: number, sockets: number): void {
      if (sockets > 0 && filled >= sockets) unlock('gz3-kitted');
    },
    bandaged(): void {
      unlock('gz3-patched-up');
    },
    lostEye(daysLived: number): void {
      if (eyeLostDay === null) eyeLostDay = daysLived;
    },
    pulledTooth(): void {
      unlock('gz3-pliers');
    },
  };
}
