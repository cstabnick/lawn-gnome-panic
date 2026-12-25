// The completion payout of a quest: the Acorns, the Kiln-Debt paydown and the radio bulletin, decided as data (8C; the decision moved out of quests.ts payOut).
import type { QuestDef } from './types';

export interface PayoutDecision {
  /** Acorns earned for the quest. */
  acorns: number;
  /** Kiln-Debt to pay down, or null when nothing is paid down (this quest does not pay debt, or none is owed). */
  debtPayment: number | null;
  /** The radio bulletin id to play, or null when it stays silent (an act IV row played after the finale). */
  bulletin: string | null;
}

/** The Acorns a quest pays: its own reward, else 250. */
export function acornsFor(q: QuestDef): number {
  return q.rewardAcorns ?? 250;
}

/** Chapter 1 and 2 quests, and the first contract, pay down Kiln-Debt. */
export function paysDebt(q: QuestDef): boolean {
  return q.chapter === 1 || q.chapter === 2 || q.id === 'first-contract';
}

/**
 * The decision part of a quest payout. `debtRemaining` is the economy's debt read after the Acorns were earned, or null
 * when there is no economy or the quest does not pay debt. `beforeEvenCut` is isBeforeTheEvenCut(q.id, saves).
 */
export function decidePayout(q: QuestDef, debtRemaining: number | null, beforeEvenCut: boolean): PayoutDecision {
  const acorns = acornsFor(q);
  const debtPayment = debtRemaining !== null && debtRemaining > 0 ? Math.min(acorns, debtRemaining) : null;
  return { acorns, debtPayment, bulletin: beforeEvenCut ? null : (q.radioBulletin ?? q.id) };
}
