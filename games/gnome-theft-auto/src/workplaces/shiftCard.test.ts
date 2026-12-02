import { describe, expect, it } from 'vitest';
import { quoteText } from './shiftCard';

describe('quoteText', () => {
  it('wraps a plain quote in quote marks', () => {
    expect(quoteText('Clean pass.')).toBe('"Clean pass."');
  });

  it('leaves a quote that already has quote marks as given', () => {
    expect(quoteText('Kippy: "Shift complete."')).toBe('Kippy: "Shift complete."');
  });
});
