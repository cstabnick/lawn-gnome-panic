// STUB (filled by the achievements issue). Signatures are final.
import type { SimEvent, World } from './sim/types';

export interface GameAchievements {
  /** Feed every frame's sim events; unlocks/increments from them. Never throws. */
  handle(events: readonly SimEvent[], world: World): void;
}

export function createGameAchievements(ui: HTMLElement | null): GameAchievements {
  void ui;
  return { handle() {} };
}
