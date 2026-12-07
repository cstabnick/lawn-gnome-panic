// Post-build regions (epic 6J, docs/roadmaps/gta-refactor-review.md 4.4): the static regions put into the world after
// buildWorldAsync's own steps, as ordered BuildSteps. Their order is load-bearing (the city dressing keeps clear of every
// collider added before it, and the homes come after it), and they run interleaved with the subsystems the installers
// build (app/install/*), so each installer runs its step where the region was built before; runBuildStep refuses a step
// that runs out of POST_BUILD_STEPS order. Subsystems that add colliders while they are made (hunting, the gun store,
// winter, golf, ...) are not regions: they call addSolids (worldBuild/solids.ts) or keep pushing their own boxes.
import type * as THREE from 'three';
import type { World } from '../types';
import { installSkyways } from '../highways/install';
import { buildLockupMarking } from '../lockup/marking';
import { buildLockupEstates } from '../lockup/estates';
import { installCityDressing, type CityDressing } from '../cityScenery/install';
import { buildSaucerCourt } from '../homes/saucerCourt';
import { buildTownHomes } from '../homes/townHomes';
import { buildOuterHomes } from '../homes/outerHomes';
import { addSolids } from './solids';

export interface BuildCtx {
  scene: THREE.Scene;
  world: World;
}

export interface BuildStep<T = void> {
  id: string;
  run(c: BuildCtx): T;
}

/** The Turfton Skyway and the Unfinished Span (highways/): colliders, meshes, and spawns kept off them. */
export const SKYWAYS: BuildStep = { id: 'skyways', run: ({ scene, world }) => installSkyways(scene, world) };

/** The Side-Valve Lock-Up's bay marking and its kerbs. */
export const LOCKUP_MARKING: BuildStep = {
  id: 'lockup-marking',
  run: ({ scene, world }) => addSolids(world, 'lockup-marking', buildLockupMarking(scene)),
};

/** Hangar Two (Desert Airfield) and the Mossbank Boathouse (Loch Moss): buyable garages for aircraft and boats. */
export const LOCKUP_ESTATES: BuildStep = {
  id: 'lockup-estates',
  run: ({ scene, world }) => addSolids(world, 'lockup-estates', buildLockupEstates(scene).boxes),
};

/** Parks, street scenery and the fringe (cityScenery/install.ts): after every collider before it, so it keeps clear of them. */
export const CITY_DRESSING: BuildStep<CityDressing> = { id: 'city-dressing', run: ({ scene, world }) => installCityDressing(scene, world) };

/** Saucer Court and the characters' homes (homes/). */
export const HOMES: BuildStep = {
  id: 'homes',
  run: ({ scene, world }) => addSolids(world, 'homes', [...buildSaucerCourt(scene), ...buildTownHomes(scene), ...buildOuterHomes(scene)]),
};

/** Every post-build region, in the order the game builds them. */
export const POST_BUILD_STEPS: readonly BuildStep<unknown>[] = [SKYWAYS, LOCKUP_MARKING, LOCKUP_ESTATES, CITY_DRESSING, HOMES];

const ran = new WeakMap<World, number>();

/** Run `step` on the world; throws if it is not in POST_BUILD_STEPS or runs before a step listed ahead of it already ran. */
export function runBuildStep<T>(step: BuildStep<T>, c: BuildCtx): T {
  const i = POST_BUILD_STEPS.indexOf(step as BuildStep<unknown>);
  if (i < 0) throw new Error(`BuildStep ${step.id} is not in POST_BUILD_STEPS`);
  const last = ran.get(c.world) ?? -1;
  if (i <= last) throw new Error(`BuildStep ${step.id} ran out of order (after ${POST_BUILD_STEPS[last].id})`);
  ran.set(c.world, i);
  return step.run(c);
}
