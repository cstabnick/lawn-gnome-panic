// Achievement wiring for Metal Gnome: unlocks trophies from game events and stage results.
import { createAchievementTracker } from '@lawn/achievements';
import type { GameEvent, World } from './types';

export interface Trophies {
  onEvent(e: GameEvent, world: World): void;
  stageCleared(world: World): void;
  gameCleared(totals: { alerts: number }): void;
}

export function createTrophies(ui: HTMLElement): Trophies {
  const tracker = createAchievementTracker({ ui });

  const run = (fn: () => Promise<unknown>): void => {
    try {
      void fn().catch(() => {});
    } catch {
      // Achievements must never break the game.
    }
  };

  /** Set when the player hides during an alert or evasion; unlocks 'Nobody Home' if still hidden when sneaking resumes. */
  let hidDuringAlert = false;

  return {
    onEvent(e: GameEvent, world: World): void {
      if (e.type === 'hide') hidDuringAlert = world.phase !== 'sneaking';
      else if (e.type === 'unhide' || e.type === 'found') hidDuringAlert = false;
      else if (e.type === 'sneaking' && hidDuringAlert && world.player.pose === 'hidden') {
        hidDuringAlert = false;
        run(() => tracker.unlock('hedge-protocol-pot'));
      }
      if (e.type === 'ornamentDodge') run(() => tracker.increment('hedge-protocol-ornament'));
      else if (e.type === 'bonk') run(() => tracker.increment('hedge-protocol-bonk'));
      else if (e.type === 'bossDown') run(() => tracker.unlock('hedge-protocol-lawnstrider'));
    },
    stageCleared(world: World): void {
      try {
        if (world.stats.alerts === 0) run(() => tracker.unlock('hedge-protocol-ghost'));
      } catch {
        // Achievements must never break the game.
      }
    },
    gameCleared(totals: { alerts: number }): void {
      if (totals.alerts === 0) run(() => tracker.unlock('hedge-protocol-perfect'));
    },
  };
}
