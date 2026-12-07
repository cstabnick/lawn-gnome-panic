import { flag } from '../core/flags';
// Has a quest been finished in this browser? (FX14: the world answers the player: the Anthill's door after the rent,
// the Impound's tape after m42.) Reads the quest save (quests/quests.ts SAVE_KEY) at most once a second; no import of
// the quest runtime (it imports the campus). `?questdone=a,b` forces ids on for screenshots and checks.

/** quests/quests.ts SAVE_KEY (questFlags.test.ts keeps them equal). */
export const QUEST_SAVE_KEY = 'gta-quests-v1';
const RECHECK_S = 1;

let cache: Record<string, { state?: string; step?: number }> = {};
let readAt = -Infinity;
let forced: Set<string> | null = null;

function forcedIds(): Set<string> {
  if (forced) return forced;
  forced = new Set();
  try {
    const raw = flag('questdone', { doc: 'Dev hook: comma list of quest ids to mark done (screenshots, smoke tests).', kind: 'dev' }) ?? '';
    for (const s of raw.split(',')) if (s.trim()) forced.add(s.trim());
  } catch { /* no location (tests) */ }
  return forced;
}

function now(): number {
  return typeof performance !== 'undefined' ? performance.now() / 1000 : Date.now() / 1000;
}

function saves(): Record<string, { state?: string; step?: number }> {
  const t = now();
  if (t - readAt >= RECHECK_S) {
    readAt = t;
    try {
      cache = JSON.parse(localStorage.getItem(QUEST_SAVE_KEY) ?? '{}') as Record<string, { state?: string }>;
    } catch {
      cache = {};
    }
  }
  return cache;
}

/** True when quest `id` is done (state 'done' in the save) or forced with `?questdone=`. Cheap: call it every frame. */
export function questDone(id: string): boolean {
  if (forcedIds().has(id)) return true;
  return saves()[id]?.state === 'done';
}

/** The objective index quest `id` is on while it is active (0 = first objective), else null. */
export function questStep(id: string): number | null {
  const s = saves()[id] as { state?: string; step?: number } | undefined;
  return s?.state === 'active' ? s.step ?? 0 : null;
}

/** Tests: forget the cached save and the forced ids. */
export function resetQuestFlags(): void {
  cache = {};
  readAt = -Infinity;
  forced = null;
}
