// Buildings with interiors, extruded from planBuilding floor plans. E1 stub; E4.2 fills it.
import type * as THREE from 'three';
import type { Lot } from '../world/types';
import type { Vec3 } from '../game/types';

export interface Box { minX: number; minY: number; minZ: number; maxX: number; maxY: number; maxZ: number }

export function createBuildings(scene: THREE.Scene): {
  update(center: Vec3, lots: Lot[], originX: number, originY: number): void;
  colliders(): Box[];
  dispose(): void;
} {
  void scene;
  return { update() {}, colliders: () => [], dispose() {} };
}
