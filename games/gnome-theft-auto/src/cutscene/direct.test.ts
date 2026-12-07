// Shot helpers in direct.ts: push-ins, pull-outs, inserts and the two-shot coverage.
import { describe, expect, it } from 'vitest';
import { coverage, insert, pullOut, pushIn } from './direct';

describe('pushIn / pullOut', () => {
  it('pushes in to one size tighter by default', () => {
    expect(pushIn('a', 'ms', 2)).toMatchObject({ kind: 'frame', who: 'a', size: 'ms', push: { to: 'mcu', s: 2 } });
  });

  it('pulls out to one size wider, and clamps at the ends', () => {
    expect(pullOut('a', 'ws', 2)).toMatchObject({ size: 'ws', push: { to: 'ws', s: 2 } });
    expect(pullOut('a', 'ms', 1.5, { to: 'fs' })).toMatchObject({ push: { to: 'fs', s: 1.5 } });
  });
});

describe('insert / two', () => {
  it('insert is a high close-up on the hands, side 30 by default', () => {
    expect(insert('a')).toMatchObject({ kind: 'frame', size: 'cu', height: 'high', side: 30 });
  });

  it('a two-shot stays on the same side of the line as the singles', () => {
    for (const side of [1, -1] as const) {
      const c = coverage('a', 'b', side);
      expect(Math.sign((c.two() as { side: number }).side)).toBe(Math.sign((c.single('a') as { side: number }).side));
      expect(c.two()).toMatchObject({ who: 'a', size: 'fs', toward: 'b' });
    }
  });
});
