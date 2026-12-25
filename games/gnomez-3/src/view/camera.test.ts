import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { InputFrame } from '../game/types';
import type { Box } from './buildings';
import { CHASE, angleDelta, behindYaw, createChaseCamera, segmentBoxHit } from './camera';

const DT = 1 / 60;
const flat = () => 0;
const still: InputFrame = {
  moveX: 0, moveY: 0, lookX: 0, lookY: 0, sprint: false, crouch: false, jumpVault: false, use: false,
  attack: false, aim: false, map: false, board: false, enterExit: false,
  steer: 0, throttle: 0, brake: 0, handbrake: false, source: 'keyboard',
};
const walking: InputFrame = { ...still, moveY: 1 };
const origin = { x: 0, y: 0, z: 0 };

function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): Box {
  return { minX: x0, minY: y0, minZ: z0, maxX: x1, maxY: y1, maxZ: z1 };
}

function run(cam: ReturnType<typeof createChaseCamera>, seconds: number, step: (t: number) => void, colliders: Box[] = [], heightAt = flat, input: InputFrame = still, yawOf: (t: number) => number = () => 0) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) {
    const t = i * DT;
    step(t);
    cam.update(origin, yawOf(t), input, DT, colliders, heightAt);
  }
}

describe('pure helpers', () => {
  it('angleDelta takes the shortest way round', () => {
    expect(angleDelta(0, Math.PI / 2)).toBeCloseTo(Math.PI / 2);
    expect(angleDelta(Math.PI * 0.9, -Math.PI * 0.9)).toBeCloseTo(Math.PI * 0.2);
    expect(angleDelta(-Math.PI * 0.9, Math.PI * 0.9)).toBeCloseTo(-Math.PI * 0.2);
  });

  it('behindYaw normalises the target facing', () => {
    expect(Math.abs(behindYaw(3 * Math.PI))).toBeCloseTo(Math.PI);
    expect(behindYaw(-Math.PI / 2)).toBeCloseTo(-Math.PI / 2);
    expect(behindYaw(0.5)).toBeCloseTo(0.5);
  });

  it('segmentBoxHit reports entry t, or null on a miss', () => {
    const b = box(-1, -1, 4, 1, 1, 6);
    const hit = segmentBoxHit({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 10 }, b, 0);
    expect(hit).toBeCloseTo(0.4);
    expect(segmentBoxHit({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 3 }, b, 0)).toBeNull();
    expect(segmentBoxHit({ x: 0, y: 0, z: 0 }, { x: 5, y: 0, z: 0 }, b, 0)).toBeNull();
    // Padding inflates the box: a segment that stops just short now hits.
    expect(segmentBoxHit({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 3.8 }, b, 0.25)).not.toBeNull();
  });
});

describe('chase camera', () => {
  it('sits about 6 m behind the target once converged', () => {
    const camera = new THREE.PerspectiveCamera();
    const saved = CHASE.shoulder;
    CHASE.shoulder = 0;
    try {
      const cam = createChaseCamera(camera);
      run(cam, 3, () => {}, [], flat, still);
      const d = Math.hypot(camera.position.x, camera.position.z);
      expect(d).toBeGreaterThan(5.5);
      expect(d).toBeLessThan(6.5);
      expect(camera.position.z).toBeLessThan(0); // yaw 0 faces +Z, so the camera is at -Z
      expect(camera.fov).toBe(CHASE.fov);
    } finally {
      CHASE.shoulder = saved;
    }
  });

  it('pulls the camera in when a wall sits between the pivot and the camera', () => {
    const camera = new THREE.PerspectiveCamera();
    const cam = createChaseCamera(camera);
    const wall = [box(-5, -1, -3.1, 5, 6, -2.9)];
    run(cam, 2, () => {}, wall, flat, still);
    const d = Math.hypot(camera.position.x, camera.position.z);
    expect(d).toBeLessThan(3);
    expect(d).toBeGreaterThan(CHASE.minDistance - 0.5);
  });

  it('never drops below the terrain', () => {
    const camera = new THREE.PerspectiveCamera();
    const cam = createChaseCamera(camera);
    const high = () => 10;
    run(cam, 2, () => {}, [], high, still);
    expect(camera.position.y).toBeGreaterThanOrEqual(10 + CHASE.groundClearance - 1e-6);
  });

  it('drifts back behind the target after a pause while moving', () => {
    const camera = new THREE.PerspectiveCamera();
    const cam = createChaseCamera(camera);
    // Settle facing yaw 0 (camera at -Z), then turn the target to face +X (yaw PI/2).
    run(cam, 1, () => {}, [], flat, walking, () => 0);
    // A tiny look input resets the idle timer so the delay is measured from here.
    cam.update(origin, 0, { ...walking, lookX: 0.01 }, DT, [], flat);
    const before = camera.position.clone();
    // Before the 1.2 s delay the orbit must not move.
    run(cam, 1, () => {}, [], flat, walking, () => Math.PI / 2);
    expect(camera.position.distanceTo(before)).toBeLessThan(0.5);
    // After the delay and some drift time, the camera sits behind +X (x negative).
    run(cam, 4, () => {}, [], flat, walking, () => Math.PI / 2);
    expect(camera.position.x).toBeLessThan(-4);
    expect(Math.abs(camera.position.z)).toBeLessThan(1.5);
  });

  it('look input rotates the orbit', () => {
    const camera = new THREE.PerspectiveCamera();
    const saved = CHASE.shoulder;
    CHASE.shoulder = 0;
    try {
      const cam = createChaseCamera(camera);
      run(cam, 1, () => {}, [], flat, still);
      // Look right (lookX = 1 rad/s for 0.5 s) turns the orbit right: yaw goes down by 0.5 rad.
      const look: InputFrame = { ...still, lookX: 1 };
      run(cam, 0.5, () => {}, [], flat, look);
      run(cam, 0.2, () => {}, [], flat, still);
      // Camera offset from the target should point along -forward(-0.5) = (sin 0.5, cos 0.5) * -1.
      const dx = camera.position.x;
      const dz = camera.position.z;
      const angle = Math.atan2(-dx, -dz);
      expect(Math.abs(angle + 0.5)).toBeLessThan(0.08);
    } finally {
      CHASE.shoulder = saved;
    }
  });
});
