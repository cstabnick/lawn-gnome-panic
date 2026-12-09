// Building archetypes and district styles (world revamp). Data plus the stable picks that hand them to lots.
// A lot's archetype decides its building's size inside the lot (the rest is yard), storeys, roof, rooms and features;
// a district style decides its colours. A settlement (or one ring of a city) shares one style, so every town looks
// like itself. Picks use stablePick, so adding an archetype or a style later moves only the lots the new one wins.
// Pure data and pure functions: no three.js, no DOM (the chunk worker imports this through city.ts).
import { stablePick } from './stablePick';
import type { Lot, RoomKind, SettlementKind, Zone } from './types';

export type RoofKind = 'flat' | 'gable' | 'hip' | 'shed' | 'none';
/** Where an archetype may stand outside settlements (homesteads.ts). */
export type WildSetting = 'roadside' | 'field' | 'forest' | 'hill';
/**
 * Extras the view draws (src/view/buildings.ts) and the planner honours:
 * chimney: a brick stack through the roof. porch: a roofed step at the front door. awning: a cloth strip over the front.
 * parapet: a low wall round a flat roof. bigdoor: the front door is 4x as wide (barns, warehouses).
 * glass: walls drawn pale and see-through-ish (greenhouse). ruined: walls broken to uneven heights, no roof drawn.
 * open: no outer walls, roof on corner posts (pavilion). fence: a low fence round the yard. garden: veg beds in the yard.
 */
export type Feature = 'chimney' | 'porch' | 'awning' | 'parapet' | 'bigdoor' | 'glass' | 'ruined' | 'open' | 'fence' | 'garden';

export interface BuildingArchetype {
  readonly id: string;
  readonly name: string;
  /** Settlement lot zones it can stand on. */
  readonly zones: readonly Zone[];
  /** Settings it can stand in outside settlements; empty = settlements only. */
  readonly wild: readonly WildSetting[];
  /** Relative odds among the archetypes that fit a lot. */
  readonly weight: number;
  /** Building side as a fraction of the lot side, [lo, hi]; the rest of the lot is yard. */
  readonly fill: readonly [number, number];
  /** Smallest building side in tiles (a lot whose shorter side times fill[1] is below this cannot take it). */
  readonly minTiles: number;
  /** Largest building side in tiles: bigger lots get a yard instead of a bigger building. */
  readonly maxTiles: number;
  /** Storeys [lo, hi] inclusive. */
  readonly storeys: readonly [number, number];
  /** Wall height of one storey, metres. */
  readonly storeyH: number;
  /** Roof kinds it may get (stable pick per lot). */
  readonly roofs: readonly RoofKind[];
  /** Room templates (ordered kinds, first = largest room), as in interiors/templates.ts. */
  readonly rooms: readonly (readonly RoomKind[])[];
  readonly features: readonly Feature[];
  /** How full the rooms are furnished, 0..1. */
  readonly furnish: number;
}

export interface DistrictStyle {
  readonly id: string;
  readonly name: string;
  /** Settlement kinds it can dress; 'wild' = homesteads outside settlements. */
  readonly kinds: readonly (SettlementKind | 'wild')[];
  readonly weight: number;
  /** Wall colours: one is picked per building. */
  readonly walls: readonly number[];
  /** Roof colours: one is picked per building. */
  readonly roofs: readonly number[];
  readonly trim: number;
  /** A roof kind this district prefers when the archetype allows it (doubles its odds). */
  readonly roofBias?: RoofKind;
}

