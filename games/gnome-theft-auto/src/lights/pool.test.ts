import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  POOL_SIZE,
  FADE_RANGE,
  pickLit,
  fadeFactor,
  createLightPool,
  type LightSource,
} from './pool';

/** Sources on a line along +x, at x = 0, 5, 10, ... (z = 0). */
function row(count: number, spacing = 5): LightSource[] {
  return Array.from({ length: count }, (_, i) => ({ id: i + 1, x: i * spacing, y: 0.2, z: 0, color: 0xff00ff }));
}

/** Source ids of the lights currently in the scene. */
function sceneLights(scene: THREE.Scene): THREE.PointLight[] {
  return scene.children.filter((c): c is THREE.PointLight => c.name === 'underglow-light' && c instanceof THREE.PointLight);
}

describe('POOL_SIZE', () => {
  it('keeps phone tiers at 4 or fewer lights and desktop high at 8 or fewer', () => {
    expect(POOL_SIZE.min).toBeLessThanOrEqual(4);
    expect(POOL_SIZE.low).toBeLessThanOrEqual(4);
    expect(POOL_SIZE.medium).toBeLessThanOrEqual(4);
    expect(POOL_SIZE.high).toBeLessThanOrEqual(8);
  });
});

describe('fadeFactor', () => {
  it('is 1 near the camera and 0 at or beyond the range', () => {
    expect(fadeFactor(0)).toBe(1);
    expect(fadeFactor(FADE_RANGE * 0.5)).toBe(1);
    expect(fadeFactor(FADE_RANGE)).toBe(0);
    expect(fadeFactor(FADE_RANGE + 10)).toBe(0);
  });

  it('is monotonic non-increasing from 0 to 100 in 0.5 steps', () => {
    let prev = Infinity;
    for (let d = 0; d <= 100; d += 0.5) {
      const f = fadeFactor(d);
      expect(f).toBeLessThanOrEqual(prev);
      expect(f).toBeGreaterThanOrEqual(0);
      expect(f).toBeLessThanOrEqual(1);
      prev = f;
    }
  });
});

describe('pickLit', () => {
  it('returns the nearest sources first and caps at size', () => {
    const sources = [
      { id: 1, x: 30, y: 0, z: 0, color: 0 },
      { id: 2, x: 2, y: 0, z: 0, color: 0 },
      { id: 3, x: 10, y: 0, z: 0, color: 0 },
      { id: 4, x: 5, y: 0, z: 0, color: 0 },
      { id: 5, x: -8, y: 0, z: 0, color: 0 },
      { id: 6, x: 0, y: 0, z: 20, color: 0 },
      { id: 7, x: 0, y: 0, z: -15, color: 0 },
      { id: 8, x: 40, y: 0, z: 40, color: 0 },
      { id: 9, x: 12, y: 0, z: 0, color: 0 },
      { id: 10, x: 25, y: 0, z: 0, color: 0 },
    ];
    const picked = pickLit(sources, 0, 0, 3).map((s) => s.id);
    // Distances: 2 (id 2), 5 (id 4), 8 (id 5), then 10, 12, 15, 20, 25, 30, and 40 is out of range.
    expect(picked).toEqual([2, 4, 5]);
  });
});

describe('createLightPool', () => {
  it.each([2, 4, 8])('never holds more than %i lights and keeps the scene count at size', (size) => {
    const scene = new THREE.Scene();
    const pool = createLightPool(scene, size);
    const sources = row(30);
    expect(sceneLights(scene).length).toBe(size);
    for (let frame = 0; frame < 60; frame++) {
      // Move the camera along the row so the nearest set keeps changing.
      const camX = (frame * 7) % 150;
      const night = frame % 2 === 0 ? 1 : 0.5;
      pool.update(sources, camX, 0, night);
      expect(pool.heldIds().length).toBeLessThanOrEqual(size);
      expect(sceneLights(scene).length).toBe(size);
    }
    pool.dispose();
  });

  it('holds exactly the nearest cars (size 3 of 10)', () => {
    const scene = new THREE.Scene();
    const pool = createLightPool(scene, 3);
    const sources = row(10); // ids 1..10 at x = 0, 5, ..., 45
    pool.update(sources, 22, 0, 1); // nearest: x=20 (id 5), x=25 (id 6), x=15 (id 4)
    expect([...pool.heldIds()].sort((a, b) => a - b)).toEqual([4, 5, 6]);
    pool.dispose();
  });

  it('releases a light when its car moves beyond FADE_RANGE', () => {
    const scene = new THREE.Scene();
    const pool = createLightPool(scene, 2);
    const car: LightSource = { id: 1, x: 0, y: 0, z: 0, color: 0x00ff00 };
    pool.update([car], 0, 0, 1);
    expect(pool.heldIds()).toEqual([1]);
    expect(pool.intensityOf(1)).toBeGreaterThan(0);

    const far: LightSource = { ...car, x: FADE_RANGE + 5 };
    pool.update([far], 0, 0, 1);
    expect(pool.heldIds()).not.toContain(1);
    expect(pool.intensityOf(1)).toBe(0);
    pool.dispose();
  });

  it('releases a light when its car is removed from the source list', () => {
    const scene = new THREE.Scene();
    const pool = createLightPool(scene, 2);
    const sources = row(2);
    pool.update(sources, 0, 0, 1);
    expect([...pool.heldIds()].sort((a, b) => a - b)).toEqual([1, 2]);

    pool.update([sources[1]], 0, 0, 1);
    expect(pool.heldIds()).not.toContain(1);
    expect(pool.intensityOf(1)).toBe(0);
    expect(pool.heldIds()).toEqual([2]);
    pool.dispose();
  });

  it('reuses a freed light for the next nearest car', () => {
    const scene = new THREE.Scene();
    const pool = createLightPool(scene, 1);
    const sources = row(3); // ids 1, 2, 3 at x = 0, 5, 10
    pool.update(sources, 0, 0, 1);
    expect(pool.heldIds()).toEqual([1]);

    // Car 1 drives out of range; the only light should move to the nearest remaining car.
    const moved = sources.map((s) => (s.id === 1 ? { ...s, x: FADE_RANGE + 20 } : s));
    pool.update(moved, 0, 0, 1);
    expect(pool.heldIds()).toEqual([2]);
    expect(pool.intensityOf(2)).toBeGreaterThan(0);
    expect(sceneLights(scene).length).toBe(1);
    pool.dispose();
  });

  it('keeps a car on its light across frames while it stays among the nearest', () => {
    const scene = new THREE.Scene();
    const pool = createLightPool(scene, 2);
    const sources = row(6);
    pool.update(sources, 0, 0, 1);
    const first = [...pool.heldIds()].sort((a, b) => a - b);
    expect(first).toEqual([1, 2]);
    const intensityBefore = pool.intensityOf(1);
    expect(intensityBefore).toBeGreaterThan(0);

    // Small camera drift: nearest two remain cars 1 and 2.
    for (let frame = 0; frame < 10; frame++) {
      pool.update(sources, frame * 0.1, 0, 1);
      expect([...pool.heldIds()].sort((a, b) => a - b)).toEqual([1, 2]);
      expect(pool.intensityOf(1)).toBeGreaterThan(0);
    }
    pool.dispose();
  });
});
