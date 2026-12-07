// Counts what a three.js scene will cost to draw: meshes, instances, shadow casters, transparent draws, lights,
// skinned meshes and points/lines. Only visible branches are walked (an invisible subtree is skipped, as three skips it).
// Duck-typed on the `isMesh` / `isLight` ... flags so the unit test can pass plain objects.
import type * as THREE from 'three';

export interface Census {
  meshes: number;
  instanced: number;
  instances: number;
  casters: number;
  transparent: number;
  lights: number;
  skinned: number;
  points: number;
}

export function emptyCensus(): Census {
  return { meshes: 0, instanced: 0, instances: 0, casters: 0, transparent: 0, lights: 0, skinned: 0, points: 0 };
}

interface CensusNode {
  visible?: boolean;
  children?: CensusNode[];
  castShadow?: boolean;
  count?: number;
  material?: { transparent?: boolean } | Array<{ transparent?: boolean }>;
  isMesh?: boolean;
  isInstancedMesh?: boolean;
  isSkinnedMesh?: boolean;
  isLight?: boolean;
  isPoints?: boolean;
  isLine?: boolean;
}

function isTransparent(material: CensusNode['material']): boolean {
  if (!material) return false;
  if (Array.isArray(material)) {
    for (const m of material) if (m?.transparent) return true;
    return false;
  }
  return material.transparent === true;
}

/** Walks the visible part of `root` and returns the counts (into `out` when given, to avoid allocating). */
export function takeCensus(root: THREE.Object3D, out?: Census): Census {
  const c = out ?? emptyCensus();
  c.meshes = 0; c.instanced = 0; c.instances = 0; c.casters = 0;
  c.transparent = 0; c.lights = 0; c.skinned = 0; c.points = 0;
  const stack: CensusNode[] = [root as unknown as CensusNode];
  while (stack.length > 0) {
    const obj = stack.pop() as CensusNode;
    if (obj.visible === false) continue;
    if (obj.isMesh || obj.isInstancedMesh) {
      c.meshes++;
      if (obj.isInstancedMesh) {
        c.instanced++;
        c.instances += obj.count ?? 0;
      }
      if (obj.castShadow) c.casters++;
      if (isTransparent(obj.material)) c.transparent++;
      if (obj.isSkinnedMesh) c.skinned++;
    }
    if (obj.isLight) c.lights++;
    if (obj.isPoints || obj.isLine) c.points++;
    const kids = obj.children;
    if (kids) for (let i = 0; i < kids.length; i++) stack.push(kids[i]);
  }
  return c;
}

/** Compact one-line form, e.g. `m1200 i40(x3000) c300 t80 L4 sk12` (at most 60 chars). Zero counts are left out. */
export function censusText(c: Census): string {
  const parts: string[] = [`m${c.meshes}`];
  if (c.instanced) parts.push(`i${c.instanced}(x${c.instances})`);
  if (c.casters) parts.push(`c${c.casters}`);
  if (c.transparent) parts.push(`t${c.transparent}`);
  if (c.lights) parts.push(`L${c.lights}`);
  if (c.skinned) parts.push(`sk${c.skinned}`);
  if (c.points) parts.push(`p${c.points}`);
  return parts.join(' ').slice(0, 60);
}
