// Chooses a weapon's next move from its MovePicker (weighted random, shuffle bag, or combo steps). Pure: no DOM.
import type { MovePicker, Pick, PoolEntry } from './types';

export interface MovePickerState {
  /** The move for a swing that starts at nowS (seconds). Advances combo steps and shuffle bags. */
  next(nowS: number): Pick;
  /** Back to combo step 0 and an empty shuffle bag (e.g. on weapon change). */
  reset(): void;
}

/** A pick under this share of its pool is flagged rare (HUD toast). */
const RARE_BELOW = 0.1;

function totalWeight(entries: readonly PoolEntry[]): number {
  let total = 0;
  for (const e of entries) if (e.weight > 0) total += e.weight;
  return total;
}

/** Weighted draw: one rng call. Entries with weight <= 0 are never picked (unless nothing has weight at all). */
function weightedDraw(entries: readonly PoolEntry[], rng: () => number): PoolEntry {
  const total = totalWeight(entries);
  if (total <= 0) return entries[0];
  const r = rng() * total;
  let acc = 0;
  let last: PoolEntry = entries[0];
  for (const e of entries) {
    if (e.weight <= 0) continue;
    last = e;
    acc += e.weight;
    if (r < acc) return e;
  }
  return last;
}

/** Fisher-Yates on a copy, driven by rng. */
function shuffled(ids: readonly string[], rng: () => number): string[] {
  const bag = [...ids];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

export function createMovePicker(picker: MovePicker, rng: () => number = Math.random): MovePickerState {
  // Shared memory: the last move taken (noRepeat for random, refill check for shuffle).
  let lastMove: string | undefined;

  if (picker.kind === 'random') {
    const { pool, noRepeat } = picker;
    return {
      next() {
        const total = totalWeight(pool);
        const positive = pool.filter((e) => e.weight > 0).length;
        let candidates: readonly PoolEntry[] = pool;
        if (noRepeat && positive >= 2 && lastMove !== undefined) {
          // Two or more positive entries, so removing one still leaves a weighted choice.
          candidates = pool.filter((e) => e.move !== lastMove);
        }
        const e = weightedDraw(candidates, rng);
        lastMove = e.move;
        return { move: e.move, step: 0, rare: total > 0 && e.weight / total < RARE_BELOW, finisher: false };
      },
      reset() {
        lastMove = undefined;
      },
    };
  }

  if (picker.kind === 'shuffle') {
    const ids = picker.pool;
    let bag: string[] = [];
    return {
      next() {
        if (bag.length === 0) {
          bag = shuffled(ids, rng);
          // Never the same move twice across a refill: move a different id to the front.
          if (lastMove !== undefined && bag.length >= 2 && bag[0] === lastMove) {
            [bag[0], bag[1]] = [bag[1], bag[0]];
          }
        }
        const move = bag.shift() as string;
        lastMove = move;
        return { move, step: 0, rare: false, finisher: false };
      },
      reset() {
        bag = [];
        lastMove = undefined;
      },
    };
  }

  // combo
  const { steps, resetS } = picker;
  let step = 0;
  let lastS = 0;
  let started = false;
  return {
    next(nowS: number): Pick {
      if (started && nowS - lastS > resetS) step = 0;
      started = true;
      const entries = steps[step];
      const total = totalWeight(entries);
      const e = weightedDraw(entries, rng);
      const pick: Pick = {
        move: e.move,
        step,
        rare: total > 0 && e.weight / total < RARE_BELOW,
        finisher: steps.length >= 2 && step === steps.length - 1,
      };
      step = (step + 1) % steps.length;
      lastS = nowS;
      lastMove = e.move;
      return pick;
    },
    reset() {
      step = 0;
      lastS = 0;
      started = false;
      lastMove = undefined;
    },
  };
}
