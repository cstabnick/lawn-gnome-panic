import { describe, expect, it } from 'vitest';
import { SAVE_KEY } from '../quests/quests';
import { QUEST_SAVE_KEY, questDone, resetQuestFlags } from './questFlags';

describe('questFlags', () => {
  it('reads the same save key as the quest runtime', () => {
    expect(QUEST_SAVE_KEY).toBe(SAVE_KEY);
  });

  it('is false without a save, true once the save says done', () => {
    const store = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
    resetQuestFlags();
    expect(questDone('sq-anthill-rent')).toBe(false);
    store.set(QUEST_SAVE_KEY, JSON.stringify({ 'sq-anthill-rent': { state: 'done' } }));
    resetQuestFlags();
    expect(questDone('sq-anthill-rent')).toBe(true);
    expect(questDone('m42-rutbottom-impound')).toBe(false);
  });
});