export const BUILDING_ARCHETYPES: readonly BuildingArchetype[] = [
  { id: 'cottage', name: 'Cottage', zones: ['res'], wild: ['roadside', 'field'], weight: 3, fill: [0.55, 0.8], minTiles: 5, maxTiles: 10,
    storeys: [1, 1], storeyH: 3, roofs: ['gable', 'hip'], rooms: [['living', 'kitchen', 'bed', 'bath'], ['living', 'kitchen', 'bed'], ['living', 'bed']],
    features: ['chimney', 'porch', 'fence', 'garden'], furnish: 0.8 },
  { id: 'townhouse', name: 'Townhouse', zones: ['res', 'com'], wild: [], weight: 3, fill: [0.75, 0.95], minTiles: 7, maxTiles: 14,
    storeys: [2, 3], storeyH: 3, roofs: ['gable', 'flat'], rooms: [['living', 'kitchen', 'bed', 'bath'], ['living', 'kitchen', 'bath']],
    features: ['chimney'], furnish: 0.7 },
  { id: 'farmhouse', name: 'Farmhouse', zones: ['farm', 'res'], wild: ['field', 'roadside'], weight: 2, fill: [0.45, 0.65], minTiles: 8, maxTiles: 13,
    storeys: [1, 2], storeyH: 3, roofs: ['hip', 'gable'], rooms: [['kitchen', 'living', 'bed', 'bed', 'store'], ['kitchen', 'living', 'bed']],
    features: ['chimney', 'porch', 'fence', 'garden'], furnish: 0.8 },
  { id: 'barn', name: 'Barn', zones: ['farm'], wild: ['field'], weight: 2, fill: [0.6, 0.85], minTiles: 9, maxTiles: 16,
    storeys: [1, 1], storeyH: 5.5, roofs: ['gable'], rooms: [['store'], ['store', 'workshop']],
    features: ['bigdoor'], furnish: 0.5 },
  { id: 'shed', name: 'Shed', zones: ['farm', 'park', 'res'], wild: ['field', 'forest', 'roadside'], weight: 1, fill: [0.3, 0.45], minTiles: 4, maxTiles: 6,
    storeys: [1, 1], storeyH: 2.6, roofs: ['shed'], rooms: [['store'], ['workshop']],
    features: [], furnish: 0.9 },
  { id: 'cabin', name: 'Cabin', zones: [], wild: ['forest', 'hill'], weight: 2, fill: [0.5, 0.7], minTiles: 5, maxTiles: 8,
    storeys: [1, 1], storeyH: 2.8, roofs: ['gable'], rooms: [['living', 'bed'], ['living']],
    features: ['chimney', 'porch'], furnish: 0.9 },
  { id: 'shop', name: 'Shop', zones: ['com'], wild: ['roadside'], weight: 3, fill: [0.8, 1], minTiles: 6, maxTiles: 16,
    storeys: [1, 2], storeyH: 3.4, roofs: ['flat'], rooms: [['store', 'store', 'office'], ['store', 'office']],
    features: ['awning', 'parapet'], furnish: 0.9 },
  { id: 'meeting-hall', name: 'Meeting hall', zones: ['com', 'res'], wild: [], weight: 0.6, fill: [0.6, 0.8], minTiles: 10, maxTiles: 18,
    storeys: [1, 1], storeyH: 5, roofs: ['gable'], rooms: [['hall', 'office'], ['hall', 'store', 'office']],
    features: ['porch'], furnish: 0.6 },
  { id: 'workshop', name: 'Workshop', zones: ['ind', 'farm'], wild: ['roadside'], weight: 3, fill: [0.6, 0.9], minTiles: 7, maxTiles: 16,
    storeys: [1, 1], storeyH: 4, roofs: ['shed', 'gable'], rooms: [['workshop', 'store', 'office'], ['workshop', 'store']],
    features: ['bigdoor'], furnish: 0.8 },
  { id: 'warehouse', name: 'Warehouse', zones: ['ind', 'com'], wild: [], weight: 2, fill: [0.85, 1], minTiles: 12, maxTiles: 26,
    storeys: [1, 1], storeyH: 6, roofs: ['flat', 'shed'], rooms: [['store', 'store', 'office'], ['store', 'workshop', 'office']],
    features: ['bigdoor', 'parapet'], furnish: 0.5 },
  { id: 'barracks', name: 'Barracks', zones: ['mil'], wild: [], weight: 3, fill: [0.7, 0.95], minTiles: 8, maxTiles: 22,
    storeys: [1, 2], storeyH: 3, roofs: ['gable', 'flat'], rooms: [['barracks', 'barracks', 'office', 'store'], ['barracks', 'office']],
    features: [], furnish: 0.8 },
  { id: 'bunker', name: 'Bunker', zones: ['mil'], wild: ['hill'], weight: 1, fill: [0.4, 0.6], minTiles: 5, maxTiles: 10,
    storeys: [1, 1], storeyH: 2.5, roofs: ['flat'], rooms: [['store', 'office'], ['store']],
    features: ['parapet'], furnish: 0.9 },
  { id: 'watchtower', name: 'Watchtower', zones: ['mil', 'park'], wild: ['hill', 'roadside'], weight: 1, fill: [0.25, 0.35], minTiles: 4, maxTiles: 5,
    storeys: [3, 4], storeyH: 3, roofs: ['hip', 'flat'], rooms: [['store']],
    features: ['parapet'], furnish: 0.5 },
  { id: 'greenhouse', name: 'Greenhouse', zones: ['farm', 'park'], wild: ['field'], weight: 1, fill: [0.5, 0.75], minTiles: 5, maxTiles: 12,
    storeys: [1, 1], storeyH: 3, roofs: ['gable'], rooms: [['store']],
    features: ['glass', 'garden'], furnish: 0.6 },
  { id: 'pavilion', name: 'Pavilion', zones: ['park'], wild: [], weight: 2, fill: [0.3, 0.5], minTiles: 4, maxTiles: 9,
    storeys: [1, 1], storeyH: 3, roofs: ['hip'], rooms: [['hall']],
    features: ['open'], furnish: 0.3 },
  { id: 'ruin', name: 'Ruin', zones: ['res', 'com', 'ind', 'farm'], wild: ['field', 'forest', 'hill'], weight: 0.5, fill: [0.5, 0.8], minTiles: 5, maxTiles: 14,
    storeys: [1, 1], storeyH: 3, roofs: ['none'], rooms: [['store', 'living'], ['store']],
    features: ['ruined'], furnish: 0.3 },
];

