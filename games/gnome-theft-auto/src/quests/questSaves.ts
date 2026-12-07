// Quest save storage: the localStorage quest save (SAVE_KEY), its load/store, the summary line, and the waiting-hint
// memory. Moved verbatim from quests.ts (no behaviour change).
import { migrateFinaleSave, parseSavesJson } from './questSave';
import { TESSIE } from '../config';
import type { QuestSave } from './types';

export const SAVE_KEY = 'gta-quests-v1';

export function summarizeQuestSaves(text: string): string {
  const s = parseSavesJson(text);
  const done = Object.entries(s).filter(([id, v]) => id !== TESSIE.unlockKey && v.state === 'done').length;
  return `${done} quest${done === 1 ? '' : 's'} done`;
}

// ---- Local Save ------------------------------------------------------------------------------------------------------
export function loadSaves(): Record<string, QuestSave> {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    const saves = parseSavesJson(raw);
    // E22: a save from before the finale was split into parts resumes in the right part.
    if (migrateFinaleSave(saves)) storeSaves(saves);
    return saves;
  } catch {
    return {};
  }
}
export function storeSaves(s: Record<string, QuestSave>): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(s));
  } catch {
    /* private window or blocked storage: progress just is not remembered */
  }
}

/** The id of the last contract the waiting-hint toast announced, so a new one is toasted once, not on every load. */
const HINT_KEY = 'gta-hinted-contract';
export function hintedId(): string | null {
  try {
    return localStorage.getItem(HINT_KEY);
  } catch {
    return null;
  }
}
export function rememberHint(id: string): void {
  try {
    localStorage.setItem(HINT_KEY, id);
  } catch {
    /* blocked storage: the hint may repeat, which is harmless */
  }
}
