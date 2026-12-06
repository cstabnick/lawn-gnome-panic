// D64 (R2-FX08): the story speaks of acts, never "chapter"; the journal chip counts the finale's chapter 5 as act IV.
import { describe, expect, it } from 'vitest';
import { installFakeDom } from '../testing/fakeDom';

installFakeDom();
const g = globalThis as Record<string, unknown>;
if (!g.window) g.window = { addEventListener: () => {}, removeEventListener: () => {} };
const { SCENES } = await import('./scenes/index');
const { actChipText } = await import('../quests/journal');

describe('D64 act cards', () => {
  it('no scene title step says CHAPTER', () => {
    const bad: string[] = [];
    for (const s of Object.values(SCENES)) {
      for (const st of s.steps) if (st.do === 'title' && st.text && /chapter/i.test(st.text)) bad.push(`${s.id}: ${st.text}`);
    }
    expect(bad).toEqual([]);
  });
  it('the journal chip maps chapter 1-4 to Act I-IV and chapter 5 to Act IV', () => {
    expect([1, 2, 3, 4, 5].map(actChipText)).toEqual(['★ Act I', '★ Act II', '★ Act III', '★ Act IV', '★ Act IV']);
  });
});
