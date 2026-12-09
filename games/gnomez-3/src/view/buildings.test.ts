import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { auditCoplanar } from '@lawn/depth';
import { createBuildings } from './buildings';
import { Cell, type Lot } from '../world/types';
import { planBuilding } from '../world/interiors/planner';

const house = (id = 1): Lot => ({ id, x: 10, y: 10, w: 10, h: 8, zone: 'res', door: 2, seed: 7 });
const landmark = (id: string, kind: string, w: number, h: number): Lot => ({ id: id.length, x: 100, y: 100, w, h, zone: 'park', door: 0, seed: 3, landmark: kind });
const at = (x: number, z: number) => ({ x, y: 0, z });

describe('buildings', () => {
  it('builds a house with a door gap and colliders', () => {
    const scene = new THREE.Scene();
    const b = createBuildings(scene);
    const lot = house();
    b.update(at(20, 20), [lot], 0, 0);
    expect(scene.children.length).toBe(1);
    const cols = b.colliders();
    expect(cols.length).toBeGreaterThan(0);
    const plan = planBuilding(lot);
    const W = lot.w * 4;
    for (let cy = 0; cy < lot.h * 4; cy++) for (let cx = 0; cx < W; cx++) {
      if (plan.cells[cy * W + cx] !== Cell.Door) continue;
      const px = lot.x * 2 + (cx + 0.5) * 0.5;
      const pz = lot.y * 2 + (cy + 0.5) * 0.5;
      for (const c of cols) expect(px >= c.minX && px <= c.maxX && pz >= c.minZ && pz <= c.maxZ).toBe(false);
    }
    b.dispose();
  });

  it('does not rebuild on identical updates, and dispose releases', () => {
    const scene = new THREE.Scene();
    const b = createBuildings(scene);
    b.update(at(20, 20), [house()], 0, 0);
    const g = scene.children[0];
    b.update(at(20, 20), [house()], 0, 0);
    expect(scene.children[0]).toBe(g);
    expect(scene.children.length).toBe(1);
    b.update(at(5000, 5000), [house()], 0, 0);
    expect(scene.children.length).toBe(0);
    b.update(at(20, 20), [house()], 0, 0);
    b.dispose();
    expect(scene.children.length).toBe(0);
    expect(b.colliders().length).toBe(0);
  });

  it('builds at most two per update', () => {
    const scene = new THREE.Scene();
    const b = createBuildings(scene);
    const lots = [1, 2, 3, 4].map((i) => ({ ...house(i), x: 10 + i * 20 }));
    b.update(at(20, 20), lots, 0, 0);
    expect(scene.children.length).toBe(2);
    b.update(at(20, 20), lots, 0, 0);
    expect(scene.children.length).toBe(4);
  });

  it('hides roofs when the centre is inside', () => {
    const scene = new THREE.Scene();
    const b = createBuildings(scene);
    b.update(at(40, 40), [house()], 0, 0);
    const roof = scene.children[0].getObjectByName('roof')!;
    expect(roof.visible).toBe(true);
    b.update(at(30, 28), [house()], 0, 0);
    expect(roof.visible).toBe(false);
  });

  it('skips site cores', () => {
    const scene = new THREE.Scene();
    const b = createBuildings(scene);
    b.update(at(20, 20), [{ ...house(), landmark: 'site:farm' }], 0, 0);
    expect(scene.children.length).toBe(0);
  });

  const kinds: [string, number, number][] = [['wheelbarrow', 24, 12], ['hosepipe-aqueduct', 60, 8], ['flower-pot-hill', 30, 30],
    ['trowel', 10, 32], ['watering-can', 20, 14], ['sundial', 16, 16]];
  for (const [k, w, h] of kinds) {
    it(`landmark ${k} is tall and z-fight clean`, () => {
      const scene = new THREE.Scene();
      const b = createBuildings(scene);
      b.update(at(200, 200), [landmark(k, k, w, h)], 0, 0);
      const cols = b.colliders();
      expect(cols.some((c) => c.maxY - c.minY > 20)).toBe(true);
      scene.updateMatrixWorld(true);
      expect(auditCoplanar(scene, { near: 0.1, far: 1000 }).findings).toEqual([]);
    });
  }

  it('house is z-fight clean', () => {
    const scene = new THREE.Scene();
    const b = createBuildings(scene, (x, z) => 0.1 * Math.sin(x * 0.1 + z * 0.1));
    b.update(at(20, 20), [house()], 0, 0);
    scene.updateMatrixWorld(true);
    expect(auditCoplanar(scene, { near: 0.1, far: 1000 }).findings).toEqual([]);
  });

  const archLot = (id: number, arch: string, w = 14, h = 12): Lot => ({ id, x: 10, y: 10, w, h, zone: 'res', door: 2, seed: 11 + id, arch });
  const archs = ['cottage', 'shop', 'shed', 'ruin', 'watchtower', 'greenhouse', 'pavilion', 'barn'];
  for (const arch of archs) {
    it(`${arch} builds and is z-fight clean`, () => {
      const scene = new THREE.Scene();
      const b = createBuildings(scene, (x, z) => 0.1 * Math.sin(x * 0.1 + z * 0.1));
      b.update(at(20, 20), [archLot(1, arch)], 0, 0);
      expect(scene.children.length).toBe(1);
      scene.updateMatrixWorld(true);
      expect(auditCoplanar(scene, { near: 0.1, far: 1000 }).findings).toEqual([]);
      b.dispose();
    });
  }

  it('watchtower is taller than 8 m', () => {
    const scene = new THREE.Scene();
    const b = createBuildings(scene);
    b.update(at(20, 20), [archLot(2, 'watchtower', 6, 6)], 0, 0);
    const box = new THREE.Box3().setFromObject(scene.children[0]);
    expect(box.max.y - box.min.y).toBeGreaterThan(8);
    b.dispose();
  });

  it('ruin has no roof', () => {
    const scene = new THREE.Scene();
    const b = createBuildings(scene);
    b.update(at(20, 20), [archLot(3, 'ruin')], 0, 0);
    expect(scene.children[0].getObjectByName('roof')).toBeUndefined();
    b.dispose();
  });

  it('a fenced building adds yard props that are freed on drop', () => {
    const scene = new THREE.Scene();
    const b = createBuildings(scene);
    b.update(at(20, 20), [archLot(4, 'cottage', 20, 20)], 0, 0);
    const yard = scene.children[0].getObjectByName('yard-4');
    expect(yard).toBeDefined();
    expect(b.colliders().length).toBeGreaterThan(0);
    b.dispose();
    expect(scene.children.length).toBe(0);
  });
});
