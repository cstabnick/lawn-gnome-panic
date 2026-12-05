import { describe, expect, it } from 'vitest';
import {
  advance,
  askSkip,
  cancelSkip,
  confirmSkip,
  isDone,
  seenCode,
  shouldAutoStart,
  startFlow,
  withGuideDone,
} from './flow';

describe('guide start', () => {
  it("'1' auto-starts; '2' and null do not", () => {
    expect(shouldAutoStart('1')).toBe(true);
    expect(shouldAutoStart('2')).toBe(false);
    expect(shouldAutoStart(null)).toBe(false);
    expect(shouldAutoStart('garbage')).toBe(false);
  });

  it('startFlow begins running at step 0', () => {
    expect(startFlow(3)).toEqual({ status: 'running', step: 0, total: 3 });
    expect(isDone(startFlow(3))).toBe(false);
  });

  it('startFlow with no steps is already done', () => {
    expect(startFlow(0).status).toBe('done');
    expect(isDone(startFlow(0))).toBe(true);
  });
});

describe('guide advance', () => {
  it('walks through all steps and ends done', () => {
    let f = startFlow(3);
    f = advance(f);
    expect(f).toMatchObject({ status: 'running', step: 1 });
    f = advance(f);
    expect(f).toMatchObject({ status: 'running', step: 2 });
    f = advance(f);
    expect(f.status).toBe('done');
    expect(isDone(f)).toBe(true);
  });

  it('does not change a finished flow', () => {
    const f = advance(startFlow(1));
    expect(advance(f)).toEqual(f);
  });

  it('does nothing while confirm-skip is showing', () => {
    const f = askSkip(startFlow(3));
    expect(advance(f)).toEqual(f);
  });
});

describe('guide skip', () => {
  it('askSkip moves running to confirm-skip', () => {
    const f = advance(startFlow(3));
    expect(askSkip(f)).toEqual({ status: 'confirm-skip', step: 1, total: 3 });
  });

  it('cancelSkip returns to running on the same step', () => {
    const f = askSkip(advance(startFlow(3)));
    expect(cancelSkip(f)).toEqual({ status: 'running', step: 1, total: 3 });
  });

  it('confirmSkip ends the flow', () => {
    const f = askSkip(startFlow(3));
    expect(confirmSkip(f).status).toBe('done');
    expect(isDone(confirmSkip(f))).toBe(true);
  });

  it('confirmSkip without asking changes nothing', () => {
    const f = startFlow(3);
    expect(confirmSkip(f)).toEqual(f);
  });

  it('cancelSkip without asking changes nothing', () => {
    const f = startFlow(3);
    expect(cancelSkip(f)).toEqual(f);
  });

  it('askSkip on a done flow changes nothing', () => {
    const f = startFlow(0);
    expect(askSkip(f)).toEqual(f);
  });
});

describe('guide storage codes', () => {
  it('seenCode maps the codes', () => {
    expect(seenCode('1')).toEqual({ introSeen: true, guideDone: false });
    expect(seenCode('2')).toEqual({ introSeen: true, guideDone: true });
    expect(seenCode(null)).toEqual({ introSeen: false, guideDone: false });
    expect(seenCode('x')).toEqual({ introSeen: false, guideDone: false });
  });

  it("withGuideDone always writes '2'", () => {
    expect(withGuideDone(null)).toBe('2');
    expect(withGuideDone('1')).toBe('2');
    expect(withGuideDone('2')).toBe('2');
  });
});
