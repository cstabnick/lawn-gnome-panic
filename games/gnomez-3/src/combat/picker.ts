// Chooses a weapon's next move from its MovePicker (weighted random, shuffle bag, or combo steps). Pure: no DOM.
import type { MovePicker, Pick } from './types';

export interface MovePickerState {
  /** The move for a swing that starts at nowS (seconds). Advances combo steps and shuffle bags. */
  next(nowS: number): Pick;
  /** Back to combo step 0 and an empty shuffle bag (e.g. on weapon change). */
  reset(): void;
}

// STUB (foundation): replaced by the picker issue. Always the first move.
export function createMovePicker(picker: MovePicker, rng: () => number = Math.random): MovePickerState {
  void rng;
  const first = picker.kind === 'combo' ? picker.steps[0][0].move : picker.kind === 'shuffle' ? picker.pool[0] : picker.pool[0].move;
  return { next: () => ({ move: first, step: 0, rare: false, finisher: false }), reset() {} };
}
