import * as THREE from 'three';
import { buildPrefab, getPrefab } from '@lawn/prefabs';
import { createGnomeModel, type GnomeLook } from '@lawn/gnome';
import type { Box } from '../types';

/** A prefab measured once: its scale, its yaw and its footprint around the origin. */
interface Measure { id: string; s: number; yaw: number; hw: number; hd: number; ox: number; oz: number }

/** Draw all the instances of one prefab as one InstancedMesh per part (no mesh per lamp). */
export function instanceParts(
  scene: THREE.Scene,
  template: THREE.Group,
  placements: THREE.Matrix4[],
): { meshes: THREE.InstancedMesh[]; partMatrices: THREE.Matrix4[] } {
  const meshes: THREE.InstancedMesh[] = [];
  const partMatrices: THREE.Matrix4[] = [];
  if (placements.length === 0) return { meshes, partMatrices };
  template.updateMatrixWorld(true);
  const parts: THREE.Mesh[] = [];
  template.traverse((o) => { if (o instanceof THREE.Mesh) parts.push(o); });
  for (const part of parts) {
    const inst = new THREE.InstancedMesh(part.geometry, part.material as THREE.Material, placements.length);
    const local = new THREE.Matrix4();
    placements.forEach((m, i) => {
      local.multiplyMatrices(m, part.matrixWorld);
      inst.setMatrixAt(i, local);
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = true;
    inst.receiveShadow = true;
    scene.add(inst);
    meshes.push(inst);
    partMatrices.push(part.matrixWorld.clone());
  }
  return { meshes, partMatrices };
}

// Prefab measuring. Each prefab's local box is read once at scale 1, then the scaled, rotated footprint is worked out
// without building it, so a placement can be rejected before any mesh exists.
const protoCache = new Map<string, THREE.Box3>();
function localBox(id: string): THREE.Box3 {
  let b = protoCache.get(id);
  if (!b) {
    b = new THREE.Box3().setFromObject(buildPrefab(id, { lights: false }));
    protoCache.set(id, b);
  }
  return b;
}

export function measure(id: string, how: { scale: number } | { footprint: number }, yaw: number): Measure {
  const lb = localBox(id);
  const sx = lb.max.x - lb.min.x;
  const sz = lb.max.z - lb.min.z;
  const s = 'scale' in how ? how.scale : how.footprint / Math.max(sx, sz);
  const c = Math.cos(yaw);
  const sn = Math.sin(yaw);
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const x0 of [lb.min.x, lb.max.x]) {
    for (const z0 of [lb.min.z, lb.max.z]) {
      const x = x0 * s;
      const z = z0 * s;
      // Three.js rotation.y: x' = c*x + s*z, z' = -s*x + c*z.
      const rx = c * x + sn * z;
      const rz = -sn * x + c * z;
      minX = Math.min(minX, rx); maxX = Math.max(maxX, rx);
      minZ = Math.min(minZ, rz); maxZ = Math.max(maxZ, rz);
    }
  }
  return { id, s, yaw, hw: (maxX - minX) / 2, hd: (maxZ - minZ) / 2, ox: -(minX + maxX) / 2, oz: -(minZ + maxZ) / 2 };
}

/** Build a measured prefab with its footprint centred on (cx, cz). */
export function instantiate(scene: THREE.Scene, m: Measure, cx: number, cz: number, tint?: number, lights = true): THREE.Group {
  const g = buildPrefab(m.id, { lights, ...(tint !== undefined ? { tint } : {}) });
  g.scale.setScalar(m.s);
  g.rotation.y = m.yaw;
  g.position.set(cx + m.ox, 0, cz + m.oz);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; }
  });
  scene.add(g);
  return g;
}

export function boxOf(g: THREE.Group): Box {
  g.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(g);
  return { minX: bb.min.x, maxX: bb.max.x, minZ: bb.min.z, maxZ: bb.max.z, h: bb.max.y };
}

/** Instantiate a prefab if registered in @lawn/prefabs; returns null if not yet available. */
export function tryInstantiate(
  scene: THREE.Scene, id: string, how: { scale: number } | { footprint: number },
  cx: number, cz: number, yaw: number, tint?: number,
): THREE.Group | null {
  if (!getPrefab(id)) return null;
  return instantiate(scene, measure(id, how, yaw), cx, cz, tint);
}

/** Put a prefab on the ground at (x, y, z) facing yaw (0 faces +z); shadows on. */
export function dropProp(scene: THREE.Scene, id: string, x: number, y: number, z: number, yaw = 0, scale = 1): THREE.Group | null {
  if (!getPrefab(id)) return null;
  const g = buildPrefab(id, { lights: false });
  g.scale.setScalar(scale);
  g.position.set(x, y, z);
  g.rotation.y = yaw;
  g.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g);
  return g;
}

/** A static ambient gnome (a doorman, a bouncer): built, posed once and left standing. */
export function standGnome(scene: THREE.Scene, look: GnomeLook, x: number, y: number, z: number, yaw: number, size = 1): void {
  // createGnomeModel directly (not gnomes.ts makeGnome): tests that mock ./gnomes build the world too.
  const model = createGnomeModel(look);
  model.object.scale.setScalar(size);
  model.object.position.set(x, y, z);
  model.object.rotation.y = yaw;
  model.object.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true; });
  scene.add(model.object);
}