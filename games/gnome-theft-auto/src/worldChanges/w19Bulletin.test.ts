// G12#3 (FX24): W19's bulletin follows row 62's choice (Cam freed or left), not the finale's ending.
import { describe, expect, it } from 'vitest';
import { bulletinChoiceOf, worldBulletinKey, worldChangeDef } from './defs';
import type { QuestSave } from '../quests/types';

const done = (ending?: 'A' | 'B'): QuestSave => ({ state: 'done', step: 1, cracked: [], ...(ending ? { ending } : {}) });

describe('W19 bulletin (G12#3)', () => {
  it('has a broom-alone line for Cam left in his cell', () => {
    expect(worldChangeDef('W19')?.bulletinB).toMatch(/broom/i);
  });
  it('reads m62-cams-cell, not the finale', () => {
    const freed = { 'ch5-even-cut': done('B'), 'm62-cams-cell': done('A') };
    const left = { 'ch5-even-cut': done('A'), 'm62-cams-cell': done('B') };
    expect(bulletinChoiceOf('W19', freed)).toBe('A');
    expect(bulletinChoiceOf('W19', left)).toBe('B');
    expect(worldBulletinKey('W19', bulletinChoiceOf('W19', left))).toBe('world-W19-B');
  });
  it('W17 still follows the finale', () => {
    expect(bulletinChoiceOf('W17', { 'ch5-even-cut': done('B'), 'm62-cams-cell': done('A') })).toBe('B');
  });
});
