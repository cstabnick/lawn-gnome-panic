# GTA engine spike: stage 1 proof of concept

> Status: stopped. The spike measured no frame gain, so the compiler code (`src/engine/`, `?engine=1`, `?freeze=1`) was left out of the consolidation PR. This file is the record only; the code lives on PR 410 history.

Goal: a static scene compiler (`games/gnome-theft-auto/src/engine/`) that turns a built subtree into a few merged
draw objects per world cell, behind `?engine=1`, so that the scene's node count and the matrix walk drop at Turfton.
Design and pass/stop lines: `docs/design/gnome-theft-auto/engine-spike/README.md` ("Proof of concept outline").

| Epic | Done when | Issues |
|---|---|---|
| 1. Compiler and material keys (P2 and P3 merged) | `npm test -w games/gnome-theft-auto -- src/engine` passes; `tsc --noEmit` passes | 1 |
| 2. Turfton wiring behind `?engine=1` (P4), measurements (P5), go or stop (P6) | planner-owned, after epic 1 | - |

Epic 2 needs code read from `app.ts`, `buildWorld` and the quest stage sets, so it is planned after epic 1 lands.

## Epic 1: compiler and material keys

Depends on: none

~~~~text
Epic: 1. Compiler and material keys
Depends on: none

## Environment
Working directory: C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\bass (repo root). Node: if `node` is not found,
run `export PATH="/c/Program Files/nodejs:$PATH"`. Dependencies are installed. Do not run any dev server, browser or
build. Only `src/engine/` is yours; other workers are not editing the same game at the same time.
Repo rules: no new dependencies. Do not edit `src/cull.ts`, `src/app.ts` or anything under `assembly/` or
`src/wasm/`.

## Goal
Two new modules, `src/engine/materialKey.ts` and `src/engine/compileStatic.ts`, each with a test file, that merge
static meshes of a three.js subtree into a few draw objects per cell.

## Read first
- games/gnome-theft-auto/src/cull.ts: `classBySize(r, h)` (exported, returns a `CullClass`) and `boundsOf(obj)`
  (exported, returns `[cx, cz, r, height]` or null, and updates world matrices). Use them for cull classes.
- games/gnome-theft-auto/src/cull.test.ts: the test style (vitest, `describe`/`it`, `expect`).
- node_modules/three/examples/jsm/utils/BufferGeometryUtils.js: `mergeGeometries(geometries, useGroups)` (three 0.187).
  Import it as `import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';` (the repo already imports
  three addons; grep `src/biomes.ts` for the exact import used there and copy that form).

## Change
- `src/engine/materialKey.ts` (new):
  `export function materialKey(m: THREE.Material): string`. Returns the same string for two materials that render
  identically, and different strings otherwise. Include: `m.type`, `m.side`, `m.transparent`, `m.opacity`,
  `m.depthWrite`, `m.vertexColors`, and for each of these when present on the material: `color`, `emissive`
  (as `getHexString()`), `emissiveIntensity`, `roughness`, `metalness`, `map`, `normalMap`, `aoMap`,
  `roughnessMap`, `metalnessMap`, `emissiveMap` (a texture contributes its `uuid`, or `none`), `flatShading`,
  `toneMapped`, `fog`. Numbers are written with `toFixed(4)`. Do not include `uuid`, `name` or `userData`.
  Two materials that differ in any listed field must get different keys.
- `src/engine/materialKey.test.ts` (new): equal materials share a key; each listed field changes the key; a texture
  identity change changes the key; a clone with the same parameters shares the key.
- `src/engine/compileStatic.ts` (new), contract below.
- `src/engine/compileStatic.test.ts` (new): see the checks below.

## Contract
Exactly these exports from `src/engine/compileStatic.ts`:

```ts
import * as THREE from 'three';
import type { CullClass } from '../cull';

export interface CompiledBatch {
  /** One merged mesh: all the source meshes of one cell, one material key, one cull class. */
  object: THREE.Mesh;
  cx: number;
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
  readonly kept: readonly { object: THREE.Object3D; why: 'dynamic' | 'skinned' | 'transparent' | 'tagged' | 'no-geometry' }[];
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

export function compileStatic(root: THREE.Object3D, opts: CompileStaticOptions): CompiledStatic;
```

