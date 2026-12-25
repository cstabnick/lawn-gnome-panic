// Test-only: build the whole world for the CX1 collision audit, with every static prefab batch captured (placements and
// the group the builder returned). A test that uses buildAuditWorld must first mock the two batch builders:
//
//   vi.mock('@lawn/prefabs', async (orig) => (await import('./testing/auditWorld')).wrapPrefabs(await orig()));
//   vi.mock('./cull', async (orig) => (await import('./testing/auditWorld')).wrapCull(await orig()));
import * as THREE from 'three';
import type { StaticPrefabPlacement } from '@lawn/prefabs';
import type { World } from '../types';
import type { CapturedBatch } from './collisionAudit';

export const captured: CapturedBatch[] = [];

type Prefabs = typeof import('@lawn/prefabs');
type Cull = typeof import('../engine/cull');

export function wrapPrefabs(mod: Prefabs): Prefabs {
  return {
    ...mod,
    buildStaticPrefabs: (placements: readonly StaticPrefabPlacement[], opts?: Parameters<Prefabs['buildStaticPrefabs']>[1]) => {
      const g = mod.buildStaticPrefabs(placements, opts);
      // One cell of a buildStaticCells batch ("forest-scenery:3,-1"): the whole batch is captured by wrapCull.
      if (!opts?.name?.includes(':')) captured.push({ name: opts?.name ?? '', items: placements.map((p) => ({ ...p })), group: g });
      return g;
    },
  };
}

export function wrapCull(mod: Cull): Cull {
  return {
    ...mod,
    buildStaticCells: (placements: readonly StaticPrefabPlacement[], opts?: Parameters<Cull['buildStaticCells']>[1]) => {
      const g = mod.buildStaticCells(placements, opts);
      captured.push({ name: opts?.name ?? '', items: placements.map((p) => ({ ...p })), group: g });
      return g;
    },
  };
}

/** The world as app.ts builds it (buildWorld, then the skyways), with the captured static batches. */
export async function buildAuditWorld(): Promise<{ scene: THREE.Scene; world: World; batches: CapturedBatch[] }> {
  const { buildWorld } = await import('../worldBuild/world');
  const { installSkyways } = await import('../highways/install');
  captured.length = 0;
  const scene = new THREE.Scene();
  const world = buildWorld(scene, null as unknown as THREE.WebGLRenderer);
  installSkyways(scene, world);
  return { scene, world, batches: [...captured] };
}
