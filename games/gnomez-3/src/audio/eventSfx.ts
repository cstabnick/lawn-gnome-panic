// Forked from games/dayg/src/audio/eventSfx.ts (E7.1, written by the orchestrator); keep in step by hand.
// Game events to short world sounds: a table, so the mapping and the cooldowns are data. Pure.
import type { AudioEventKind } from './types';

export type EventSound = 'loot' | 'eat' | 'drink' | 'light' | 'bite' | 'hurt' | 'gunshot';

export interface EventRule { sound: EventSound; cooldown: number }

/** Events not listed here have their own path in index.ts (step, swing, hit) or are stingers in the music (dusk, dawn, ...). */
export const EVENT_SOUNDS: Partial<Record<AudioEventKind, EventRule>> = {
  loot: { sound: 'loot', cooldown: 0.3 },
  eat: { sound: 'eat', cooldown: 0.5 },
  drink: { sound: 'drink', cooldown: 0.5 },
  torch: { sound: 'light', cooldown: 1 },
  brazier: { sound: 'light', cooldown: 1 },
  candle: { sound: 'light', cooldown: 1 },
  bite: { sound: 'bite', cooldown: 0.4 },
  hurt: { sound: 'hurt', cooldown: 0.4 },
  gunshot: { sound: 'gunshot', cooldown: 0.1 },
};
