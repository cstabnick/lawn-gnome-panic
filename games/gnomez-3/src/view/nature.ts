// Trees and props as instanced prefab meshes, streamed in 64 m cells around the camera.
// Scatter is a pure function of (world tile, kernel tile) in natureScatter.ts; this file builds and drops cells.
import * as THREE from 'three';
import { buildPrefab, buildPrefabInstances } from '@lawn/prefabs';
import type { KernelViews } from '../sim/kernelStream';
import type { Vec3 } from '../game/types';
import { WORLD3D } from '../config';
import {
  CELL_TILES, TREE_PREFABS, bandSig, scatterCell, type Placement,
} from './natureScatter';

/** Cells built per update() call at most. */
const BUILDS_PER_UPDATE = 2;
/** Trunk base sinks this far into the ground, metres. */
const SINK_M = 0.1;
/** Target height (m) of a tree at scale 1.0; Placement.scale 0.8..1.4 gives about 7.6..13.3 m. */
const TREE_NOMINAL_M = 9.5;

/** Near-camera fade for trees and props: fully hidden inside `near` m, fully drawn beyond `far` m (dithered). */
export const NATURE_FADE = { near: 1.5, far: 5.0 } as const;

interface Cell { sig: number; group: THREE.Group }

/**
 * Adds a dithered discard on the view-space distance from the camera. Nature materials are shared through the
 * prefab cache, so this only ever runs on a clone (see fadeMaterial), never on a shared material.
 */
function patchNatureFade(mat: THREE.Material): void {
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vNatureView;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvNatureView = -mvPosition.xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vNatureView;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  float camD = length(vNatureView);
  float fadeK = smoothstep(${NATURE_FADE.near.toFixed(2)}, ${NATURE_FADE.far.toFixed(2)}, camD);
  if (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) > fadeK) discard;`);
  };
  mat.customProgramCacheKey = () => 'nature-fade';
  mat.needsUpdate = true;
}

/** A private copy of a prefab material with the near-camera fade. Freed with its cell. */
function fadeMaterial(src: THREE.Material): THREE.Material {
  const mat = src.clone();
  mat.userData.natureFade = true;
  patchNatureFade(mat);
  return mat;
}

/** Nominal scale per prefab id, measured once from its bounding box (cached; the geometry is shared). */
const nominalScale = new Map<string, number>();

function nominalFor(id: string): number {
  const cached = nominalScale.get(id);
  if (cached !== undefined) return cached;
  const box = new THREE.Box3().setFromObject(buildPrefab(id));
  const h = box.max.y - box.min.y;
  // Trees are scaled to TREE_NOMINAL_M tall; props keep their own size.
  const s = TREE_PREFABS.includes(id) && h > 0 ? TREE_NOMINAL_M / h : 1;
  nominalScale.set(id, s);
  return s;
}

/** Turns placements into one InstancedMesh group per prefab id. */
function buildCellGroup(placements: readonly Placement[], heightAt: (x: number, z: number) => number): THREE.Group {
  const byId = new Map<string, THREE.Matrix4[]>();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  for (const p of placements) {
    const y = heightAt(p.x, p.z) - (p.tree ? SINK_M : 0);
    const s = p.scale * nominalFor(p.prefab);
    q.setFromAxisAngle(up, p.yaw);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(p.x, y, p.z), q, new THREE.Vector3(s, s, s));
    let list = byId.get(p.prefab);
    if (!list) { list = []; byId.set(p.prefab, list); }
    list.push(m);
  }
  const group = new THREE.Group();
  for (const [id, matrices] of byId) group.add(buildPrefabInstances(id, matrices));
  // Fade copies, one per shared source material, so the prefab cache stays untouched.
  const fades = new Map<THREE.Material, THREE.Material>();
  group.traverse((o) => {
    const inst = o as THREE.InstancedMesh;
    if (!inst.isInstancedMesh || Array.isArray(inst.material)) return;
    let fade = fades.get(inst.material);
    if (!fade) { fade = fadeMaterial(inst.material); fades.set(inst.material, fade); }
    inst.material = fade;
  });
  return group;
}

/** Frees the per-instance buffers of a cell and its fade material copies. The prefab's shared geometry and materials are never touched. */
function disposeCell(group: THREE.Group): void {
  group.traverse((o) => {
    const inst = o as THREE.InstancedMesh;
    if (!inst.isInstancedMesh) return;
    inst.dispose();
    if (!Array.isArray(inst.material) && inst.material.userData.natureFade) inst.material.dispose();
  });
}

export function createNature(
  scene: THREE.Scene,
  heightAt: (x: number, z: number) => number = () => 0,
): {
  update(center: Vec3, views: KernelViews, originX: number, originY: number): void;
  dispose(): void;
} {
  const root = new THREE.Group();
  root.name = 'nature';
  scene.add(root);
  const cells = new Map<string, Cell>();
  let lastOx = Number.NaN;
  let lastOy = Number.NaN;

  function removeCell(key: string): void {
    const c = cells.get(key);
    if (!c) return;
    root.remove(c.group);
    disposeCell(c.group);
    cells.delete(key);
  }

  function clearAll(): void {
    for (const key of [...cells.keys()]) removeCell(key);
  }

  return {
    update(center, views, originX, originY) {
      if (originX !== lastOx || originY !== lastOy) {
        clearAll();
        lastOx = originX;
        lastOy = originY;
      }
      const viewM = WORLD3D.viewM;
      // Camera in world tiles (window-local tile = center / 2, plus origin).
      const camTx = originX + center.x / 2;
      const camTy = originY + center.z / 2;
      const reachT = viewM / 2 + CELL_TILES;
      const cx0 = Math.floor((camTx - reachT) / CELL_TILES);
      const cx1 = Math.floor((camTx + reachT) / CELL_TILES);
      const cy0 = Math.floor((camTy - reachT) / CELL_TILES);
      const cy1 = Math.floor((camTy + reachT) / CELL_TILES);

      // Wanted cells: centre within viewM. Cells outside the range are dropped.
      const wanted: { key: string; cx: number; cy: number; dist: number; sig: number }[] = [];
      for (let cy = cy0; cy <= cy1; cy++) {
        for (let cx = cx0; cx <= cx1; cx++) {
          const dx = (cx * CELL_TILES + CELL_TILES / 2 - camTx) * 2;
          const dz = (cy * CELL_TILES + CELL_TILES / 2 - camTy) * 2;
          const dist = Math.hypot(dx, dz);
          if (dist > viewM) continue;
          wanted.push({ key: `${cx},${cy}`, cx, cy, dist, sig: bandSig(dist) });
        }
      }
      const wantedKeys = new Set(wanted.map((w) => w.key));
      for (const key of [...cells.keys()]) if (!wantedKeys.has(key)) removeCell(key);

      // Rebuild cells whose band changed, then build missing ones, nearest first, at most BUILDS_PER_UPDATE.
      wanted.sort((a, b) => a.dist - b.dist);
      let budget = BUILDS_PER_UPDATE;
      for (const w of wanted) {
        const existing = cells.get(w.key);
        if (existing && existing.sig === w.sig) continue;
        if (budget <= 0) continue;
        budget--;
        if (existing) removeCell(w.key);
        const placements = scatterCell(w.cx, w.cy, originX, originY, views.tile, w.sig);
        const group = buildCellGroup(placements, heightAt);
        group.name = `nature:${w.key}`;
        root.add(group);
        cells.set(w.key, { sig: w.sig, group });
      }
    },
    dispose() {
      clearAll();
      scene.remove(root);
      lastOx = Number.NaN;
      lastOy = Number.NaN;
    },
  };
}
