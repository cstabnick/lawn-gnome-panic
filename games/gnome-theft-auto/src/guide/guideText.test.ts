import { describe, expect, it } from 'vitest';
import { CONTROLS_NOTES, MOOD_LINES, SKIP_CONFIRM, SYSTEMS, WALK_LINES, type GuideSet } from './guideText';
import { KEYS, keyLabel } from '../engine/keys';

const SETS: GuideSet[] = ['touch', 'keyboard', 'pad'];

describe('guide text', () => {
  it('has 6 to 8 short lines per set', () => {
    for (const s of SETS) {
      expect(WALK_LINES[s].length).toBeGreaterThanOrEqual(6);
      expect(WALK_LINES[s].length).toBeLessThanOrEqual(8);
      for (const l of WALK_LINES[s]) {
        expect(l.length).toBeGreaterThan(0);
        expect(l.length).toBeLessThanOrEqual(90);
      }
      expect(CONTROLS_NOTES[s].length).toBeGreaterThan(0);
    }
  });
  it('lists systems with unique names and short places', () => {
    expect(SYSTEMS.length).toBeGreaterThanOrEqual(14);
    expect(SYSTEMS.length).toBeLessThanOrEqual(22);
    expect(new Set(SYSTEMS.map((r) => r.name)).size).toBe(SYSTEMS.length);
    for (const r of SYSTEMS) {
      expect(r.where.length).toBeGreaterThan(0);
      expect(r.where.length).toBeLessThanOrEqual(60);
    }
  });
  it('covers every mood', () => {
    for (const m of ['neutral', 'sad', 'happy', 'ecstatic'] as const) expect(MOOD_LINES[m].length).toBeGreaterThan(0);
  });
  it('names real keys in the keyboard lines', () => {
    const all = WALK_LINES.keyboard.join(' ');
    expect(all).toContain(keyLabel(KEYS.more));
    expect(all).toContain(keyLabel(KEYS.jump));
  });
  it('keeps the word press out of touch lines', () => {
    for (const l of WALK_LINES.touch) expect(l.toLowerCase()).not.toContain('press');
  });
  it('has skip words', () => {
    expect(SKIP_CONFIRM.ask && SKIP_CONFIRM.yes && SKIP_CONFIRM.no).toBeTruthy();
  });
});
