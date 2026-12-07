// Chunked heightfield terrain from the kernel's ELEVATION plane. E1 stub; E4.1 fills it.
import type * as THREE from 'three';
import type { KernelViews } from '../sim/kernelStream';
import type { Vec3 } from '../game/types';

export function createTerrain(scene: THREE.Scene): {
  update(center: Vec3, views: KernelViews, originX: number, originY: number): void;
  heightAt(x: number, z: number): number;
  dispose(): void;
} {
  void scene;
  return { update() {}, heightAt: () => 0, dispose() {} };
}
