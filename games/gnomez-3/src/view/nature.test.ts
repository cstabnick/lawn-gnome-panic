import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import type { KernelViews } from '../sim/kernelStream';
import { T } from '../world/tiles';
import { createNature, NATURE_FADE } from './nature';
import { scatterCell, bandSig, WINDOW_TILES } from './natureScatter';

function viewsWith(fill: (tile: Uint8Array) => void): KernelViews {
  const tile = new Uint8Array(WINDOW_TILES * WINDOW_TILES);
  fill(tile);
  return { tile } as unknown as KernelViews;
}

/** Forest in a 200-tile square, window-local tiles 100..299. */
const forestBlock = (tile: Uint8Array) => {
  for (let y = 100; y < 300; y++) for (let x = 100; x < 300; x++) tile[y * WINDOW_TILES + x] = T.FOREST;
};

/** Camera at window-local tile (200, 200): scene metres (400, 0, 400). */
const CENTER = { x: 400, y: 0, z: 400 };

function instanceMeshes(scene: THREE.Scene): THREE.InstancedMesh[] {
  const out: THREE.InstancedMesh[] = [];
  scene.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) out.push(o as THREE.InstancedMesh); });
  return out;
}

function totalInstances(scene: THREE.Scene): number {
  return instanceMeshes(scene).reduce((n, m) => n + m.count, 0);
}

function runUpdates(nature: ReturnType<typeof createNature>, views: KernelViews, times: number): void {
  for (let i = 0; i < times; i++) nature.update(CENTER, views, 0, 0);
}

describe('nature near-camera fade', () => {
  it('fades out between a near and a far distance', () => {
    expect(NATURE_FADE.far).toBeGreaterThan(NATURE_FADE.near);
  });
});

describe('nature view', () => {
  it('a forest block yields instanced trees after enough update() calls', () => {
    const scene = new THREE.Scene();
    const nature = createNature(scene);
    const views = viewsWith(forestBlock);
    runUpdates(nature, views, 1);
    expect(scene.children.length).toBeGreaterThan(0);
    runUpdates(nature, views, 80);
    expect(instanceMeshes(scene).length).toBeGreaterThan(0);
    expect(totalInstances(scene)).toBeGreaterThan(100);
    nature.dispose();
  });

  it('a water-only area yields no instanced meshes', () => {
    const scene = new THREE.Scene();
    const nature = createNature(scene);
    const views = viewsWith((tile) => tile.fill(T.WATER));
    runUpdates(nature, views, 80);
    expect(instanceMeshes(scene).length).toBe(0);
    nature.dispose();
  });

  it('the same inputs give the same placements', () => {
    const tile = new Uint8Array(WINDOW_TILES * WINDOW_TILES);
    forestBlock(tile);
    const a = scatterCell(6, 6, 0, 0, tile, 0);
    const b = scatterCell(6, 6, 0, 0, tile, 0);
    expect(a.length).toBeGreaterThan(0);
    expect(b).toEqual(a);
    // Same placements from a full update run on two fresh scenes.
    const s1 = new THREE.Scene();
    const s2 = new THREE.Scene();
    const n1 = createNature(s1);
    const n2 = createNature(s2);
    const views = viewsWith(forestBlock);
    runUpdates(n1, views, 80);
    runUpdates(n2, views, 80);
    expect(totalInstances(s1)).toBe(totalInstances(s2));
    const m1 = instanceMeshes(s1).map((m) => Array.from(m.instanceMatrix.array));
    const m2 = instanceMeshes(s2).map((m) => Array.from(m.instanceMatrix.array));
    expect(m1).toEqual(m2);
    n1.dispose();
    n2.dispose();
  });

  it('dispose empties the scene', () => {
    const scene = new THREE.Scene();
    const nature = createNature(scene);
    runUpdates(nature, viewsWith(forestBlock), 80);
    expect(scene.children.length).toBeGreaterThan(0);
    nature.dispose();
    expect(scene.children.length).toBe(0);
    expect(instanceMeshes(scene).length).toBe(0);
  });

  it('thins trees with distance: the near band keeps more than the far band', () => {
    const tile = new Uint8Array(WINDOW_TILES * WINDOW_TILES).fill(T.FOREST);
    const near = scatterCell(6, 6, 0, 0, tile, bandSig(50)).length;
    const far = scatterCell(6, 6, 0, 0, tile, bandSig(500)).length;
    expect(near).toBeGreaterThan(far);
    expect(far).toBeGreaterThan(0);
  });
});
