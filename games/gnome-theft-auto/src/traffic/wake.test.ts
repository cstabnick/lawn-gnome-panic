import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createWakes, wakeAlpha } from './wake';

const LIFE = 1.6;

describe('wakeAlpha', () => {
  it('starts at zero so a new wake does not pop', () => {
    expect(wakeAlpha(0)).toBe(0);
  });

  it('peaks early at or below 0.55', () => {
    let peakAge = 0;
    let peak = 0;
    for (let a = 0; a <= 0.5; a += 0.001) {
      const v = wakeAlpha(a);
      if (v > peak) {
        peak = v;
        peakAge = a;
      }
    }
    expect(peakAge).toBeLessThanOrEqual(0.2);
    expect(peak).toBeLessThanOrEqual(0.55);
    expect(peak).toBeGreaterThan(0);
  });

  it('decreases after the peak', () => {
    expect(wakeAlpha(0.4)).toBeLessThan(wakeAlpha(0.2));
    expect(wakeAlpha(0.9)).toBeLessThan(wakeAlpha(0.4));
    expect(wakeAlpha(1.4)).toBeLessThan(wakeAlpha(0.9));
  });

  it('is zero at LIFE', () => {
    expect(wakeAlpha(LIFE)).toBe(0);
  });
});

describe('createWakes', () => {
  it('builds without throwing in Node (no document)', () => {
    const scene = new THREE.Scene();
    expect(() => createWakes(scene)).not.toThrow();
    expect(scene.children.length).toBeGreaterThan(0);
  });
});
