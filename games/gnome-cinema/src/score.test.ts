import { describe, expect, it } from 'vitest';
import { TIMELINE } from './config';
import { findSong } from './score';

describe('findSong', () => {
  it('finds the song each music cue names', () => {
    const cues = TIMELINE.flatMap((b) => (b.music ? [b.music] : []));
    expect(cues.length).toBeGreaterThan(0);
    for (const cue of cues) {
      const { spec } = findSong(cue);
      expect(spec.title).toBe(cue.title);
    }
  });

  it('falls back to the first song of the station for an unknown title', () => {
    const first = findSong({ station: 'blade', title: 'No Such Song' });
    expect(first.index).toBe(0);
    expect(first.spec.title).toBeTruthy();
  });
});
