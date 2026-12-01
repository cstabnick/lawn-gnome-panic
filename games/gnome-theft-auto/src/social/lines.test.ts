import { describe, expect, it } from 'vitest';
import { LINES, sayLine, type LineKey } from './lines';

const MINIMUM: Readonly<Record<LineKey, number>> = {
  compliment: 16,
  taunt: 16,
  thanks: 8,
  flattered: 8,
  suspicious: 8,
  shrug: 8,
  'insult-back': 12,
  scared: 8,
  attack: 8,
  greet: 8,
  wary: 8,
  bump: 8,
  'give-up': 6,
  swing: 8,
  'aimed-at': 8,
};

const KEYS = Object.keys(MINIMUM) as LineKey[];
const BANNED = ['kill', 'killed', 'dead', 'die', 'blood', 'damn', 'hell', 'stupid', 'idiot'];

describe('social lines', () => {
  it('every LineKey has at least its minimum count of lines', () => {
    for (const key of KEYS) {
      expect(LINES[key].length, key).toBeGreaterThanOrEqual(MINIMUM[key]);
    }
  });

  it('has no empty or duplicate line in any bank', () => {
    for (const key of KEYS) {
      const bank = LINES[key];
      expect(bank.every((l) => l.trim().length > 0), key).toBe(true);
      expect(new Set(bank).size, key).toBe(bank.length);
    }
  });

  it('keeps every line at 70 characters or fewer, ending in . ! or ?, with no double quote marks', () => {
    for (const key of KEYS) {
      for (const line of LINES[key]) {
        expect(line.length, `${key}: ${line}`).toBeLessThanOrEqual(70);
        expect(/[.!?]$/.test(line), `${key}: ${line}`).toBe(true);
        expect(line.includes('"'), `${key}: ${line}`).toBe(false);
      }
    }
  });

  it('uses none of the banned words', () => {
    for (const key of KEYS) {
      for (const line of LINES[key]) {
        const lower = line.toLowerCase();
        for (const word of BANNED) {
          expect(lower.includes(word), `${key} contains "${word}": ${line}`).toBe(false);
        }
      }
    }
  });

  it('sayLine never returns the same line twice in a row over 200 calls for each key', () => {
    let seed = 12345;
    const r = () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x80000000;
    };
    for (const key of KEYS) {
      let prev: string | undefined;
      for (let i = 0; i < 200; i++) {
        const line = sayLine(key, r);
        expect(LINES[key]).toContain(line);
        expect(line, `${key} repeated at call ${i}`).not.toBe(prev);
        prev = line;
      }
    }
  });

  it('sayLine avoids an immediate repeat even when the random source always picks the same index', () => {
    const constant = () => 0;
    const a = sayLine('swing', constant);
    const b = sayLine('swing', constant);
    expect(b).not.toBe(a);
  });
});
