// D64 (R2-FX08): the story speaks of acts, never "chapter"; the journal chip counts the finale's chapter 5 as act IV.
import { describe, expect, it } from 'vitest';
import { installFakeDom } from '../testing/fakeDom';

installFakeDom();
const g = globalThis as Record<string, unknown>;
if (!g.window) g.window = { addEventListener: () => {}, removeEventListener: () => {} };
// @ts-ignore import.meta.glob is vite's; this project has no vite/client types.
const RAW = import.meta.glob('./scenes/story/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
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
  it('every act has an opening and a closing card, in order, and the finale card comes last', () => {
    const cards: string[] = [];
    for (const f of [
      'ch1', 'ch1d', 'ch2', 'ch3', 'ch3c', 'm54-the-heist-board', 'm69-the-combine-wakes', 'm70-even-cut-p1p2',
    ]) {
      const src = RAW[`./scenes/story/${f}.ts`];
      for (const m of src.matchAll(/do: 'title', text: '([^']+)'/g)) if (/^(ACT |END OF ACT |THE EVEN CUT)/.test(m[1])) cards.push(m[1]);
    }
    const starts = (t: string): string[] => cards.filter((c) => c.startsWith(t));
    expect(starts('ACT I ')).toHaveLength(1);
    expect(starts('ACT II ')).toHaveLength(1);
    expect(starts('ACT III ')).toHaveLength(1);
    expect(starts('ACT IV ')).toHaveLength(1);
    for (const a of ['I', 'II', 'III', 'IV']) {
      const open = cards.findIndex((c) => c.startsWith(`ACT ${a} `));
      const close = cards.indexOf(`END OF ACT ${a}`);
      expect(open, `act ${a} opening`).toBeGreaterThanOrEqual(0);
      expect(close, `act ${a} closing`).toBeGreaterThan(open);
    }
    expect(cards[cards.length - 1]).toBe('THE EVEN CUT');
  });
});
