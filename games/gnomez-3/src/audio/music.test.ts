// Forked from games/dayg/src/audio/music.test.ts (E7.1); keep in step by hand.
// Import-only check: createMusic and its constants load without starting Tone or an AudioContext.
// The song itself is only built on the first tick/playSong, so nothing here needs an audio engine.
import { describe, expect, it } from 'vitest';
import { createMusic, MUSIC_MUTE_KEY } from './music';

describe('music controller', () => {
  it('exports the factory and the mute key without starting the engine', () => {
    expect(typeof createMusic).toBe('function');
    expect(MUSIC_MUTE_KEY).toBe('gnomez-3-music-muted');
  });
});
