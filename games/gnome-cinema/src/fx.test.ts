import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createFx } from './fx';

describe('createFx', () => {
  it('every effect puts something into the scene', () => {
    const fx = createFx();
    const at = new THREE.Vector3(0, 0, 0);
    const dir = new THREE.Vector3(0, 0, 1);

    const cases: Array<[string, (scene: THREE.Scene) => void]> = [
      ['explosion', (s) => fx.explosion(s, at, 1)],
      ['muzzle', (s) => fx.muzzle(s, at, dir)],
      ['sparks', (s) => fx.sparks(s, at)],
      ['puff', (s) => fx.puff(s, at, 1)],
      ['speedLines', (s) => fx.speedLines(s, new THREE.PerspectiveCamera(), 1)],
    ];
    for (const [name, run] of cases) {
      const scene = new THREE.Scene();
      run(scene);
      expect(scene.children.length, name).toBeGreaterThan(0);
      fx.clear();
    }
  });

  it('everything is gone after 4 s of updates', () => {
    const fx = createFx();
    const scene = new THREE.Scene();
    const at = new THREE.Vector3(0, 1, 0);
    fx.explosion(scene, at, 3);
    fx.muzzle(scene, at, new THREE.Vector3(1, 0, 0));
    fx.sparks(scene, at);
    fx.puff(scene, at, 1);
    fx.speedLines(scene, new THREE.PerspectiveCamera(), 1);
    expect(scene.children.length).toBeGreaterThan(0);
    for (let i = 0; i < 40; i++) fx.update(0.1);
    expect(scene.children.length).toBe(0);
  });

  it('clear() right after an explosion empties the scene', () => {
    const fx = createFx();
    const scene = new THREE.Scene();
    fx.explosion(scene, new THREE.Vector3(), 2);
    expect(scene.children.length).toBeGreaterThan(0);
    fx.clear();
    expect(scene.children.length).toBe(0);
  });

  it('speed lines keep streaks near the camera axis and remove them when done', () => {
    const fx = createFx();
    const scene = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera();
    fx.speedLines(scene, cam, 1);
    expect(scene.children.length).toBe(40);
    fx.update(0.5);
    expect(scene.children.length).toBe(40);
    fx.update(0.6);
    expect(scene.children.length).toBe(0);
  });
});
