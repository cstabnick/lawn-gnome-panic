// Which vehicle kinds Pay 'n' Glaze and the Wingwright's Slipway dress. Lives under vehicle/ so that vehicles.ts does not
// import the glaze store (glaze/glazeStore.ts re-exports these for its own importers).
import type { VehicleKind } from '../types';

/**
 * The vehicle models Pay 'n' Glaze can dress (a @lawn/glaze rig, vehicles.ts `dressed`): every ground vehicle a dealer sells,
 * plus the story mowers. Each has hand-tuned mounts (glazeMounts.ts, glazeMountsEuro.ts, glazeMountsOdd.ts). A ground kind
 * left out (the taxi and the job trucks, the Dewdrop, boards and sleds) has no rig: the shop offers it Repair and Handling only
 * (glazePanels.ts glazePanelsFor). G7#3.
 */
export const GLAZE_KINDS: readonly VehicleKind[] = [
  'push-bike', 'ride-on', 'zero-turn', 'combine', 'lowrider', 'boot-float', 'snail-coach', 'mulch-spreader', 'hoa-van',
  // Odd rides, the golf cart and the dirt bike (glazeMountsOdd.ts).
  'pot-rod', 'lawn-roller', 'teacup-trundler', 'barrow-buggy', 'golf-cart', 'dirt-bike',
  // European rides (E29) and the E31 rides (glazeMountsEuro.ts).
  'euro-hatch', 'deux-pots', 'wespa', 'baguette-trike', 'crepe-van', 'ranger-buggy', 'shell-camper', 'cone-van',
];

/** True for a ground model Pay 'n' Glaze dresses (it has a rig and mounts: every tab). */
export function isGlazeKind(kind: VehicleKind): boolean {
  return GLAZE_KINDS.includes(kind);
}

/** Boats and aircraft the Wingwright's Slipway paints (craft/craftShop.ts): their owned look (only `paint` matters) is saved
 *  here like a Pay 'n' Glaze loadout. They have no @lawn/glaze rig; vehicles.ts setVehicleLook re-tints their prefab instead.
 *  Kept apart from GLAZE_KINDS, which means "rigged ground vehicle" to the shop, the mounts and the handling tests. */
export const CRAFT_GLAZE_KINDS: readonly VehicleKind[] = [
  'walnut-dinghy', 'gravy-boat', 'clog-cruiser', 'watering-can-steamer', 'hoa-patrol-boat',
  'plane', 'whirligig', 'hedge-hopper', 'sycamore-copter', 'dandelion-drifter',
];

/** True for a boat or aircraft the Slipway paints. */
export function isCraftKind(kind: VehicleKind): boolean {
  return CRAFT_GLAZE_KINDS.includes(kind);
}
