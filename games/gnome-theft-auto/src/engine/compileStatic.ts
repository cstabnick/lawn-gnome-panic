// Merges the static meshes of a three.js subtree into a few draw objects per cell: one merged mesh per (cell, cull class,
// material key, castShadow). The source subtree is not changed; the caller removes or hides it and adds `object` instead.
// Moving, skinned, transparent and tagged things are left in the source subtree (see `kept`).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { boundsOf, classBySize, type CullClass } from '../cull';
import { materialKey } from './materialKey';

export interface CompiledBatch {
  /** One merged mesh: all the source meshes of one cell, one material key, one cull class. */
  object: THREE.Mesh;
  /** Cell index (floor(x / cell)) of the batch. */
  cx: number;
  /** Cell index (floor(z / cell)) of the batch. */
  cz: number;
  cullClass: CullClass;
  castShadow: boolean;
  /** Source meshes merged into this batch. */
  sourceCount: number;
}

export interface CompiledStatic {
  /** Add this to the scene instead of the source subtree. It holds only merged batches (no children that move). */
  readonly object: THREE.Group;
  /** One entry per batch; the caller registers each `object` with registerCull(batch.object, batch.cullClass). */
  readonly batches: readonly CompiledBatch[];
  /** Objects left alone, still in the source subtree, with the reason. */
  readonly kept: readonly { object: THREE.Object3D; why: 'dynamic' | 'skinned' | 'transparent' | 'tagged' | 'no-geometry' | 'unmergeable' }[];
  /** Counts for the build log and the tests. */
  readonly stats: {
    nodesIn: number;          // every Object3D under the root, the root included
    meshesIn: number;         // meshes compiled (not kept)
    trianglesIn: number;      // triangles of the compiled meshes before
    trianglesOut: number;     // triangles in the batches after
    geometryBytesIn: number;  // sum of the source geometry attribute bytes (position, normal, uv, index)
    geometryBytesOut: number; // the same for the batch geometries
    materialsIn: number;      // distinct material objects among the compiled meshes
    materialsOut: number;     // distinct material keys (= batches' distinct materials)
    batches: number;
  };
}

export interface CompileStaticOptions {
  /** Cell edge in metres. Default 128. */
  cell?: number;
  /** Return true to keep this object as it is (its subtree is not compiled). */
  keep?: (o: THREE.Object3D) => boolean;
  /** Name of the returned group. */
  name: string;
}

interface Bucket {
  key: string;
  cellX: number;
  cellZ: number;
  cullClass: CullClass;
  castShadow: boolean;
  receiveShadow: boolean;
  material: THREE.Material;
  materialKey: string;
  geometries: THREE.BufferGeometry[];
  /** The source meshes, kept in place if their bucket cannot be merged. */
  sources: THREE.Object3D[];
  tris: number;
  bytes: number;
  sourceCount: number;
}

const BYTE_ATTRIBUTES = ['position', 'normal', 'uv'] as const;

function triangles(g: THREE.BufferGeometry): number {
  return Math.floor(g.index ? g.index.count / 3 : (g.attributes.position?.count ?? 0) / 3);
}

function geometryBytes(g: THREE.BufferGeometry): number {
  let n = 0;
  for (const name of BYTE_ATTRIBUTES) {
    const a = g.attributes[name] as THREE.BufferAttribute | undefined;
    if (a) n += a.array.byteLength;
  }
  if (g.index) n += g.index.array.byteLength;
  return n;
}

function mergeBucket(geometries: THREE.BufferGeometry[], key: string): THREE.BufferGeometry | null {
  // mergeGeometries needs every input indexed or none; convert the indexed ones when a bucket mixes both.
  const mixed = geometries.some((g) => g.index) && geometries.some((g) => !g.index);
  const list = mixed ? geometries.map((g) => (g.index ? g.toNonIndexed() : g)) : geometries;
  const merged = mergeGeometries(list, false);
  // Null when the attributes differ in type or count (e.g. a Uint16 colour in one piece and Float32 in another).
  // The caller keeps those pieces in place rather than failing the whole pass.
  void key;
  return merged;
}

