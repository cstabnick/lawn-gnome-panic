// Per-kind facts about objectives, one row per kind. The Record is exhaustive over ObjectiveDef['kind'], so a new kind
// fails to compile until it says here whether it needs a ride and whether it is a shoot-out
// (docs/roadmaps/gta-refactor-review.md, 4.3). ensureRide.ts and hoaPolicy.ts derive their sets from this table.
import type { ObjectiveDef } from './types';

export interface ObjectiveFlags {
  /** False when the objective supplies or forbids a vehicle (spawns its own, a boat, on-foot kinds). */
  needsRide: boolean;
  /** True for the shoot-out kinds that get the default heat cap. */
  shootout: boolean;
}

const ride: ObjectiveFlags = { needsRide: true, shootout: false };
const noRide: ObjectiveFlags = { needsRide: false, shootout: false };
const shootout: ObjectiveFlags = { needsRide: true, shootout: true };

export const OBJECTIVE_FLAGS: { readonly [K in ObjectiveDef['kind']]: ObjectiveFlags } = {
  crack: noRide,
  visit: ride,
  'steal-deliver': noRide,
  'chase-follow': ride,
  'convoy-ambush': shootout,
  'air-drop': noRide,
  'survive-derby': shootout,
  'boss-combine': { needsRide: false, shootout: true },
  choice: noRide,
  'tessie-sightings': noRide,
  'tessie-buoys': noRide,
  'tessie-escort': noRide,
  'tessie-ride': noRide,
  race: noRide,
  checkpoints: noRide,
  probe: ride,
  passenger: ride,
  'passenger-shoot': ride,
  inspect: ride,
};
