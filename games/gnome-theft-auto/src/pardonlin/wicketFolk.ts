// The Wickets' people (FX10, G2#22): the customs gnome at the Grand Wicket and the travellers queueing at the boom.
// plans.ts pardonlinResidents adds the residents; wickets.ts bakes the silent travellers from WICKET_QUEUE and places
// the suitcases. The coordinates live here so the live gnomes and the baked ones stand in one line.
import type { AmbientGnomeDef } from '../npc/ambientGnomes';
import type { CrowdMember } from './crowd';
import { CONTINENTAL_CROWD_LOOKS } from './crowd';

/** The Grand Wicket's hut: world position and yaw (it faces north, to the road; z of the road centre line is -30). */
export const GRAND_HUT = { x: -1385, z: -20 } as const;
/** Where Ferdinand Cachet stands: east of the counter window, outside the hut wall, facing the road. */
export const OFFICER_SPOT = { x: -1383.2, z: -22.7, yaw: Math.PI * 0.92 } as const;
/** The queue's z, and the x of each place in it, nearest the hut first. They face west, toward the officer. */
const QUEUE_Z = -22.9;
const QUEUE_XS = [-1380.9, -1378.9, -1377.0, -1374.9, -1372.9] as const;
const WEST = -Math.PI / 2;

/** The two small cars parked on the south verge at the boom, nose to the hut (fully clear of the 7 m road). */
export const WICKET_CARS = [
  { id: 'gta-euro-hatch', x: -1367.5, z: -25.4, yaw: WEST, scale: 1.8 },
  { id: 'gta-deux-pots', x: -1361.5, z: -25.4, yaw: WEST, scale: 1.7 },
] as const;

/** The silent travellers (baked into one mesh): queue places 1, 3 and 4 (0-based). */
export const WICKET_QUEUE: readonly CrowdMember[] = [
  { x: QUEUE_XS[1], z: QUEUE_Z, yaw: WEST, look: CONTINENTAL_CROWD_LOOKS[1], idle: 'check-watch', t: 0.4 },
  { x: QUEUE_XS[3], z: QUEUE_Z + 0.1, yaw: WEST, look: CONTINENTAL_CROWD_LOOKS[4], idle: 'tap-foot', t: 1.1 },
  { x: QUEUE_XS[4], z: QUEUE_Z - 0.05, yaw: WEST, look: CONTINENTAL_CROWD_LOOKS[8], idle: 'cross-arms', t: 0.2 },
];

/** A suitcase beside each traveller, on the verge side (x, z, yaw). */
export const WICKET_SUITCASES: readonly (readonly [number, number, number])[] = [
  [QUEUE_XS[0] + 0.15, QUEUE_Z - 0.75, 0.3],
  [QUEUE_XS[1] + 0.15, QUEUE_Z - 0.7, -0.4],
  [QUEUE_XS[2] + 0.1, QUEUE_Z - 0.8, 0.9],
  [QUEUE_XS[3] + 0.15, QUEUE_Z - 0.7, 0.1],
  [QUEUE_XS[4] + 0.2, QUEUE_Z - 0.75, -0.2],
];

export const WICKET_RESIDENTS: readonly AmbientGnomeDef[] = [
  {
    id: 'pl-ferdinand-cachet', name: 'Ferdinand Cachet', x: OFFICER_SPOT.x, z: OFFICER_SPOT.z, yaw: OFFICER_SPOT.yaw, idle: 'take-notes',
    look: { hat: 0x1f2a44, shirt: 0xe9e4d4, pants: 0x1f2a44, skin: 0xe0ac69, beard: 0x4a3b2c, boots: 0x15151a, glasses: true },
    bubble: 'Purpose of visit? Lunch? Good. Hat, please. Stamp. Stamp again. Welcome to Pardonlin.',
  },
  {
    id: 'pl-wicket-traveller-1', name: 'Odo Valise', x: QUEUE_XS[0], z: QUEUE_Z, yaw: WEST, idle: 'wait-bus',
    look: { hat: 0x5a3e6e, shirt: 0xc9b99b, pants: 0x3b3a36, skin: 0xf1c27d, beard: 0xdddddd },
    bubble: 'I have been at the front for an hour. He is on the second stamp.',
  },
  {
    id: 'pl-wicket-traveller-2', name: 'Lisette Bagage', x: QUEUE_XS[2], z: QUEUE_Z, yaw: WEST, idle: 'yawn',
    look: { hat: 0x2e4a2e, shirt: 0xf5efe4, pants: 0x4a3a2c, skin: 0xffdbac, dress: true, hair: { color: 0x6b3a1e, style: 'bun' } },
    bubble: 'Back in Trellisdown they said Pardonlin was a quick trip. They did not say which direction.',
  },
];
