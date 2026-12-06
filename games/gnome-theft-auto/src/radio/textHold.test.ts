import { describe, expect, it } from 'vitest';
import { radioTextHold, estimateSpokenSeconds } from './textHold';

describe('radio text hold', () => {
  const long = 'Today on Kiln and Culture we ask why the youth of Turfton insist on strapping twin turbos to sacred garden implements.';
  it('covers the spoken line when the segment is shorter than the voice', () => {
    const spoken = 9;
    expect(radioTextHold(long, 3, spoken, 'normal', true)).toBeGreaterThanOrEqual(spoken);
  });
  it('covers the typing at slow text speed', () => {
    expect(radioTextHold(long, 2, 0, 'slow', false)).toBeGreaterThanOrEqual(long.length / 22);
  });
  it('estimates a spoken length when none is measured and keeps up with it', () => {
    expect(radioTextHold(long, 1, 0, 'fast', true)).toBeGreaterThanOrEqual(estimateSpokenSeconds(long));
  });
  it('stays at the segment length plus a little for a short line', () => {
    expect(radioTextHold('Hi.', 5, 1, 'normal', true)).toBeCloseTo(6.5);
  });
});
