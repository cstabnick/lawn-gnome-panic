import { describe, it, expect } from 'vitest';
import { waveSpawns } from './waves';
import { layerTotal, WAVE_COUNT } from '../config';
import type { SpawnEvent } from './types';

/** Total hits needed to clear every drifter of a wave. */
const total = (wave: number): number =>
  waveSpawns(wave).reduce((sum, s) => sum + layerTotal(s.tier), 0);

const waves = Array.from({ length: WAVE_COUNT }, (_, i) => i + 1);

describe('waveSpawns', () => {
  it('every wave 1..20 is non-empty and sorted by atMs', () => {
    for (const w of waves) {
      const spawns = waveSpawns(w);
      expect(spawns.length, `wave ${w}`).toBeGreaterThan(0);
      for (let i = 1; i < spawns.length; i++) {
        expect(spawns[i].atMs, `wave ${w} index ${i}`).toBeGreaterThanOrEqual(spawns[i - 1].atMs);
      }
    }
  });

  it('all atMs are >= 0', () => {
    for (const w of waves) {
      for (const s of waveSpawns(w)) expect(s.atMs, `wave ${w}`).toBeGreaterThanOrEqual(0);
    }
  });

  it('total layers are non-decreasing from wave 1 to 20, with at most two dips', () => {
    let dips = 0;
    for (let w = 2; w <= WAVE_COUNT; w++) {
      if (total(w) < total(w - 1)) dips++;
    }
    expect(dips).toBeLessThanOrEqual(2);
  });

  it('wave 1 has only tier 0 (red)', () => {
    for (const s of waveSpawns(1)) expect(s.tier).toBe(0);
  });

  it('tier 6 (The Big Float) first appears in wave 20', () => {
    for (let w = 1; w < WAVE_COUNT; w++) {
      expect(waveSpawns(w).some((s) => s.tier === 6), `wave ${w}`).toBe(false);
    }
    expect(waveSpawns(WAVE_COUNT).some((s) => s.tier === 6)).toBe(true);
  });

  it('waveSpawns(25) is non-empty and bigger than wave 20', () => {
    expect(waveSpawns(25).length).toBeGreaterThan(0);
    expect(total(25)).toBeGreaterThan(total(WAVE_COUNT));
  });

  it('never spawns two of the same tier less than 80 ms apart', () => {
    for (const w of [...waves, 25, 30]) {
      const byTier = new Map<number, SpawnEvent[]>();
      for (const s of waveSpawns(w)) {
        const list = byTier.get(s.tier) ?? [];
        list.push(s);
        byTier.set(s.tier, list);
      }
      for (const [tier, list] of byTier) {
        for (let i = 1; i < list.length; i++) {
          expect(list[i].atMs - list[i - 1].atMs, `wave ${w} tier ${tier}`).toBeGreaterThanOrEqual(80);
        }
      }
    }
  });

  it('each wave 1..20 spawns for at most ~40 s', () => {
    for (const w of waves) {
      const last = waveSpawns(w).at(-1)!.atMs;
      expect(last, `wave ${w}`).toBeLessThanOrEqual(40_000);
    }
  });
});
