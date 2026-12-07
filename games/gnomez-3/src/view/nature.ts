// Trees and props as instanced prefab meshes. E1 stub; E4.3 fills it.
import type * as THREE from 'three';
import type { KernelViews } from '../sim/kernelStream';
import type { Vec3 } from '../game/types';

export function createNature(scene: THREE.Scene): {
  update(center: Vec3, views: KernelViews, originX: number, originY: number): void;
  dispose(): void;
} {
  void scene;
  return { update() {}, dispose() {} };
}
