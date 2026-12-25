import { describe, expect, it } from 'vitest';
import { M47_INTRO } from './m47-hedgeworth-links';

describe('R3: Vesper is "he" in the Hedgeworth Links scene', () => {
  it('the setup lines (Vesper\'s deck, letter and mortgage) use his / he, not her / she', () => {
    const lines = M47_INTRO.steps.flatMap((s) => ('text' in s && typeof s.text === 'string' ? [s.text] : []));
    const deck = lines.find((t) => /deck/i.test(t));
    const letter = lines.find((t) => /letter/i.test(t));
    expect(deck).toMatch(/\bHis deck\b/);
    expect(letter).toMatch(/\bhis letter\b/);
    expect(letter).toMatch(/\bHe holds my mortgage\b/);
    expect(letter).not.toMatch(/\b(she|her)\b/i);
  });
});