export const DISTRICT_STYLES: readonly DistrictStyle[] = [
  { id: 'red-brick', name: 'Red brick', kinds: ['city', 'town', 'industrial'], weight: 2,
    walls: [0xa4503a, 0x9a4a36, 0xb05a40], roofs: [0x4a4f58, 0x3f444c], trim: 0xe0d6c4 },
  { id: 'whitewash', name: 'Whitewash', kinds: ['town', 'hamlet', 'wild'], weight: 2,
    walls: [0xe8e2d4, 0xded6c2, 0xf0ead8], roofs: [0xb4583a, 0xa84e32], trim: 0x5a6b7a, roofBias: 'hip' },
  { id: 'timber', name: 'Timber', kinds: ['hamlet', 'town', 'wild'], weight: 2,
    walls: [0x7a5a3c, 0x6b4e34, 0x87643f], roofs: [0x55603e, 0x4c5638], trim: 0xd8c8a0, roofBias: 'gable' },
  { id: 'pastel', name: 'Pastel', kinds: ['town', 'city'], weight: 1.5,
    walls: [0x9cc0d8, 0xe8d080, 0xe0a0a8, 0xa8d0a0], roofs: [0x5a5a62, 0x6a4a40], trim: 0xf4f0e8 },
  { id: 'fieldstone', name: 'Fieldstone', kinds: ['hamlet', 'town', 'military', 'wild'], weight: 1.5,
    walls: [0x8c8a82, 0x7e7c74, 0x9a968c], roofs: [0x3a3a3e, 0x4a3e36], trim: 0x5e4a38 },
  { id: 'concrete', name: 'Concrete', kinds: ['military', 'industrial', 'city'], weight: 2,
    walls: [0x9a9c98, 0x8a8c88, 0xa8a8a0], roofs: [0x5a5c5a, 0x4a4c4a], trim: 0x6a7a5a, roofBias: 'flat' },
  { id: 'tin-shack', name: 'Tin shack', kinds: ['industrial', 'hamlet', 'wild'], weight: 1,
    walls: [0x8a5a3a, 0x7a6a5a, 0x96643e], roofs: [0x8a4b2d, 0x6a6e70], trim: 0xc0b8a8, roofBias: 'shed' },
  { id: 'olive-drab', name: 'Olive drab', kinds: ['military'], weight: 2,
    walls: [0x6f7650, 0x646b48, 0x7a8058], roofs: [0x4a5038, 0x3e4430], trim: 0xb8b090, roofBias: 'flat' },
];

