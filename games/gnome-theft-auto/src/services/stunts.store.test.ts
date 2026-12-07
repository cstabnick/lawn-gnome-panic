import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { createStunts, STUNT_RAMPS, STUNTS_STORAGE_KEY } from './stunts';
import type { Economy } from '../save/economy';
import type { Fx, Hud } from '../types';

function fakeStorage(init: Record<string, string> = {}) {
  const map = new Map<string, string>(Object.entries(init));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    map,
  };
}

describe('stunts through defineStore', () => {
  it('loads the old-shape list of completed ramps and leaves the stored text alone until a landing', () => {
    const old = JSON.stringify([STUNT_RAMPS[0].id]);
    const s = fakeStorage({ [STUNTS_STORAGE_KEY]: old });
    const hud = {
      setWorld: vi.fn(), set: vi.fn(), toast: vi.fn(), banner: vi.fn(),
      setObjective: vi.fn(), setVisible: vi.fn(), callout: vi.fn(),
    } as unknown as Hud;
    const economy = { earn: vi.fn() } as unknown as Economy;
    const fx = { confetti: vi.fn() } as unknown as Fx;
    const stunts = createStunts(new THREE.Scene(), hud, economy, fx, vi.fn(), s);
    expect(stunts.completedCount()).toBe(1);
    expect(s.map.get(STUNTS_STORAGE_KEY)).toBe(old);
  });
});
