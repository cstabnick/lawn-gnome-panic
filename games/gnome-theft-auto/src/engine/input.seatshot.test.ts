import { describe, expect, it } from 'vitest';
import { seatShotHidden } from './input';

describe('seatShotHidden (passenger seat shot)', () => {
  it('hides the driving buttons while driving with seat shot on', () => {
    expect(seatShotHidden('drive', true).sort()).toEqual(
      ['banger', 'boost', 'brake', 'down', 'gas', 'horn', 'jump', 'radio'].sort(),
    );
  });

  it('never hides Fire, Reload or Enter (they are not in the list)', () => {
    const hidden = seatShotHidden('drive', true) as string[];
    for (const keep of ['fire', 'reload', 'enter', 'swap', 'aim']) expect(hidden).not.toContain(keep);
  });

  it('hides nothing when seat shot is off', () => {
    expect(seatShotHidden('drive', false)).toEqual([]);
  });

  it('hides nothing in other modes, even with seat shot on', () => {
    expect(seatShotHidden('foot', true)).toEqual([]);
    expect(seatShotHidden('fly', true)).toEqual([]);
    expect(seatShotHidden('chute', true)).toEqual([]);
  });
});