function compareKeys(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function compileStatic(root: THREE.Object3D, opts: CompileStaticOptions): CompiledStatic {
  root.updateWorldMatrix(true, true);
  const cell = opts.cell ?? 128;
  const kept: { object: THREE.Object3D; why: CompiledStatic['kept'][number]['why'] }[] = [];
  const buckets = new Map<string, Bucket>();
  const sourceMaterialCount = new Map<THREE.Material, number>();
  let nodesIn = 0;
  let meshesIn = 0;
  let trianglesIn = 0;
  let geometryBytesIn = 0;

  root.traverse(() => {
    nodesIn++;
  });

  const visit = (o: THREE.Object3D): void => {
    if (opts.keep?.(o) || o.userData.cullCells) {
      kept.push({ object: o, why: 'tagged' });
      return;
    }
    if (o.userData.dynamic) {
      kept.push({ object: o, why: 'dynamic' });
      return;
    }
    if ((o as THREE.Light).isLight || (o as THREE.Camera).isCamera || (o as THREE.InstancedMesh).isInstancedMesh) {
      kept.push({ object: o, why: 'tagged' });
      return;
    }
    if ((o as THREE.SkinnedMesh).isSkinnedMesh) {
      kept.push({ object: o, why: 'skinned' });
      return;
    }
    if (!(o as THREE.Mesh).isMesh) {
      for (const c of o.children) visit(c);
      return;
    }

    const mesh = o as THREE.Mesh;
    const mats = mesh.material;
    const list = Array.isArray(mats) ? mats : [mats];
    const geom = mesh.geometry as THREE.BufferGeometry | undefined;
    if (!geom || !geom.attributes.position) {
      kept.push({ object: o, why: 'no-geometry' });
      return;
    }
    if (list.some((m) => m.transparent === true)) {
      kept.push({ object: o, why: 'transparent' });
      return;
    }
    if (Array.isArray(mats)) {
      // Multi-material meshes need group-aware merging, which is not done here: left as they are.
      kept.push({ object: o, why: 'tagged' });
      return;
    }
    const b = boundsOf(mesh);
    if (!b) {
      kept.push({ object: o, why: 'no-geometry' });
      return;
    }
    const [cx, cz, r, h] = b;
    const cellX = Math.floor(cx / cell);
    const cellZ = Math.floor(cz / cell);
    const cullClass = classBySize(r, h);
    const castShadow = mesh.castShadow;
    const mk = materialKey(mats);
    const key = `${cellX},${cellZ}|${cullClass}|${mk}|${castShadow}`;

    const worldGeom = geom.clone();
    worldGeom.applyMatrix4(mesh.matrixWorld);

    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        key, cellX, cellZ, cullClass, castShadow, receiveShadow: mesh.receiveShadow,
        material: mats, materialKey: mk, geometries: [], sources: [], tris: 0, bytes: 0, sourceCount: 0,
      };
      buckets.set(key, bucket);
    }
    bucket.geometries.push(worldGeom);
    bucket.sources.push(o);
    bucket.tris += triangles(geom);
    bucket.bytes += geometryBytes(geom);
    bucket.sourceCount++;

    meshesIn++;
    trianglesIn += triangles(geom);
    geometryBytesIn += geometryBytes(geom);
    sourceMaterialCount.set(mats as THREE.Material, (sourceMaterialCount.get(mats as THREE.Material) ?? 0) + 1);

    for (const c of o.children) visit(c);
  };
  visit(root);

  const group = new THREE.Group();
  group.name = opts.name;
  const batches: CompiledBatch[] = [];
  const outKeys = new Set<string>();
  let trianglesOut = 0;
  let geometryBytesOut = 0;

  const sortedKeys = [...buckets.keys()].sort(compareKeys);
  for (const k of sortedKeys) {
    const bucket = buckets.get(k)!;
    const merged = mergeBucket(bucket.geometries, k);
    if (!merged) {
      for (const src of bucket.sources) {
        kept.push({ object: src, why: 'unmergeable' });
        meshesIn--;
        trianglesIn -= triangles((src as THREE.Mesh).geometry as THREE.BufferGeometry);
        geometryBytesIn -= geometryBytes((src as THREE.Mesh).geometry as THREE.BufferGeometry);
        const m = (src as THREE.Mesh).material as THREE.Material;
        sourceMaterialCount.set(m, (sourceMaterialCount.get(m) ?? 1) - 1);
      }
      continue;
    }
    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    mesh.frustumCulled = false;
    mesh.name = `${opts.name}-c${bucket.cellX}_${bucket.cellZ}-${bucket.cullClass}`;
    mesh.userData.compiledStatic = true;
    group.add(mesh);
    batches.push({
      object: mesh,
      cx: bucket.cellX,
      cz: bucket.cellZ,
      cullClass: bucket.cullClass,
      castShadow: bucket.castShadow,
      sourceCount: bucket.sourceCount,
    });
    trianglesOut += triangles(merged);
    geometryBytesOut += geometryBytes(merged);
    outKeys.add(bucket.materialKey);
  }

  return {
    object: group,
    batches,
    kept,
    stats: {
      nodesIn,
      meshesIn,
      trianglesIn,
      trianglesOut,
      geometryBytesIn,
      geometryBytesOut,
      materialsIn: [...sourceMaterialCount.values()].filter((n) => n > 0).length,
      materialsOut: outKeys.size,
      batches: batches.length,
    },
  };
}
