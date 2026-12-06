// Compiles the static top-level children of a scene (from an index on) into merged batches with compileStatic, then
// registers each batch with the culler. Kept objects (moving, skinned, transparent, tagged) are reattached to the scene.
import * as THREE from 'three';
import { boundsOf, registerCull } from '../cull';
import { compileStatic } from './compileStatic';

export interface CompileSceneryOptions {
  /** Cell edge in metres for compileStatic. Default 128. */
  cell?: number;
  /** Children whose bounding circle is wider than this are not compiled (map-wide things). Default 200. */
  maxRadius?: number;
  /** Name for the compiled group. Default 'engine-static'. */
  name?: string;
}

export interface CompileSceneryResult {
  /** Top-level children from fromIndex on. */
  candidates: number;
  /** Candidates compiled (their meshes merged). */
  compiled: number;
  /** Why candidates were skipped, by reason. */
  skipped: Record<'light' | 'hidden' | 'named' | 'cells' | 'wide' | 'empty', number>;
  /** Objects compileStatic kept in place (reattached to the scene). */
  kept: number;
  /** Batches added to the scene. */
  batches: number;
  /** Scene nodes under the compiled candidates before and after. */
  nodesBefore: number;
  nodesAfter: number;
  /** Triangles of the compiled meshes before and after. */
  trianglesBefore: number;
  trianglesAfter: number;
  /** Milliseconds spent in the call. */
  ms: number;
}

const SKIP_NAMES = new Set(['flora', 'terrain-chunks', 'water', 'waterworks']);

function countNodes(o: THREE.Object3D): number {
  let n = 0;
  o.traverse(() => {
    n++;
  });
  return n;
}

/**
 * Compiles the static top-level children of `scene` from index `fromIndex` on into merged batches (see compileStatic).
 * Candidates are skipped when: they are lights or cameras ('light'); not visible ('hidden': the game toggles them
 * later, e.g. stage sets); named 'flora', 'terrain-chunks', 'water', 'waterworks' or starting with 'stage-set:' ('named');
 * tagged userData.cullCells ('cells'); wider than maxRadius ('wide'); or have no geometry ('empty').
 * The candidates are moved under a temporary holder group for compileStatic and then removed from the scene. Kept
 * objects are reattached with scene.attach (world transform preserved). Each batch is added to the scene and
 * registered with registerCull(batch.object, batch.cullClass) before anything else registers the scene, so
 * registerScenery skips it.
 */
export function compileSceneryRoots(scene: THREE.Scene, fromIndex: number, opts: CompileSceneryOptions = {}): CompileSceneryResult {
  const t0 = performance.now();
  const cell = opts.cell ?? 128;
  const maxRadius = opts.maxRadius ?? 200;
  const name = opts.name ?? 'engine-static';
  const skipped: CompileSceneryResult['skipped'] = { light: 0, hidden: 0, named: 0, cells: 0, wide: 0, empty: 0 };
  const children = scene.children.slice(fromIndex);
  const accepted: THREE.Object3D[] = [];

  scene.updateMatrixWorld(true);
  for (const obj of children) {
    if ((obj as THREE.Light).isLight || (obj as THREE.Camera).isCamera) {
      skipped.light++;
      continue;
    }
    if (!obj.visible) {
      skipped.hidden++;
      continue;
    }
    if (SKIP_NAMES.has(obj.name) || obj.name.startsWith('stage-set:')) {
      skipped.named++;
      continue;
    }
    if (obj.userData.cullCells) {
      skipped.cells++;
      continue;
    }
    const b = boundsOf(obj);
    if (b && b[2] > maxRadius) {
      skipped.wide++;
      continue;
    }
    if (!b) {
      skipped.empty++;
      continue;
    }
    accepted.push(obj);
  }

  const nodesBefore = accepted.reduce((n, o) => n + countNodes(o), 0);
  const holder = new THREE.Group();
  holder.name = `${name}-holder`;
  for (const obj of accepted) holder.attach(obj);

  const result = compileStatic(holder, { cell, name });

  let nodesAfter = result.batches.length;
  for (const k of result.kept) {
    scene.attach(k.object);
    nodesAfter += countNodes(k.object);
  }

  for (const batch of result.batches) {
    scene.add(batch.object);
    registerCull(batch.object, batch.cullClass);
  }

  return {
    candidates: children.length,
    compiled: accepted.length,
    skipped,
    kept: result.kept.length,
    batches: result.batches.length,
    nodesBefore,
    nodesAfter,
    trianglesBefore: result.stats.trianglesIn,
    trianglesAfter: result.stats.trianglesOut,
    ms: performance.now() - t0,
  };
}
