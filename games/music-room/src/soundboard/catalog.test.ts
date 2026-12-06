import { describe, expect, it } from 'vitest';
import { SOUNDS } from './catalog';
import { CAMPY_GROUP } from './types';

describe('soundboard catalog', () => {
  it('has unique, well-formed ids', () => {
    const ids = SOUNDS.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const s of SOUNDS) {
      expect(s.id.length).toBeLessThanOrEqual(80);
      expect(s.id.startsWith(`${s.group}:`)).toBe(true);
      expect(s.title.trim().length).toBeGreaterThan(0);
      expect(s.groupName.trim().length).toBeGreaterThan(0);
      expect(typeof s.load).toBe('function');
    }
  });
  it('keeps one display name per group', () => {
    const names = new Map<string, string>();
    for (const s of SOUNDS) {
      const prev = names.get(s.group);
      if (prev !== undefined) expect(s.groupName).toBe(prev);
      names.set(s.group, s.groupName);
    }
  });
  it('lists the campy set first', () => {
    const firstOther = SOUNDS.findIndex((s) => s.group !== CAMPY_GROUP);
    const lastCampy = SOUNDS.map((s) => s.group).lastIndexOf(CAMPY_GROUP);
    if (firstOther >= 0 && lastCampy >= 0) expect(lastCampy).toBeLessThan(firstOther);
  });
});
