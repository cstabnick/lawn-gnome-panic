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

  return {
    onEvent(e: GameEvent, world: World): void {
      void world;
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
