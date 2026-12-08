import { describe, expect, it } from 'vitest';
import { createMovePicker } from './picker';
import type { MovePicker } from './types';

// Seeded rng (mulberry32) so every run draws the same sequence.
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('createMovePicker: random', () => {
  it('respects weights over 10 000 draws, and flags only the 1-in-31 entry as rare', () => {
    const picker: MovePicker = {
      kind: 'random',
      pool: [
        { move: 'a', weight: 10 },
        { move: 'b', weight: 10 },
        { move: 'c', weight: 10 },
        { move: 'd', weight: 1 },
      ],
    };
    const state = createMovePicker(picker, mulberry32(1));
    const counts: Record<string, number> = { a: 0, b: 0, c: 0, d: 0 };
    for (let i = 0; i < 10000; i++) {
      const pick = state.next(i);
      counts[pick.move]++;
      expect(pick.rare).toBe(pick.move === 'd');
      expect(pick.step).toBe(0);
      expect(pick.finisher).toBe(false);
    }
    // 1/31 is about 3.2%; allow a generous band for the seeded sample.
    expect(counts.d).toBeGreaterThan(250);
    expect(counts.d).toBeLessThan(360);
    expect(counts.a).toBeGreaterThan(2800);
  });

  it('never picks a zero-weight entry', () => {
    const state = createMovePicker(
      { kind: 'random', pool: [{ move: 'a', weight: 1 }, { move: 'off', weight: 0 }, { move: 'b', weight: 1 }] },
      mulberry32(2),
    );
    for (let i = 0; i < 1000; i++) expect(state.next(i).move).not.toBe('off');
  });

  it('noRepeat never repeats the previous move', () => {
    const state = createMovePicker(
      {
        kind: 'random',
        noRepeat: true,
        pool: [{ move: 'a', weight: 1 }, { move: 'b', weight: 1 }, { move: 'c', weight: 1 }],
      },
      mulberry32(3),
    );
    let prev = '';
    for (let i = 0; i < 2000; i++) {
      const { move } = state.next(i);
      expect(move).not.toBe(prev);
      prev = move;
    }
  });

  it('noRepeat with only one weighted entry does not stall', () => {
    const state = createMovePicker(
      { kind: 'random', noRepeat: true, pool: [{ move: 'a', weight: 1 }, { move: 'b', weight: 0 }] },
      mulberry32(4),
    );
    for (let i = 0; i < 10; i++) expect(state.next(i).move).toBe('a');
  });
});

describe('createMovePicker: shuffle', () => {
  it('gives every id once per bag and never the same id twice in a row across refills', () => {
    const ids = ['a', 'b', 'c', 'd'];
    const state = createMovePicker({ kind: 'shuffle', pool: ids }, mulberry32(5));
    const seq: string[] = [];
    for (let i = 0; i < 400; i++) seq.push(state.next(i).move);
    for (let bag = 0; bag < 100; bag++) {
      const slice = seq.slice(bag * 4, bag * 4 + 4);
      expect([...slice].sort()).toEqual([...ids].sort());
    }
    for (let i = 1; i < seq.length; i++) expect(seq[i]).not.toBe(seq[i - 1]);
  });

  it('reports rare false, step 0 and finisher false', () => {
    const state = createMovePicker({ kind: 'shuffle', pool: ['a', 'b'] }, mulberry32(6));
    for (let i = 0; i < 10; i++) {
      const pick = state.next(i);
      expect(pick).toEqual({ move: pick.move, step: 0, rare: false, finisher: false });
    }
  });
});

describe('createMovePicker: combo', () => {
  const picker: MovePicker = {
    kind: 'combo',
    steps: [[{ move: 'a', weight: 1 }], [{ move: 'b', weight: 1 }], [{ move: 'c', weight: 1 }]],
    resetS: 1,
  };

  it('walks steps 0,1,2,0 with finisher only on step 2', () => {
    const state = createMovePicker(picker, mulberry32(7));
    const picks = [0, 0.5, 1.0, 1.5].map((t) => state.next(t));
    expect(picks.map((p) => p.step)).toEqual([0, 1, 2, 0]);
    expect(picks.map((p) => p.move)).toEqual(['a', 'b', 'c', 'a']);
    expect(picks.map((p) => p.finisher)).toEqual([false, false, true, false]);
  });

  it('resets to step 0 after a gap longer than resetS', () => {
    const state = createMovePicker(picker, mulberry32(8));
    state.next(0); // step 0
    state.next(0.5); // step 1
    // Gap of 3 s (> resetS 1): chain starts again at step 0 even though step 2 was next.
    expect(state.next(3.5).step).toBe(0);
    expect(state.next(4).step).toBe(1);
  });

  it('a gap exactly equal to resetS does not reset', () => {
    const state = createMovePicker(picker, mulberry32(9));
    state.next(0); // step 0
    expect(state.next(1).step).toBe(1);
  });

  it('a single-step combo never reports a finisher', () => {
    const state = createMovePicker(
      { kind: 'combo', steps: [[{ move: 'x', weight: 1 }]], resetS: 1 },
      mulberry32(10),
    );
    for (let i = 0; i < 5; i++) expect(state.next(i * 0.1).finisher).toBe(false);
  });
});

describe('createMovePicker: reset', () => {
  it('combo reset returns to step 0 and the first-call state', () => {
    const state = createMovePicker(
      { kind: 'combo', steps: [[{ move: 'a', weight: 1 }], [{ move: 'b', weight: 1 }]], resetS: 10 },
      mulberry32(11),
    );
    state.next(0);
    state.next(0.1);
    state.reset();
    expect(state.next(0.2).step).toBe(0);
  });

  it('random noRepeat memory is cleared by reset', () => {
    // rng always 0: the first weighted entry wins, so the sequence is fully determined.
    const state = createMovePicker(
      { kind: 'random', noRepeat: true, pool: [{ move: 'a', weight: 1 }, { move: 'b', weight: 1 }] },
      () => 0,
    );
    expect(state.next(0).move).toBe('a');
    expect(state.next(1).move).toBe('b');
    state.reset();
    expect(state.next(2).move).toBe('a');
  });

  it('shuffle reset empties the bag so the next bag is a full permutation', () => {
    const ids = ['a', 'b', 'c'];
    const state = createMovePicker({ kind: 'shuffle', pool: ids }, mulberry32(12));
    state.next(0); // leaves 2 ids in the bag
    state.reset();
    const after = [state.next(1).move, state.next(2).move, state.next(3).move];
    expect([...after].sort()).toEqual([...ids].sort());
  });
});
