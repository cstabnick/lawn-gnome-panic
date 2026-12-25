import { describe, expect, it } from 'vitest';
import { createAudio } from './index';
import { QUIET_STATE } from './types';

describe('createAudio before unlock', () => {
  it('is a silent no-op that does not throw', () => {
    const a = createAudio();
    expect(() => {
      a.update({ ...QUIET_STATE, tension: 0.9 }, 0.3);
      a.event('step', 10);
      a.event('death');
      a.setRadio(2);
    }).not.toThrow();
    expect(a.running()).toBe(false);
    expect(() => a.dispose()).not.toThrow();
  });
});
