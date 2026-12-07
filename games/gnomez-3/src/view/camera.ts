// Third-person over-shoulder chase camera. E1 stub; E4.6 fills it.
import type * as THREE from 'three';
import type { InputFrame, Vec3 } from '../game/types';
import type { Box } from './buildings';

export function createChaseCamera(camera: THREE.PerspectiveCamera): {
  update(target: Vec3, yaw: number, input: InputFrame, dt: number, colliders: Box[], heightAt: (x: number, z: number) => number): void;
} {
  void camera;
  return { update() {} };
}