const ARCH_BY_ID = new Map(BUILDING_ARCHETYPES.map((a) => [a.id, a]));
const STYLE_BY_ID = new Map(DISTRICT_STYLES.map((s) => [s.id, s]));

/** The archetype with this id, or undefined. */
export function archetypeById(id: string | undefined): BuildingArchetype | undefined {
  return id === undefined ? undefined : ARCH_BY_ID.get(id);
}

/** The district style with this id, or undefined. */
export function styleById(id: string | undefined): DistrictStyle | undefined {
  return id === undefined ? undefined : STYLE_BY_ID.get(id);
}

const SALT_STYLE = 0x57e1;
const SALT_ARCH = 0xa7c4;
const SALT_ROOF = 0x7007;
const SALT_COLOUR = 0xc010;

/**
 * District style of a settlement node (ring 0 = the whole settlement; a city may pass ring 1 for its outer ring,
 * so its centre and suburbs differ). 'wild' (nodeId = homestead id) for buildings outside settlements.
 */
export function districtStyleFor(seed: number, nodeId: number, kind: SettlementKind | 'wild', ring = 0): string {
  const cands = DISTRICT_STYLES.filter((s) => s.kinds.includes(kind));
  return (stablePick(seed ^ SALT_STYLE, nodeId * 8 + ring, cands) ?? DISTRICT_STYLES[0]).id;
}

/** True when the archetype's smallest building fits the lot. */
export function archetypeFits(a: BuildingArchetype, lot: Pick<Lot, 'w' | 'h'>): boolean {
  return Math.min(lot.w, lot.h) * a.fill[1] >= a.minTiles;
}

/**
 * Archetype for a lot: lot.arch when it names a known archetype, else a stable weighted pick among the archetypes
 * whose zones include lot.zone (or, with `wild`, whose wild settings include it) and that fit the lot.
 * Falls back to 'cottage' when nothing fits.
 */
export function archetypeForLot(lot: Lot, wild?: WildSetting): BuildingArchetype {
  const named = archetypeById(lot.arch);
  if (named) return named;
  const cands = BUILDING_ARCHETYPES.filter((a) => (wild ? a.wild.includes(wild) : a.zones.includes(lot.zone)) && archetypeFits(a, lot));
  return stablePick(lot.seed ^ SALT_ARCH, 0, cands) ?? ARCH_BY_ID.get('cottage')!;
}

/** Roof kind of one lot's building: a stable pick among the archetype's roofs, the district's roofBias counting double. */
export function roofFor(lot: Lot, a: BuildingArchetype, style: DistrictStyle | undefined): RoofKind {
  const cands = a.roofs.map((r) => ({ id: r, weight: style?.roofBias === r ? 2 : 1 }));
  return (stablePick(lot.seed ^ SALT_ROOF, 0, cands)?.id ?? a.roofs[0]) as RoofKind;
}

/** Storeys of one lot's building, inside the archetype's band, from lot.seed. */
export function storeysFor(lot: Lot, a: BuildingArchetype): number {
  const [lo, hi] = a.storeys;
  const u = ((Math.imul(lot.seed ^ 0x5103, 0x9e3779b1) >>> 0) % 1000) / 1000;
  return lo + Math.min(hi - lo, Math.floor(u * (hi - lo + 1)));
}

/** Wall, roof and trim colours of one lot's building (0xRRGGBB). Unknown style: a neutral grey set. */
export function coloursFor(lot: Lot, style: DistrictStyle | undefined): { wall: number; roof: number; trim: number } {
  if (!style) return { wall: 0x9a948a, roof: 0x55504c, trim: 0x6a6660 };
  const wall = stablePick(lot.seed ^ SALT_COLOUR, 1, style.walls.map((c) => ({ id: c.toString(16) })))!;
  const roof = stablePick(lot.seed ^ SALT_COLOUR, 2, style.roofs.map((c) => ({ id: c.toString(16) })))!;
  return { wall: parseInt(wall.id, 16), roof: parseInt(roof.id, 16), trim: style.trim };
}
