import { describe, expect, it } from 'vitest';
import {
  TALKER_RESPAWN_DELAY,
  TALKER_RESPAWN_MIN_DIST,
  canRespawn,
  hitsStanding,
  type RespawnCheck,
} from './ambientRespawn';

/** A check where the spot is far from the player and out of view, so only the timing / view / distance under test matters. */
function check(over: Partial<RespawnCheck> = {}): RespawnCheck {
  return {
    now: 1000 + TALKER_RESPAWN_DELAY,
    diedAt: 1000,
    spot: { x: 0, z: 0 },
    player: { x: 100, z: 0 },
    inView: false,
    ...over,
  };
}

describe('ambient talker respawn constants', () => {
  it('waits at least 4 minutes and keeps 30 m from the player', () => {
    expect(TALKER_RESPAWN_DELAY).toBeGreaterThanOrEqual(240);
    expect(TALKER_RESPAWN_MIN_DIST).toBeGreaterThanOrEqual(30);
  });
});

describe('canRespawn', () => {
  it('is false before the delay, even when far and out of view', () => {
    expect(canRespawn(check({ now: 1000 + TALKER_RESPAWN_DELAY - 1 }))).toBe(false);
  });

  it('is true exactly at the delay when far and out of view', () => {
    expect(canRespawn(check({ now: 1000 + TALKER_RESPAWN_DELAY }))).toBe(true);
  });

  it('is false when the spot is in view after the delay', () => {
    expect(canRespawn(check({ inView: true }))).toBe(false);
  });

  it('is false when the player is within 30 m, true at 30 m', () => {
    expect(canRespawn(check({ player: { x: 29.9, z: 0 } }))).toBe(false);
    expect(canRespawn(check({ player: { x: TALKER_RESPAWN_MIN_DIST, z: 0 } }))).toBe(true);
  });
});

describe('hitsStanding', () => {
  // Gnome stands at (0, 0) with feet on y = 0.
  it('hits at feet height', () => {
    expect(hitsStanding(0, 0, 0, 0, 0, 0)).toBe(true);
  });

  it('hits at 1.2 m up', () => {
    expect(hitsStanding(0, 1.2, 0, 0, 0, 0)).toBe(true);
  });

  it('misses above 1.2 m', () => {
    expect(hitsStanding(0, 1.21, 0, 0, 0, 0)).toBe(false);
  });

  it('misses below the feet', () => {
    expect(hitsStanding(0, -0.01, 0, 0, 0, 0)).toBe(false);
  });

  it('misses at 0.5 m or more sideways', () => {
    expect(hitsStanding(0.5, 0.6, 0, 0, 0, 0)).toBe(false);
    expect(hitsStanding(0, 0.6, 0.6, 0, 0, 0)).toBe(false);
    expect(hitsStanding(0.4, 0.6, 0, 0, 0, 0)).toBe(true);
  });
});
