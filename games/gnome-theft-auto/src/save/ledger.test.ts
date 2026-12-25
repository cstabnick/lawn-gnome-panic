import { describe, it, expect } from 'vitest';
import { propertyAction } from './ledger';

describe('propertyAction', () => {
  it('shows owned properties as owned, whatever else they carry', () => {
    expect(propertyAction({ buyHint: 'x', remoteBuy: true }, true)).toBe('owned');
    expect(propertyAction({}, true)).toBe('owned');
  });

  it('offers Buy for a remotely buyable property', () => {
    expect(propertyAction({ remoteBuy: true }, false)).toBe('buy');
    expect(propertyAction({ buyHint: 'Signed for elsewhere.', remoteBuy: true }, false)).toBe('buy');
  });

  it('shows the hint instead of Buy when only a buyHint is set', () => {
    expect(propertyAction({ buyHint: 'Signed for at the bank counter.' }, false)).toBe('hint');
  });

  it('offers Buy when neither flag is set', () => {
    expect(propertyAction({}, false)).toBe('buy');
  });
});
