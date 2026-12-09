// Wires the incremental matrix update (matrixWalk.ts, matrixWatch.ts) to the game's scene and its culler.
//   ?matrixwalk=0    three's own walk of every node, every frame
//   ?matrixwatch=0   the incremental walk without write traps: every unit is scanned every frame
import type * as THREE from 'three';
import { cullable, culledNow, cullPassActive, setCullListeners } from './cull';
import { installMatrixWalk } from './matrixWalk';

export interface SceneMatrices {
  /** For the ?perf overlay: how much of the scene the last matrix update touched. */
  text(): string;
}

export function installSceneMatrices(scene: THREE.Object3D, params: URLSearchParams): SceneMatrices {
  if (params.get('matrixwalk') === '0') return { text: () => 'three' };
  const walk = installMatrixWalk(scene, {
    skip: culledNow, canSkip: cullable, skipActive: cullPassActive,
    watchAfter: params.get('matrixwatch') === '0' ? 0 : undefined,
  });
  setCullListeners(walk.invalidate, walk.wake);
  // tools/gta-matrix-walk.mjs reads the stats from here.
  if (params.has('debug')) (globalThis as { __gtaMatrixWalk?: unknown }).__gtaMatrixWalk = walk;
  return {
    text() {
      const m = walk.stats();
      return `${m.updated} moved, ${m.scanned}/${m.nodes} scanned, ${m.asleep} asleep, ${m.rebuilt} rebuilt`;
    },
  };
}
