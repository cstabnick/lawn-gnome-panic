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

/**
 * Occlusion fade (E9): trees and canopies between the chase camera and the player or vehicle fade out.
 * A capsule of `radius` m round the segment camera -> target. Not applied within `camSkip` m after the camera,
 * nor within `targetSkip` m before the target (the player's own surroundings stay). Visibility is `minVis`
 * inside the radius and eases back to 1 over `falloff` m outside it.
 */
export const OCCLUSION_FADE = { radius: 3, falloff: 1.5, minVis: 0.12, camSkip: 0.5, targetSkip: 2 } as const;

/**
 * Visibility 0..1 (1 = fully visible) of a point under the occlusion fade. The GLSL in patchNatureFade is the same formula:
 *   ab = b - a; L = |ab|; d = ab / L; along = dot(p - a, d);
 *   if (along < camSkip || along > L - targetSkip) return 1;   // also 1 when L is too short for the gate
 *   perp = |(p - a) - d * along|;
 *   return mix(minVis, 1, smoothstep(radius, radius + falloff, perp));
 */
export function occlusionFade(px: number, py: number, pz: number, cam: Vec3, target: Vec3): number {
  const { radius, falloff, minVis, camSkip, targetSkip } = OCCLUSION_FADE;
  const abx = target.x - cam.x;
  const aby = target.y - cam.y;
  const abz = target.z - cam.z;
  const L = Math.hypot(abx, aby, abz);
  if (L < 1e-6) return 1;
  const dx = abx / L;
  const dy = aby / L;
  const dz = abz / L;
  const rx = px - cam.x;
  const ry = py - cam.y;
  const rz = pz - cam.z;
  const along = rx * dx + ry * dy + rz * dz;
  if (along < camSkip || along > L - targetSkip) return 1;
  const perp = Math.hypot(rx - dx * along, ry - dy * along, rz - dz * along);
  const t = Math.min(1, Math.max(0, (perp - radius) / falloff));
  return minVis + (1 - minVis) * t * t * (3 - 2 * t);
}

/** Shared by every fade material of one createNature: one object, so one update per frame, not per cell. */
interface OcclusionUniforms {
  id: number;
  uCam: { value: THREE.Vector3 };
  uTarget: { value: THREE.Vector3 };
  uOn: { value: number };
}

interface Cell { sig: number; group: THREE.Group }

let natureInstances = 0;

/**
 * Adds a dithered discard on the view-space distance from the camera, and on the occlusion capsule (see occlusionFade).
 * Nature materials are shared through the prefab cache, so this only ever runs on a clone (see fadeMaterial), never on a shared material.
 */
function patchNatureFade(mat: THREE.Material, occ: OcclusionUniforms): void {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uNatureCam = occ.uCam;
    shader.uniforms.uNatureTarget = occ.uTarget;
    shader.uniforms.uNatureOn = occ.uOn;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vNatureView;\nvarying vec3 vNatureWorld;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  vNatureView = -mvPosition.xyz;
  vec4 natureW = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  natureW = instanceMatrix * natureW;
  #endif
  vNatureWorld = (modelMatrix * natureW).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vNatureView;
varying vec3 vNatureWorld;
uniform vec3 uNatureCam;
uniform vec3 uNatureTarget;
uniform float uNatureOn;
// Same formula as occlusionFade() in TypeScript (radius 3, falloff 1.5, minVis 0.12, camSkip 0.5, targetSkip 2).
float natureOcclusion(vec3 p, vec3 a, vec3 b) {
  vec3 ab = b - a;
  float L = length(ab);
  if (L < 1e-6) return 1.0;
  vec3 d = ab / L;
  float along = dot(p - a, d);
  if (along < ${OCCLUSION_FADE.camSkip.toFixed(2)} || along > L - ${OCCLUSION_FADE.targetSkip.toFixed(2)}) return 1.0;
  float perp = length((p - a) - d * along);
  return mix(${OCCLUSION_FADE.minVis.toFixed(2)}, 1.0, smoothstep(${OCCLUSION_FADE.radius.toFixed(2)}, ${(OCCLUSION_FADE.radius + OCCLUSION_FADE.falloff).toFixed(2)}, perp));
}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  float camD = length(vNatureView);
  float fadeK = smoothstep(${NATURE_FADE.near.toFixed(2)}, ${NATURE_FADE.far.toFixed(2)}, camD);
  if (uNatureOn > 0.5) fadeK = min(fadeK, natureOcclusion(vNatureWorld, uNatureCam, uNatureTarget));
  if (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) > fadeK) discard;`);
  };
  // One program per createNature instance: its materials bind this instance's uniform objects.
  mat.customProgramCacheKey = () => `nature-fade-${occ.id}`;
  mat.needsUpdate = true;
}

/** A private copy of a prefab material with the near-camera and occlusion fade. Freed with its cell. */
function fadeMaterial(src: THREE.Material, occ: OcclusionUniforms): THREE.Material {
  const mat = src.clone();
  mat.userData.natureFade = true;
  patchNatureFade(mat, occ);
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
function buildCellGroup(
  placements: readonly Placement[],
  heightAt: (x: number, z: number) => number,
  occ: OcclusionUniforms,
): THREE.Group {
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
    if (!fade) { fade = fadeMaterial(inst.material, occ); fades.set(inst.material, fade); }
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
  /** World seed (world revamp: the nature-areas issue uses it for the area mix). */
  seed = 0,
): {
  update(center: Vec3, views: KernelViews, originX: number, originY: number): void;
  /** E9: the point the camera looks at (scene-local metres, null = none) and the camera position; trees and canopies on the line camera -> target fade out. */
  setOcclusion(camera: Vec3 | null, target: Vec3 | null): void;
  dispose(): void;
} {
  const root = new THREE.Group();
  root.name = 'nature';
  scene.add(root);
  const cells = new Map<string, Cell>();
  let lastOx = Number.NaN;
  let lastOy = Number.NaN;
  const occ: OcclusionUniforms = {
    id: natureInstances++,
    uCam: { value: new THREE.Vector3() },
    uTarget: { value: new THREE.Vector3() },
    uOn: { value: 0 },
  };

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
    setOcclusion(camera, target) {
      if (camera && target) {
        occ.uCam.value.set(camera.x, camera.y, camera.z);
        occ.uTarget.value.set(target.x, target.y, target.z);
        occ.uOn.value = 1;
      } else {
        occ.uOn.value = 0;
      }
    },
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
        const group = buildCellGroup(placements, heightAt, occ);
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
