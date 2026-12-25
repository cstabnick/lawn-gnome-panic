import { describe, expect, it } from 'vitest';
import { COAST } from './config';
import { BARGE_BELLS, gondolaPos, spokewheelAngle, spokewheelDeckBoxes, spokewheelLegBoxes, spokewheelSetDown, topOfTurnBells } from './spokewheel';

const w = COAST.spokewheel;
const G = 3;

describe('spokewheel', () => {
  it('angle is in [0, 2pi), periodic and increasing', () => {
    for (const t of [-500, -1, 0, 5, 47.3, 96, 1000.7]) {
      const a = spokewheelAngle(t);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThan(Math.PI * 2);
      expect(spokewheelAngle(t + w.periodS)).toBeCloseTo(a, 6);
    }
    expect(spokewheelAngle(10.5)).toBeGreaterThan(spokewheelAngle(10));
  });

  it('gondola 0 is at the bottom at angle 0 and at the top at pi', () => {
    const b = gondolaPos(0, 0, G);
    expect(b.x).toBeCloseTo(w.x, 6);
    expect(b.y).toBeCloseTo(G + w.hubH - w.radius, 6);
    expect(gondolaPos(0, Math.PI, G).y).toBeCloseTo(G + w.hubH + w.radius, 6);
  });

  it('gondolas are evenly spaced on the rim', () => {
    const hubY = G + w.hubH;
    const step = (Math.PI * 2) / w.gondolas;
    for (let k = 0; k < w.gondolas; k++) {
      const p = gondolaPos(k, 0.7, G);
      expect(Math.hypot(p.x - w.x, p.y - hubY)).toBeCloseTo(w.radius, 6);
      const q = gondolaPos((k + 1) % w.gondolas, 0.7, G);
      const a1 = Math.atan2(p.x - w.x, hubY - p.y);
      const a2 = Math.atan2(q.x - w.x, hubY - q.y);
      expect((((a2 - a1) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)).toBeCloseTo(step, 6);
    }
  });

  it('leg and bell colliders leave the boarding spot and the set-down point clear', () => {
    const boxes = spokewheelLegBoxes();
    expect(boxes).toHaveLength(5);
    const inside = (b: { minX: number; maxX: number; minZ: number; maxZ: number }, x: number, z: number, m = 0): boolean =>
      x > b.minX - m && x < b.maxX + m && z > b.minZ - m && z < b.maxZ + m;
    const sd = spokewheelSetDown();
    for (const b of boxes) {
      expect(inside(b, w.board.x, w.board.z, 0.5)).toBe(false);
      expect(inside(b, sd.x, sd.z, 0.5)).toBe(false);
    }
  });

  it('the boarding platform is a floor a gnome steps onto (G3 N1), with the board and set-down spots on it, clear of its posts', () => {
    const [deck, ...posts] = spokewheelDeckBoxes(0);
    expect(deck.h).toBeGreaterThan(0.1);
    expect(deck.h).toBeLessThanOrEqual(0.35); // player.ts steps up at most 0.35 m
    const on = (x: number, z: number): boolean => x > deck.minX && x < deck.maxX && z > deck.minZ && z < deck.maxZ;
    const sd = spokewheelSetDown();
    expect(on(w.board.x, w.board.z)).toBe(true);
    expect(on(sd.x, sd.z)).toBe(true);
    for (const b of posts) {
      const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2, r = (b.maxX - b.minX) / 2;
      expect(Math.hypot(w.board.x - cx, w.board.z - cz)).toBeGreaterThan(r + 0.9);
      expect(Math.hypot(sd.x - cx, sd.z - cz)).toBeGreaterThan(r + 0.9);
    }
  });

  it('rings three bells at the top of the turn while m43 is the active quest, none otherwise (G3#17 b)', () => {
    const g = globalThis as { localStorage?: unknown };
    const prev = g.localStorage;
    const save = (state: string): void => {
      g.localStorage = { getItem: () => JSON.stringify({ 'm43-saltbucket-boardwalk': { state, step: 1, cracked: [] } }) };
    };
    try {
      save('active');
      expect(topOfTurnBells()).toBe(BARGE_BELLS);
      expect(BARGE_BELLS).toBe(3);
      save('done');
      expect(topOfTurnBells()).toBe(0);
      g.localStorage = { getItem: () => null };
      expect(topOfTurnBells()).toBe(0);
    } finally {
      g.localStorage = prev;
    }
  });
});
