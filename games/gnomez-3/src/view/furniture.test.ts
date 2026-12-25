import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createFurniture } from './furniture';
import type { Lot } from '../world/types';

const house = (id = 1): Lot => ({ id, x: 10, y: 10, w: 10, h: 8, zone: 'res', door: 2, seed: 7 });
const at = (x: number, z: number) => ({ x, y: 0, z });

describe('furniture', () => {
  it('builds a lot near the centre, gives colliders, and drops it when far away', () => {
    const scene = new THREE.Scene();
    const f = createFurniture(scene, () => 0);
    f.update(at(20, 20), [house()]);
    expect(scene.children.length).toBe(1);
    expect(f.colliders().length).toBeGreaterThan(0);
    f.update(at(5000, 5000), [house()]);
    expect(scene.children.length).toBe(0);
    expect(f.colliders().length).toBe(0);
    f.dispose();
  });

  it('dispose empties the scene', () => {
    const scene = new THREE.Scene();
    const f = createFurniture(scene, () => 0);
    f.update(at(20, 20), [house(1), house(2)]);
    expect(scene.children.length).toBe(2);
    f.dispose();
    expect(scene.children.length).toBe(0);
    expect(f.colliders().length).toBe(0);
  });

  it('builds at most two lots per update and skips landmarks', () => {
    const scene = new THREE.Scene();
    const f = createFurniture(scene, () => 0);
    const lots = [1, 2, 3].map((i) => ({ ...house(i), x: 10 + i * 4 }));
    f.update(at(20, 20), [...lots, { ...house(9), landmark: 'wheelbarrow' }]);
    expect(scene.children.length).toBe(2);
    f.update(at(20, 20), [...lots, { ...house(9), landmark: 'wheelbarrow' }]);
    expect(scene.children.length).toBe(3);
    f.dispose();
  });
});
