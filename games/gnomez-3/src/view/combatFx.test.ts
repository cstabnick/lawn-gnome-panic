import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createCombatFx } from './combatFx';

const DT = 1 / 60;

/** Visible ring meshes in the scene (rings are the only RingGeometry meshes). */
function visibleRings(scene: THREE.Scene): number {
  let n = 0;
  scene.traverse((o) => {
    if (o instanceof THREE.Mesh && o.geometry.type === 'RingGeometry' && o.visible) n++;
  });
  return n;
}

describe('createCombatFx', () => {
  it('heavy impact pauses time, and time resumes after 0.1 s', () => {
    const fx = createCombatFx(new THREE.Scene());
    expect(fx.timeScale()).toBe(1);
    fx.impact(0, 1, 0, 'thump', true);
    expect(fx.timeScale()).toBe(0.05);
    fx.update(0.1);
    expect(fx.timeScale()).toBe(1);
    fx.dispose();
  });

  it('a light impact does not pause time', () => {
    const fx = createCombatFx(new THREE.Scene());
    fx.impact(0, 1, 0, 'slash', false);
    expect(fx.timeScale()).toBe(1);
    fx.dispose();
  });

  it('shakes after a heavy impact and settles after 2 s', () => {
    const fx = createCombatFx(new THREE.Scene());
    fx.impact(0, 1, 0, 'spark', true);
    const s = fx.shake();
    expect(Math.hypot(s.x, s.y, s.z)).toBeGreaterThan(0);
    for (let t = 0; t < 2; t += DT) fx.update(DT);
    const after = fx.shake();
    expect(Math.hypot(after.x, after.y, after.z)).toBeLessThan(1e-6);
    fx.dispose();
  });

  it('hurt() adds shake', () => {
    const fx = createCombatFx(new THREE.Scene());
    fx.hurt(0.5);
    const s = fx.shake();
    expect(Math.hypot(s.x, s.y, s.z)).toBeGreaterThan(0);
    fx.dispose();
  });

  it('a shockwave shows a ring that is hidden after 0.5 s', () => {
    const scene = new THREE.Scene();
    const fx = createCombatFx(scene);
    fx.impact(2, 0, 3, 'shockwave', false);
    expect(visibleRings(scene)).toBeGreaterThan(0);
    for (let t = 0; t < 0.5; t += DT) fx.update(DT);
    expect(visibleRings(scene)).toBe(0);
    fx.dispose();
  });

  it('a sour-flare shows a green ring that is hidden after 0.5 s', () => {
    const scene = new THREE.Scene();
    const fx = createCombatFx(scene);
    fx.impact(0, 0, 0, 'sour-flare', false);
    expect(visibleRings(scene)).toBeGreaterThan(0);
    for (let t = 0; t < 0.5; t += DT) fx.update(DT);
    expect(visibleRings(scene)).toBe(0);
    fx.dispose();
  });

  it('trail + endTrail does not throw and the ribbon hides after 0.3 s', () => {
    const scene = new THREE.Scene();
    const fx = createCombatFx(scene);
    const ribbonVisible = () => scene.children.some(
      (c) => c instanceof THREE.Mesh && c.geometry.type === 'BufferGeometry' && c.visible,
    );
    expect(() => {
      for (let i = 0; i < 5; i++) fx.trail(i * 0.1, 1, 0, 0xffffff);
      fx.endTrail();
    }).not.toThrow();
    expect(ribbonVisible()).toBe(true);
    for (let t = 0; t < 0.3; t += DT) fx.update(DT);
    expect(ribbonVisible()).toBe(false);
    fx.dispose();
  });

  it('dispose removes every child it added', () => {
    const scene = new THREE.Scene();
    const fx = createCombatFx(scene);
    expect(scene.children.length).toBeGreaterThan(0);
    fx.dispose();
    expect(scene.children.length).toBe(0);
  });
});
