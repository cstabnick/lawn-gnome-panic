// Which customisation options a vehicle gets. A vehicle lists the tags it really supports in `VehicleSpec.customize`
// (types.ts CUSTOMIZE_TAGS); the Pay 'n' Glaze and Wingwright's Slipway menus ask customizationsFor(spec) and show only
// those options. No menu code checks a vehicle name or kind. W4-6.
import { CUSTOMIZE_TAGS, type CustomizeTag, type VehicleSpec } from '../types';

/** One thing the menu can show: the shop section it is, the tab (Panel id) it lives on. */
export interface CustomizationOption {
  tag: CustomizeTag;
  /** The id of the Panel (glazeUi.ts) whose tab holds this option. */
  panel: string;
  /** The section heading in the menu. */
  label: string;
}

/** Every tag's option, in menu order. A tag without a row here fails glaze/tags.test.ts, and so does a row without a tag. */
export const OPTION_FOR_TAG: Readonly<Record<CustomizeTag, CustomizationOption>> = {
  paint: { tag: 'paint', panel: 'paint', label: 'Body colour' },
  finish: { tag: 'finish', panel: 'paint', label: 'Finish' },
  decal: { tag: 'decal', panel: 'paint', label: 'Special paint sprays' },
  underglow: { tag: 'underglow', panel: 'paint', label: 'Neon underglow' },
  wheels: { tag: 'wheels', panel: 'wheels', label: 'Tyres, rims, size and camber' },
  'ride-height': { tag: 'ride-height', panel: 'wheels', label: 'Ride height' },
  lights: { tag: 'lights', panel: 'lights', label: 'Headlights and beam colour' },
  spoiler: { tag: 'spoiler', panel: 'body', label: 'Spoiler' },
  seat: { tag: 'seat', panel: 'body', label: 'Seat' },
  steering: { tag: 'steering', panel: 'body', label: 'Steering wheel' },
  ornament: { tag: 'ornament', panel: 'body', label: 'Hood ornament' },
  extras: { tag: 'extras', panel: 'body', label: 'Extras' },
  grille: { tag: 'grille', panel: 'trim', label: 'Grille' },
  bumper: { tag: 'bumper', panel: 'trim', label: 'Bumper' },
  canopy: { tag: 'canopy', panel: 'trim', label: 'Canopy' },
  mirrors: { tag: 'mirrors', panel: 'trim', label: 'Mirrors' },
  exhaust: { tag: 'exhaust', panel: 'trim', label: 'Exhaust' },
  horn: { tag: 'horn', panel: 'trim', label: 'Horn' },
  repair: { tag: 'repair', panel: 'repair', label: 'Repair' },
  'craft-paint': { tag: 'craft-paint', panel: 'craft-paint', label: 'Hull and body colour' },
  'craft-tune': { tag: 'craft-tune', panel: 'craft-tune', label: 'Tune' },
};

/** The options this vehicle offers: one per tag on `spec.customize`, in menu order (the order of CUSTOMIZE_TAGS), none for a vehicle with no tag. */
export function customizationsFor(spec: Pick<VehicleSpec, 'customize'>): CustomizationOption[] {
  const tags = spec.customize ?? [];
  return CUSTOMIZE_TAGS.filter((t) => tags.includes(t)).map((t) => OPTION_FOR_TAG[t]);
}

/** True when the vehicle offers the option for `tag`. */
export function offers(spec: Pick<VehicleSpec, 'customize'>, tag: CustomizeTag): boolean {
  return (spec.customize ?? []).includes(tag);
}

// ---- Tag sets a vehicle spec reuses (config.ts VEHICLES). Each vehicle names the set that matches what its rig can show. ----

/** A full road car or van: everything the shop sells on a dressed ground vehicle, and Repair. */
export const TAGS_CAR: readonly CustomizeTag[] = [
  'paint', 'finish', 'decal', 'underglow', 'wheels', 'ride-height', 'lights', 'spoiler', 'seat', 'steering', 'ornament',
  'extras', 'grille', 'bumper', 'canopy', 'mirrors', 'exhaust', 'horn', 'repair',
];
const without = (base: readonly CustomizeTag[], drop: readonly CustomizeTag[]): readonly CustomizeTag[] => base.filter((t) => !drop.includes(t));
/** Mowers, floats and other open-top workhorses: no spoiler (nothing at the tail to bolt one on). */
export const TAGS_WORKHORSE = without(TAGS_CAR, ['spoiler']);
/** Two-wheelers: no grille, bumper, canopy or spoiler. */
export const TAGS_TWO_WHEEL = without(TAGS_CAR, ['grille', 'bumper', 'canopy', 'spoiler']);
/** Garden-scale carts (golf cart, barrow buggy, lawn roller, teacup trundler): no spoiler, grille or bumper. */
export const TAGS_CART = without(TAGS_CAR, ['spoiler', 'grille', 'bumper']);
/** Boats and aircraft the Wingwright's Slipway paints and tunes. */
export const TAGS_CRAFT_TUNED: readonly CustomizeTag[] = ['craft-paint', 'craft-tune', 'repair'];
/** Craft with no tune (the Crop Duster and the Whirligig keep their own flight code): paint and repair. */
export const TAGS_CRAFT_PAINT_ONLY: readonly CustomizeTag[] = ['craft-paint', 'repair'];
/** Everything else a player can climb into: Repair only (the taxi, the job trucks, boards, sleds). */
export const TAGS_REPAIR_ONLY: readonly CustomizeTag[] = ['repair'];
