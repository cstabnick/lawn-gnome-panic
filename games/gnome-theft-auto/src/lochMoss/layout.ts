// The village's layout (W3-3): the five houses, the jetty and every prop, as plain data (fixed numbers, no randomness).
// Two clusters on flat ground (the glen's west half is a 16 m wall nothing can be built on):
//   - the meadow (slot `loch-glen`, x -735..-609, z -510..-396): the green on a low knoll at (-669,-457), reached by the coil
//     road (`glen-coil`, one spiral turn off the spur's end), with the stilt, thatched and gnome cottages;
//   - the staithe (slot `loch-staithe`, x -823..-739, z -559..-525): the lane (`glen-lane`) runs to the jetty past the bothy,
//     the fishing hut, the eel smoker and the reeds.
// Pure: no three.js, no terrain. Heights are put on by build.ts; `onJettyDeck` tells it which props stand on the deck.
import type { StaticPrefabPlacement } from '@lawn/prefabs';
import type { GlenHouse } from './glen';

/** The village's name (the lore entry for the village decides it; keep in step with docs/lore). */
export const GLEN_VILLAGE_NAME = 'Eelwick';

/** The green's centre (world), the top of the knoll the coil winds round. */
export const GLEN_GREEN: { readonly x: number; readonly z: number } = { x: -669, z: -457 };

/** The jetty: centre, heading (its mooring end, +z in the prefab, points out over the loch at yaw PI), deck 8 m x 2 m. */
export const GLEN_JETTY = { x: -795, z: -566, yaw: Math.PI, len: 8, wid: 2 } as const;

/** The village sign: where build.ts puts the name plate (the placement itself is in the list below). */
export const GLEN_SIGN = { x: -728, z: -474, yaw: 0.3 } as const;

/** Rough footprint radius (m) of each house, for the clearance checks (the stilt cottage's ladder is counted in). */
export const GLEN_HOUSE_RADIUS: Readonly<Record<GlenHouse['id'], number>> = { h1: 4.2, h2: 4.4, h3: 4, h4: 4.6, h5: 2.6 };

type HouseSpec = Omit<GlenHouse, 'door'> & { /** Metres from the house centre to the door spot (front wall + 3 m). */ front: number };

const SPECS: readonly HouseSpec[] = [
  // West of the knoll, between the spur and the coil, door to the green.
  { id: 'h1', prefab: 'stilt-cottage', x: -706, z: -425, yaw: 1.57, front: 6.6, resident: 'r1' },
  // East strip of the meadow, beside the eel smoker's neighbours, door to the coil.
  { id: 'h2', prefab: 'thatched-cottage', x: -616, z: -478, yaw: -1.57, front: 6.9, resident: 'r2' },
  { id: 'h3', prefab: 'gnome-cottage', x: -616, z: -436, yaw: -1.57, front: 5.8, resident: 'r3' },
  // The staithe: the bothy north of the lane (shoreward), door to the lane.
  { id: 'h4', prefab: 'tarn-bothy', x: -760, z: -551, yaw: 0, front: 5.1, resident: 'r4' },
  // The fishing hut north of the lane's end, by the jetty.
  { id: 'h5', prefab: 'loch-fishing-hut', x: -806, z: -552, yaw: 0.9, front: 5, resident: 'r5' },
];

export const GLEN_HOUSES: readonly GlenHouse[] = SPECS.map(({ front, ...h }) => ({
  ...h,
  door: { x: Math.round((h.x + Math.sin(h.yaw) * front) * 10) / 10, z: Math.round((h.z + Math.cos(h.yaw) * front) * 10) / 10 },
}));

type Prop = readonly [id: string, x: number, z: number, yaw: number];

