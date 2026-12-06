// Test helper (W4-21b): the rest of the hand-placed trees, as built: hunter-camp copses, the croft orchard, the manor's garden
// planes and the desert's palms (the countryside belts and the fringe). Same shape as `handPlaced.collect.ts`.
import * as THREE from 'three';
import { planCamps } from '../country/campsBuild';
import { croftTreePieces } from '../country/croft';
import { manorTreePieces } from '../country/manor';
import { HAND_TREE_IDS, treeUnitHeight } from './handPlaced';
import type { HandTreeArea } from './heights';

export interface RestTree { area: HandTreeArea; id: string; x: number; z: number; scale: number; height: number }

const tree = (area: HandTreeArea, id: string, x: number, z: number, scale: number | undefined): RestTree =>
  ({ area, id, x, z, scale: scale ?? 1, height: treeUnitHeight(id) * (scale ?? 1) });

export async function collectRestTrees(): Promise<RestTree[]> {
  const out: RestTree[] = [];
  for (const p of planCamps().pieces) if (HAND_TREE_IDS.has(p.prefab)) out.push(tree('camp', p.prefab, p.x, p.z, p.scale));
  for (const p of croftTreePieces()) out.push(tree('croft', p.prefab, p.x, p.z, p.scale));
  for (const p of manorTreePieces()) out.push(tree('manor', p.prefab, p.x, p.z, p.scale));

  const { planScenery } = await import('../worldBuild/scenery');
  for (const p of planScenery([]).placements) if (p.id === 'palm-tree') out.push(tree('desert', p.id, p.x, p.z, p.scale));

  // The fringe's palms in the desert (the roadside belt); building the world is the slow part.
  const { buildWorld } = await import('../worldBuild/world');
  const { installSkyways } = await import('../highways/install');
  const { createSite } = await import('../cityScenery/site');
  const { emptyPlan } = await import('../cityScenery/types');
  const { planTracks, planEdgeGreen } = await import('../fringe/ground');
  const { themeAt, themeRegion } = await import('../terrain/regionThemes');
  const world = buildWorld(new THREE.Scene(), null as unknown as THREE.WebGLRenderer);
  installSkyways(new THREE.Scene(), world);
  const site = createSite(world);
  const plan = emptyPlan();
  planTracks(site, plan);
  planEdgeGreen(site, plan);
  for (const d of plan.dress) {
    if (d.cls === 'tree' && d.id === 'palm-tree' && themeRegion(themeAt(d.x, d.z)) === 'dust-flats') out.push(tree('desert', d.id, d.x, d.z, d.scale));
  }
  return out;
}
