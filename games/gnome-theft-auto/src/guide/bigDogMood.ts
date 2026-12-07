// Big Dog mood, read from Giant Pup's save. Read-only: this module never writes to storage.
//
// Access rule: the save lives in the browser's localStorage for the same origin. In production
// that is the only origin this reads from (see docs/roadmaps/gta-world-fill/wave2/origin.md).
// In dev servers the caller should use the neutral result instead of reading anything.

/** Save key written by Giant Pup. Keep in sync with games/giant-pup/src/config.ts (SAVE_KEY). */
const PUP_SAVE_KEY = 'giant-pup.save.v1';

export type BigDogMood = 'neutral' | 'sad' | 'happy' | 'ecstatic';

export interface BigDogState {
  mood: BigDogMood;
  /** false when there is no usable save. */
  known: boolean;
}

const NEUTRAL_UNKNOWN: BigDogState = { mood: 'neutral', known: false };

const NEED_KEYS = ['hunger', 'thirst', 'fun', 'clean', 'energy'] as const;
const DEFAULT_NEED = 70;
const DEFAULT_AFFECTION = 0;

// local on purpose: a 0..100 range with one argument, not the core 0..1 style clamp.
const clamp = (v: number): number => Math.max(0, Math.min(100, v));

/** Pure: takes the parsed JSON of a Giant Pup save and returns the dog's mood. */
export function moodFromSave(raw: unknown): BigDogState {
  if (!raw || typeof raw !== 'object') return NEUTRAL_UNKNOWN;
  const r = raw as Record<string, unknown>;

  const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  const anyUsable = NEED_KEYS.some((k) => isNum(r[k])) || isNum(r.affection);
  if (!anyUsable) return NEUTRAL_UNKNOWN;

  let needSum = 0;
  for (const k of NEED_KEYS) {
    needSum += clamp(isNum(r[k]) ? (r[k] as number) : DEFAULT_NEED);
  }
  const happiness = needSum / 500;
  const affection = clamp(isNum(r.affection) ? (r.affection as number) : DEFAULT_AFFECTION);
  const score = 0.5 * happiness + 0.5 * (affection / 100);

  let mood: BigDogMood;
  if (score >= 0.8) mood = 'ecstatic';
  else if (score >= 0.55) mood = 'happy';
  else if (score >= 0.3) mood = 'neutral';
  else mood = 'sad';

  return { mood, known: true };
}

/**
 * Reads Giant Pup's save from storage and returns the dog's mood.
 * Only calls getItem. Any failure (no storage, throwing storage, missing key, bad JSON) gives the neutral unknown state.
 */
export function readBigDogMood(storage?: Pick<Storage, 'getItem'>): BigDogState {
  try {
    const store = storage ?? (globalThis as { localStorage?: Pick<Storage, 'getItem'> }).localStorage;
    if (!store) return NEUTRAL_UNKNOWN;
    const text = store.getItem(PUP_SAVE_KEY);
    if (text === null || text === undefined) return NEUTRAL_UNKNOWN;
    return moodFromSave(JSON.parse(text));
  } catch {
    return NEUTRAL_UNKNOWN;
  }
}
