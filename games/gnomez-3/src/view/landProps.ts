// Land-use props (world revamp 2): golf flagsticks, tee markers and bunker rakes; allotment beds, cold frames and
// water butts; benches and noticeboards on commons; walls and scarecrows in pasture and farmland. Streamed in 64 m
// cells near the player as static prefab batches. STUB from the foundation: the land-props issue fills it in.
import type * as THREE from 'three';
import type { KernelViews } from '../sim/kernelStream';
import type { MacroWorld } from '../world/types';
import type { Vec3 } from '../game/types';

export function createLandProps(scene: THREE.Scene, world: MacroWorld, heightAt: (x: number, z: number) => number): {
  /** Same arguments as nature.update: scene-local centre, kernel views, window origin in WORLD tiles. */
  update(center: Vec3, views: KernelViews, originX: number, originY: number): void;
  dispose(): void;
} {
  void scene; void world; void heightAt;
  return { update() {}, dispose() {} };
}
