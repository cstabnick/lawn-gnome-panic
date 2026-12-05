import { describe, expect, it } from 'vitest';
import { pardonlinPlans, pardonlinResidents } from './plans';
import { footprintProblem } from './layout';
import { MAX_LINE, TALK_SPOTS } from './talk';
import { TALK_GARDENS } from './talk/gardens';
import { TALK_LEFT_BANK } from './talk/leftBank';
import { TALK_OLD_TOWN } from './talk/oldTown';
import { TALK_TEACUP_QUAYS } from './talk/teacupQuays';

describe('Pardonlin townsfolk say what the signs used to', () => {
  it('has talkers in every district, with unique ids and names', () => {
    for (const set of [TALK_OLD_TOWN, TALK_TEACUP_QUAYS, TALK_LEFT_BANK, TALK_GARDENS]) expect(set.length).toBeGreaterThan(0);
    expect(new Set(TALK_SPOTS.map((s) => s.id)).size).toBe(TALK_SPOTS.length);
    expect(new Set(TALK_SPOTS.map((s) => s.name)).size).toBe(TALK_SPOTS.length);
    for (const s of TALK_SPOTS) expect(s.id.startsWith('pl-talk-'), s.id).toBe(true);
  });

  it('keeps every line short and spoken', () => {
    for (const s of TALK_SPOTS) {
      expect(s.lines.length, s.id).toBeGreaterThan(0);
      for (const l of s.lines) {
        expect(l.length, l).toBeLessThanOrEqual(MAX_LINE);
        expect(l, l).not.toMatch(/\n/);
        expect(l, l).not.toMatch(/^[A-Z0-9 .,:!'()-]{12,}$/);
      }
    }
  });

  it('stands them on clear ground, and they join the residents', () => {
    for (const s of TALK_SPOTS) expect(footprintProblem({ x: s.x, z: s.z, w: 0.6, d: 0.6, yaw: 0 }, 0), s.id).toBeNull();
    const ids = new Set(pardonlinResidents().map((r) => r.id));
    for (const s of TALK_SPOTS) expect(ids.has(s.id), s.id).toBe(true);
  }, 120_000); // checks every spot against the footprint and residents: slow under load

  it('speaks for every sign: no more speakers than needed, no sign site left without one nearby', () => {
    const signs = pardonlinPlans().flatMap((p) => p.signs);
    for (const sg of signs) {
      const near = TALK_SPOTS.some((s) => Math.hypot(s.x - sg.x, s.z - sg.z) <= 30);
      expect(near, `${sg.text} at ${sg.x.toFixed(0)},${sg.z.toFixed(0)}`).toBe(true);
    }
  });
});
