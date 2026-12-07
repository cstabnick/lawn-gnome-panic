// Unit tests for the pure decision part of a quest payout (payout.ts).
import { describe, expect, it } from 'vitest';
import { acornsFor, decidePayout, paysDebt } from './payout';
import type { QuestDef } from './types';

const quest = (over: Partial<QuestDef>): QuestDef => ({ id: 'side-a', title: 'A', giver: 'g', objectives: [], ...over } as QuestDef);

describe('payout decision', () => {
  it('pays the quest reward, or 250 Acorns by default', () => {
    expect(acornsFor(quest({ rewardAcorns: 400 }))).toBe(400);
    expect(acornsFor(quest({}))).toBe(250);
  });

  it('pays debt only for chapter 1, chapter 2 and the first contract', () => {
    expect(paysDebt(quest({ chapter: 1 }))).toBe(true);
    expect(paysDebt(quest({ chapter: 2 }))).toBe(true);
    expect(paysDebt(quest({ id: 'first-contract' }))).toBe(true);
    expect(paysDebt(quest({ chapter: 3 }))).toBe(false);
  });

  it('caps the debt paydown at the reward and at the debt left', () => {
    expect(decidePayout(quest({ rewardAcorns: 300 }), 5000, false).debtPayment).toBe(300);
    expect(decidePayout(quest({ rewardAcorns: 300 }), 120, false).debtPayment).toBe(120);
  });

  it('pays no debt when none is owed or there is no economy (null)', () => {
    expect(decidePayout(quest({}), 0, false).debtPayment).toBeNull();
    expect(decidePayout(quest({}), null, false).debtPayment).toBeNull();
  });

  it('plays the radio bulletin unless the quest is before the even cut', () => {
    expect(decidePayout(quest({ radioBulletin: 'news-1' }), null, false).bulletin).toBe('news-1');
    expect(decidePayout(quest({ id: 'side-b' }), null, false).bulletin).toBe('side-b');
    expect(decidePayout(quest({ radioBulletin: 'news-1' }), null, true).bulletin).toBeNull();
  });
});