Behaviour:
1. Call `root.updateWorldMatrix(true, true)` first. Do not change `root` or any source object (positions, parents,
   visibility, materials, geometry). The source subtree stays in place; the caller removes or hides it.
2. Walk the subtree depth-first. For each object: if `opts.keep?.(o)` is true, or `o.userData.dynamic` is truthy,
   or `o.userData.cullCells` is truthy, record it in `kept` (with `why: 'tagged'` for keep/cullCells, `'dynamic'` for
   userData.dynamic) and do not descend into it. A `SkinnedMesh` (or anything with `isSkinnedMesh`) is kept as
   `'skinned'`. A mesh whose material (or any material in an array) has `transparent === true` is kept as
   `'transparent'`. A mesh with no geometry or no position attribute is kept as `'no-geometry'`. Lights, cameras and
   `InstancedMesh` are kept as `'tagged'`. Groups and other non-mesh nodes are descended into and not recorded.
3. For each compiled mesh: clone its geometry, call `applyMatrix4(mesh.matrixWorld)` on the clone (ask only the
   clone to change), and use the clone in the batch. Cell = `floor(cx / cell)`, `floor(cz / cell)` where `cx, cz` come
   from `boundsOf(mesh)`; if `boundsOf` returns null, the mesh is kept as `'no-geometry'`. Cull class =
   `classBySize(r, h)` from `boundsOf`. The bucket key is `${cellX},${cellZ}|${cullClass}|${materialKey(material)}|${castShadow}`.
   For materials use `materialKey` from `./materialKey`. Materials are not cloned.
4. Per bucket: `mergeGeometries(geometries, false)`. If it returns null, throw an Error naming the bucket. Build one
   `THREE.Mesh(merged, firstMaterialOfBucket)`, `castShadow` and `receiveShadow` from the first source mesh,
   `frustumCulled = false` (the culler decides), `name` = `${opts.name}-c${cellX}_${cellZ}-${cullClass}`, and set
   `userData.compiledStatic = true`. Add it to the returned group.
5. Keep the returned group's `matrixAutoUpdate` true and its position at the origin (the batches already carry world
   positions).
6. Sort the batches by key for a deterministic output order.

## Done when
- `npm test -w games/gnome-theft-auto -- src/engine` passes (materialKey.test.ts and compileStatic.test.ts).
- `npx tsc --noEmit -p games/gnome-theft-auto` passes.
- Tests in compileStatic.test.ts (use small synthetic subtrees built from BoxGeometry and SphereGeometry, with
  `THREE.MeshStandardMaterial` and explicit `position`s, so each test is deterministic):
  a. Triangle counts: `stats.trianglesOut === stats.trianglesIn`.
  b. Bounds: the bounding box of the group contains the world bounding box of every compiled source mesh.
  c. Kept objects are untouched: a `userData.dynamic` group, a `transparent` material mesh and a keep()-matched mesh
     keep their position, parent and geometry identity after the call, and appear in `kept`.
  d. Materials: two meshes with equal parameters but different material objects in one cell merge into one batch
     (`batches.length === 1` when the cull class and cell are the same) and `materialsOut === 1`. A mesh with a
     different colour gives a second material key.
  e. The source subtree is unchanged: every source object's `matrixWorld` equals its value before the call.
  f. Cells: meshes placed 300 m apart with `cell: 128` land in different batches.
  g. Calling compileStatic twice on the same subtree gives the same batch count and the same stats.

## Out of scope
- `src/cull.ts`, `src/app.ts`, `src/terrain*.ts`, anything under `src/quests/`, `src/city*/`, `assembly/`, `src/wasm/`.
  The Turfton wiring is a separate epic, planned later.
- Geometry instancing for repeated geometry (a later step; merge everything for now).
- Do not run `npm run build`, `npm run dev`, a browser or `tools/*`.
~~~~

## Results of this epic

Epic 1 landed (compileStatic, materialKey, tests). Epic 2 wiring behind ?engine=1 ran: the load-time pass covers
2,346 of about 35,000 scene nodes and gives no measurable gain. Stop line hit; see
docs/design/gnome-theft-auto/engine-spike/results/2026-12-06-stage1.md.
