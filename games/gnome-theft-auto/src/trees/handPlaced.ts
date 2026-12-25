// Height variation for hand-placed trees (W4-21): measures a tree prefab once, then scales a placed piece through `handTreeScale`.
import * as THREE from 'three';
import { buildPrefab } from '@lawn/prefabs';
import { handTreeScale, type HandTreeArea } from './heights';

/** The prefabs that count as trees when a level places them by hand. */
export const HAND_TREE_IDS: ReadonlySet<string> = new Set(['euro-plane-tree', 'giant-oak', 'broadleaf-tree', 'croft-apple-tree', 'palm-tree']);

const unitHeights = new Map<string, number>();
/** A tree prefab's height at scale 1, in metres. */
export function treeUnitHeight(id: string): number {
  let h = unitHeights.get(id);
  if (h === undefined) {
    h = new THREE.Box3().setFromObject(buildPrefab(id, { lights: false })).max.y;
    unitHeights.set(id, h);
  }
  return h;
}

type Placed = { x: number; z: number; scale?: number } & ({ prefab: string } | { id: string });

/** A copy of a hand-placed tree with its scale varied by position (other prefabs come back as they are). The tree does not move. */
export function varyHandTree<T extends Placed>(area: HandTreeArea, p: T): T {
  const id = 'prefab' in p ? p.prefab : p.id;
  if (!HAND_TREE_IDS.has(id)) return p;
  return { ...p, scale: handTreeScale(area, p.x, p.z, p.scale ?? 1, treeUnitHeight(id)) };
}
