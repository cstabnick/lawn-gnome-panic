// Interior furniture view (world revamp): streams furnishLot() placements into the scene near the player as
// merged static prefab batches, and gives their colliders. STUB from the foundation: the furnishing issue fills it in.
import type * as THREE from 'three';
import type { Lot } from '../world/types';
import type { Vec3 } from '../game/types';
import type { Box } from './buildingsGeometry';

export function createFurniture(scene: THREE.Scene, heightAt: (x: number, z: number) => number): {
  /** `lots` in window-local tiles, as buildings.update gets them. */
  update(center: Vec3, lots: Lot[]): void;
  colliders(): Box[];
  dispose(): void;
} {
  void scene; void heightAt;
  return { update() {}, colliders: () => [], dispose() {} };
}
