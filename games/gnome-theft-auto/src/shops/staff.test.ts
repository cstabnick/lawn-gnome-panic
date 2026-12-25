import { beforeEach, describe, expect, it } from 'vitest';
import { SHOP_STAFF, resetStaffForTest, staffOf, talkLine, worldLineFor } from './staff';
import { SHOP_IDS, type ShopWorld } from './types';

const calm: ShopWorld = { night: 0, heat: 0, stolenCarNearby: false, weather: 'clear', events: [] };

describe('shop staff', () => {
  beforeEach(resetStaffForTest);
  it('has a full entry per shop', () => {
    for (const id of SHOP_IDS) {
      const s = staffOf(id);
      expect(s.name).not.toBe('');
      expect(s.firstLine).not.toBe('');
      expect(s.runningGag.length).toBeGreaterThanOrEqual(2);
      expect(s.worldLines.length).toBeGreaterThanOrEqual(3);
      expect(s.worldLines.some((l) => l.kind === 'stolen-car' || l.kind === 'street-event')).toBe(true);
      expect(SHOP_STAFF[id].shop).toBe(id);
    }
  });
  it('stolen car line wins', () => {
    for (const id of SHOP_IDS) {
      const l = worldLineFor(id, { ...calm, stolenCarNearby: true, night: 1, weather: 'rain' });
      expect(l).toBe(staffOf(id).worldLines.find((x) => x.kind === 'stolen-car')!.line);
    }
  });
  it('talk gives firstLine once', () => {
    for (const id of SHOP_IDS) {
      expect(talkLine(id, calm)).toBe(staffOf(id).firstLine);
      expect(talkLine(id, calm)).not.toBe(staffOf(id).firstLine);
    }
  });
  it('calm world does not throw', () => {
    const r = worldLineFor('ammu-gnation', calm);
    expect(r === null || typeof r === 'string').toBe(true);
  });
});
