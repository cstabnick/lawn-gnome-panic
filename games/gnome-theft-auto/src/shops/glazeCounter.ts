// The Pay 'n' Glaze counter (W4-5): opens the same coat/finish sheet as the bay, for the player's ride parked near the shop.
import type { Vehicle } from '../types';

export function openGlazeAtCounter(deps: { vehicle(): Vehicle | null; open(v: Vehicle): void; say(line: string): void }): 'opened' | 'no-vehicle' {
  const v = deps.vehicle();
  if (!v) {
    deps.say('Bring the ride round to the bay first, hon. I do not paint what I cannot see.');
    return 'no-vehicle';
  }
  deps.open(v);
  return 'opened';
}
