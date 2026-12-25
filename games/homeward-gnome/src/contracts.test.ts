import { describe, expect, it } from 'vitest';
import { HOD_SLOTS, ITEMS, JOBS, PIECES } from './config';
import { HOD_SLOT_IDS, PIECE_KINDS } from './types';
import { createBus } from './events';
import { PLACES } from './world/locations';
import { nextRandom } from './rules/rng';

describe('shared contracts', () => {
  it('every job giverAt and receiverAt is a known place', () => {
    for (const job of Object.values(JOBS)) {
      expect(Object.keys(PLACES)).toContain(job.giverAt);
      expect(Object.keys(PLACES)).toContain(job.receiverAt);
    }
  });

  it('every item has a non-empty prefab name', () => {
    for (const item of Object.values(ITEMS)) {
      expect(typeof item.prefab).toBe('string');
      expect(item.prefab.length).toBeGreaterThan(0);
    }
  });

  it('PIECES covers all 10 piece kinds', () => {
    expect(PIECE_KINDS).toHaveLength(10);
    for (const kind of PIECE_KINDS) expect(PIECES).toHaveProperty(kind);
  });

  it('HOD_SLOTS covers all 6 hod slot ids', () => {
    expect(HOD_SLOT_IDS).toHaveLength(6);
    for (const id of HOD_SLOT_IDS) expect(HOD_SLOTS).toHaveProperty(id);
  });

  it('the bus delivers emitted payloads and stops after unsubscribe', () => {
    const bus = createBus();
    const seen: number[] = [];
    const off = bus.on('rested', (p) => seen.push(p.day));
    bus.emit('rested', { day: 1 });
    off();
    bus.emit('rested', { day: 2 });
    expect(seen).toEqual([1]);
  });

  it('nextRandom returns a value in [0, 1) and is deterministic per seed', () => {
    const a = nextRandom({ rng: 1 });
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThan(1);
    expect(nextRandom({ rng: 1 })).toBe(a);
  });
});
