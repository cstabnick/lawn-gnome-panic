// addSolids (epic 6J, docs/roadmaps/gta-refactor-review.md 4.4): the one call that adds colliders to a built world, with
// an owner name, so there is one place that knows who added which boxes after buildWorld. The boxes go into the same
// `world.boxes` array, in the same order, as the `world.boxes.push(...)` it replaces (collide.ts rebuilds its grid when
// the array grows). A free function, not a World method, so the many test fakes of World need no change.
import type { Box, World } from '../types';

export interface SolidsEntry {
  owner: string;
  count: number;
}

const LOGS = new WeakMap<World, SolidsEntry[]>();

/** Push `boxes` into `world.boxes` and record `owner`'s share. */
export function addSolids(world: World, owner: string, boxes: readonly Box[]): void {
  world.boxes.push(...boxes);
  let log = LOGS.get(world);
  if (!log) LOGS.set(world, (log = []));
  log.push({ owner, count: boxes.length });
}

/** Every addSolids call on `world`, in call order (?debug, tests). */
export function solidsLog(world: World): readonly SolidsEntry[] {
  return LOGS.get(world) ?? [];
}
