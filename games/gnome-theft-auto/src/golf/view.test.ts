import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createGolfView } from './view';
import { ballWorld, newRound } from './round';

function setup() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
  return { scene, camera, view: createGolfView(scene, camera) };
}

describe('golf view', () => {
  it('puts the ball on the tee and hides it for a null round', () => {
    const { scene, view } = setup();
    const s = newRound(1, 0);
    view.update(0.016, s);
    const ball = scene.getObjectByName('golf-view')!.children[0];
    const b = ballWorld(s);
    expect(ball.visible).toBe(true);
    expect(ball.position.x).toBeCloseTo(b.x, 3);
    expect(ball.position.z).toBeCloseTo(b.z, 3);
    view.update(0.016, null);
    expect(ball.visible).toBe(false);
    view.dispose();
  });

  it('drives the camera only while aiming or in flight, behind the ball', () => {
    const { camera, view } = setup();
    const s = newRound(1, 0);
    s.phase = 'walk';
    expect(view.applyCamera(s, 1)).toBe(false);
    s.phase = 'aim';
    s.aimYaw = 0.7;
    view.update(0.016, s);
    expect(view.applyCamera(s, 10)).toBe(true);
    for (let i = 0; i < 40; i++) view.applyCamera(s, 10); // the 30 m step clamp needs a few frames from the origin
    const b = ballWorld(s);
    const along = (b.x - camera.position.x) * Math.sin(0.7) + (b.z - camera.position.z) * Math.cos(0.7);
    expect(along).toBeGreaterThan(3);
    expect(view.applyCamera(null, 1)).toBe(false);
    view.dispose();
  });

  it('pointer(): a ball ahead projects near the centre, one behind the camera is off screen', () => {
    const { camera, view } = setup();
    const s = newRound(1, 0);
    s.phase = 'walk';
    const b = ballWorld(s);
    camera.position.set(b.x, b.y + 1, b.z - 10);
    camera.lookAt(b.x, b.y + 0.3, b.z);
    camera.updateMatrixWorld(true);
    const p = view.pointer(s, { x: b.x, z: b.z - 10 }, 800, 600)!;
    expect(p.onScreen).toBe(true);
    expect(Math.abs(p.x - 400)).toBeLessThan(40);
    expect(Math.abs(p.y - 300)).toBeLessThan(60);
    expect(p.metres).toBeCloseTo(10, 3);
    camera.position.set(b.x, b.y + 1, b.z + 10);
    camera.lookAt(b.x, b.y + 1, b.z + 20);
    camera.updateMatrixWorld(true);
    const q = view.pointer(s, { x: b.x, z: b.z + 10 }, 800, 600)!;
    expect(q.onScreen).toBe(false);
    s.phase = 'holed';
    expect(view.pointer(s, { x: 0, z: 0 }, 800, 600)).toBeNull();
    expect(view.pointer(null, { x: 0, z: 0 }, 800, 600)).toBeNull();
    view.dispose();
  });
});
