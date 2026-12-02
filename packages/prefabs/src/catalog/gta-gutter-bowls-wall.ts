// Gnome Theft Auto (FX08, G1#15): the Gutter Bowls' street wall (mural pieces, the stair cut, the plate).
import type { Part, PrefabDef } from '../types';

// The stair: 8 solid concrete steps, 0.25 m rise and 0.32 m run, 2.4 m wide, climbing from the front (+z) to the wall
// at z = 0 (2.0 m up, the Long Gutter's deck). Each step is a column; tops differ, so no two faces share a plane.
const RISE = 0.25, RUN = 0.3, STEPS = 8, W = 2.4;
const treads: Part[] = [];
const nosings: Part[] = [];
const posts: Part[] = [];
for (let k = 1; k <= STEPS; k++) {
  const z = (STEPS - k + 0.5) * RUN; // centre of step k (the highest step is against the wall)
  treads.push({ s: 'box', d: [W, k * RISE, RUN], at: [0, (k * RISE) / 2, z], c: 'stone' });
  nosings.push({ s: 'box', d: [W, 0.03, 0.05], at: [0, k * RISE + 0.015, z + RUN / 2 - 0.03], c: 'stone-dark' });
}
for (const k of [1, 4, 8]) {
  const z = (STEPS - k + 0.5) * RUN;
  for (const x of [-1.1, 1.1]) posts.push({ s: 'box', d: [0.05, 0.9, 0.05], at: [x, k * RISE + 0.45, z], c: 'iron-dark' });
}
const zA = (STEPS - 1 + 0.5) * RUN, zB = 0.5 * RUN; // step 1 and step 8 centres
const railLen = Math.hypot(zA - zB, (STEPS - 1) * RISE);
const railAngle = (Math.atan2((STEPS - 1) * RISE, zA - zB) * 180) / Math.PI;
const rails: Part[] = [-1.1, 1.1].map((x): Part => ({
  s: 'box', d: [0.05, 0.05, railLen], at: [x, (RISE + STEPS * RISE) / 2 + 0.9, (zA + zB) / 2], rot: [railAngle, 0, 0], c: 'steel',
}));

export const GTA_GUTTER_BOWLS_WALL: readonly PrefabDef[] = [
  {
    id: 'gutter-wall-stair', name: 'Gutter Wall Stair', category: 'prop', uses: ['place'],
    tags: ['gta', 'skate', 'stair', 'steps', 'handrail', 'concrete', 'gutter', 'entrance'], emoji: [],
    footprint: { r: 1.6, h: 2.9 },
    about: 'Gnome Theft Auto: the Gutter Bowls\' street stair. Eight concrete steps (0.25 rise, 0.3 run, 2.4 wide) up to a 2 m wall, a steel handrail each side. The wall is at z = 0, the steps come out to +z. Life-size metres.',
    examine: [
      'Eight concrete steps cut into the wall of the Long Gutter, with a steel rail down each side that has been ridden a good deal more than it has been held.',
      'Saying: a stair is only a hill that has agreed to be counted, and the rail is the part that does the counting.',
      'Tip: the rail starts low and finishes higher than the wall, which is how the older gnomes tell you it was built for sliding.',
      'Joke: the council calls it an entrance, the skaters call it a line, and the stair has stopped answering either.',
      'Scratched into the top step is a small tally of everyone who came up it and a longer one of everyone who came down it faster.',
    ],
    parts: [...treads, ...nosings, ...posts, ...rails],
  },
];
