// GnomeZ 3's achievements, unlocked from the play loop's own events (life length, cures, herd leaders, takeovers).
import { createAchievementTracker } from '@lawn/achievements';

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
    },
  };
}
