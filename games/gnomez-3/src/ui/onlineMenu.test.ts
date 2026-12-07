import { describe, expect, it } from 'vitest';
import { ageText, isRoomCode, randomRoomCode } from './onlineMenu';

describe('isRoomCode', () => {
  it('accepts 4 to 8 of A-Z 0-9', () => {
    expect(isRoomCode('ABCD')).toBe(true);
    expect(isRoomCode('AB12CD34')).toBe(true);
    expect(isRoomCode('0000')).toBe(true);
  });
  it('rejects short, long, lower-case and punctuated codes', () => {
    expect(isRoomCode('ABC')).toBe(false);
    expect(isRoomCode('ABCDE9876')).toBe(false);
    expect(isRoomCode('abcd')).toBe(false);
    expect(isRoomCode('AB-CD')).toBe(false);
    expect(isRoomCode('AB CD')).toBe(false);
    expect(isRoomCode('')).toBe(false);
  });
});

describe('randomRoomCode', () => {
  it('returns 6 characters from A-Z 0-9', () => {
    for (let i = 0; i < 200; i++) {
      const c = randomRoomCode();
      expect(c).toHaveLength(6);
      expect(isRoomCode(c)).toBe(true);
    }
  });
  it('is not constant', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 50; i++) seen.add(randomRoomCode());
    expect(seen.size).toBeGreaterThan(1);
  });
});

describe('ageText', () => {
  const MIN = 60_000;
  it('reads seconds as just now', () => {
    expect(ageText(0)).toBe('just now');
    expect(ageText(59_000)).toBe('just now');
    expect(ageText(-5_000)).toBe('just now');
  });
  it('counts minutes, hours and days', () => {
    expect(ageText(MIN)).toBe('1m ago');
    expect(ageText(59 * MIN)).toBe('59m ago');
    expect(ageText(60 * MIN)).toBe('1h ago');
    expect(ageText(47 * 60 * MIN)).toBe('47h ago');
    expect(ageText(48 * 60 * MIN)).toBe('2d ago');
  });
});
