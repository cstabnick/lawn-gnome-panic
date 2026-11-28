import { describe, it, expect } from 'vitest';
import { createAudio } from './audio';

describe('createAudio (no AudioContext in node)', () => {
  it('accepts every call before unlock without throwing', () => {
    const audio = createAudio();
    expect(() => {
      audio.music('sneak');
      audio.sfx('alert');
      audio.say('hi', { hz: 90 });
      audio.stopVoice();
      audio.music(null);
    }).not.toThrow();
  });

  it('returns a numeric duration from say() before unlock', () => {
    const audio = createAudio();
    const seconds = audio.say('hi', { hz: 90 });
    expect(typeof seconds).toBe('number');
    expect(seconds).toBeGreaterThanOrEqual(0);
  });
});
