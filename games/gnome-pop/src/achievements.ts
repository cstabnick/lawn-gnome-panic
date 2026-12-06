// Gnome Pop achievements: unlocked from the sim's events. Catalog entries live in packages/achievements.
import { createAchievementTracker } from '@lawn/achievements';
import type { SimEvent, World } from './sim/types';

export interface GameAchievements {
  /** Feed every frame's sim events; unlocks/increments from them. Never throws. */
  handle(events: readonly SimEvent[], world: World): void;
}

const POPPER_FLUSH_MS = 2000;

export function createGameAchievements(ui: HTMLElement | null): GameAchievements {
  // The game comes from each AchievementDef (catalog.ts), so the tracker only needs the toast parent.
  const tracker = createAchievementTracker({ ui });

  let leakedEarly = false;
  let popAccum = 0;
  let lastPopperFlushMs = 0;

  // Fire-and-forget: a failed store write must never reach the game loop.
  const run = (p: Promise<unknown>): void => {
    p.catch(() => {});
  };

  const flushPops = (force: boolean): void => {
    if (popAccum <= 0) return;
    const now = Date.now();
    if (!force && now - lastPopperFlushMs < POPPER_FLUSH_MS) return;
    const n = popAccum;
    popAccum = 0;
    lastPopperFlushMs = now;
    run(tracker.increment('gnome-pop-popper', n));
  };

  return {
    handle(events, world) {
      try {
        for (const e of events) {
          switch (e.type) {
            case 'waveStart':
              if (e.wave === 1) leakedEarly = false;
              break;
            case 'leak':
              if (world.wave <= 10) leakedEarly = true;
              break;
            case 'waveEnd':
              if (e.wave === 1) run(tracker.unlock('gnome-pop-first-wave'));
              if (e.wave === 10 && !leakedEarly) run(tracker.unlock('gnome-pop-clean-ten'));
              break;
            case 'pop':
              popAccum += 1;
              if (e.tier === 6) run(tracker.unlock('gnome-pop-big-float'));
              break;
            case 'upgrade':
              if (e.level === 2) run(tracker.unlock('gnome-pop-max-gnome'));
              break;
            case 'won':
              flushPops(true);
              run(tracker.unlock('gnome-pop-win'));
              break;
            case 'lost':
              flushPops(true);
              break;
          }
        }
        flushPops(false);
      } catch {
        // Achievements must never break the game.
      }
    },
  };
}