/** Dressing props. Each prefab id appears at most three times in the whole village, houses included. */
const PROPS: readonly Prop[] = [
  // ---- The meadow ----
  // The way in: village sign (plate added by build.ts), milestone and a cairn at the spur's end.
  ['hamlet-sign', GLEN_SIGN.x, GLEN_SIGN.z, GLEN_SIGN.yaw],
  ['milestone', -713, -470, 0.5],
  ['stone-cairn', -731, -484, 0],
  // The green on the knoll: pump, bench, picnic table, trough, a lantern, the bees.
  ['village-pump', -669, -460, 0],
  ['log-bench', -663, -459, -1.2],
  ['hamlet-picnic-table', -675, -452, 0.5],
  ['water-trough', -672, -466, 0.3],
  ['camp-lantern-post', -664, -452, 0],
  ['bee-skep', -662, -465, 0.4],
  // The coil's end: a wayside shrine with a live heron and a cairn.
  ['wayside-shrine', -677, -469, 0],
  ['grey-heron', -673.5, -470.5, -0.6],
  ['hamlet-stone-cairn', -680.5, -472.5, 0],
  // The east cottages' yards: washing, a garden fence, flowers.
  ['euro-washing-line', -622, -456, -1.57],
  ['wattle-fence', -619.5, -424, 0],
  ['wattle-fence', -616.5, -424, 0],
  ['wattle-fence', -613.5, -424, 0],
  ['wildflower-patch', -640, -507, 0],
  ['wildflower-patch', -640, -409, 0],
  // The stilt cottage's yard: a mossy wall and the winter wood.
  ['drystone-wall', -697, -433, Math.PI / 2],
  ['drystone-wall', -697, -430, Math.PI / 2],
  ['woodpile', -712, -430, 0.1],
  // ---- The staithe ----
  // The eel smoker south of the lane: barrel, stool, kettle.
  ['eel-smoker', -786, -533, 0.5],
  ['lamp-oil-barrel', -782.5, -531, 0],
  ['camp-stool', -790, -531.5, 0.8],
  ['camp-tripod-kettle', -784, -528, 0],
  // The hut by the jetty: net rack, barrel, creel, oars, a spare crate.
  ['net-drying-rack', -815, -549, 0.2],
  ['barrel', -797.5, -554, 0],
  ['wicker-creel', -803.5, -546, 0.4],
  ['oar-pair', -811, -547, 0.3],
  ['crate', -811, -543, 0.9],
  // The jetty: lifebuoy at the root, a crate and a lantern on the deck, a dinghy pulled up beside it.
  ['lifebuoy-post', -792.5, -558.5, 0],
  ['crate', -795.4, -563.6, 0.3],
  ['camp-lantern-post', -794.5, -568.4, 0],
  ['walnut-dinghy', -785, -557.5, 1.4],
  // The reeds east of the jetty, with the stone heron that is only resting.
  ['reed-bed', -778, -556, 0],
  ['reed-bed', -744, -552, 0.6],
  ['stone-heron', -781.5, -556.8, 2.8],
  // The reed shore west of the hut: the half-sunk rowing boat.
  ['sunken-rowing-boat', -821, -556, 0.7],
  ['reed-bed', -816, -555.5, 0.2],
];

/** True when (x, z) is over the jetty's deck, so a prop there stands at deck height rather than ground height. */
export function onJettyDeck(x: number, z: number): boolean {
  return Math.abs(x - GLEN_JETTY.x) <= GLEN_JETTY.wid / 2 && Math.abs(z - GLEN_JETTY.z) <= GLEN_JETTY.len / 2;
}

/** Every static prefab in the village (houses, jetty and props included), world coordinates. */
export function glenPlacements(): StaticPrefabPlacement[] {
  const out: StaticPrefabPlacement[] = GLEN_HOUSES.map((h) => ({ id: h.prefab, x: h.x, z: h.z, yaw: h.yaw }));
  out.push({ id: 'tarn-jetty', x: GLEN_JETTY.x, z: GLEN_JETTY.z, yaw: GLEN_JETTY.yaw });
  for (const [id, x, z, yaw] of PROPS) out.push({ id, x, z, yaw });
  return out;
}
