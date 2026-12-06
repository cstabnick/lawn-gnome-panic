import { describe, expect, it } from 'vitest';
import type { StreamStats } from '../world/stream/types';
import { formatCount, formatStreamStats } from './streamPanel';

// No DOM in this vitest setup (node environment), so only the pure helpers are tested.

const sample: StreamStats = {
  originX: 1024,
  originY: 512,
  shifts: 3,
  pending: false,
  storeBytes: Math.round(3.4 * 1024 * 1024),
  touchedChunks: 12,
  warmChunks: 4,
  awakeChunks: 31,
  farHumans: 5100,
  farZombies: 8300,
  farAnimals: 1200,
};

describe('formatCount', () => {
  it('formats counts compactly', () => {
    expect(formatCount(0)).toBe('0');
    expect(formatCount(999)).toBe('999');
    expect(formatCount(1000)).toBe('1k');
    expect(formatCount(1234)).toBe('1.2k');
    expect(formatCount(1_250_000)).toBe('1.3M');
  });

  it('treats negative and non-finite values as zero', () => {
    expect(formatCount(-5)).toBe('0');
    expect(formatCount(Number.NaN)).toBe('0');
  });
});

describe('formatStreamStats', () => {
  it('renders the stats lines for a sample', () => {
    expect(formatStreamStats(sample)).toEqual([
      'Window 1024,512 (world tile)',
      'Shifts 3',
      'Chunks: 12 touched, 4 warm, 31 awake',
      'Store 3.4 MB',
      'Far world: 5.1k humans, 8.3k zombies, 1.2k animals',
    ]);
  });

  it('adds a loading line while pending', () => {
    const lines = formatStreamStats({ ...sample, pending: true });
    expect(lines).toHaveLength(6);
    expect(lines[5]).toBe('Loading chunks...');
  });
});
