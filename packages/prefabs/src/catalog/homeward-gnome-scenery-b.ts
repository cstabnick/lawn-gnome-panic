import type { PrefabDef } from '../types';

// Spillford homes: things the creek washed up, lived in. Placed at scale by the game (each at most 3 units here).
export const HOMEWARD_SCENERY_B: PrefabDef[] = [
  {
    id: 'jam-jar-house',
    name: 'Jam-jar house',
    category: 'prop',
    uses: ['place'],
    tags: ['jar', 'jam', 'glass', 'house', 'home', 'spillford'],
    emoji: ['🫙'],
    footprint: { r: 0.7, h: 0.9 },
    about: 'A glass jar on its side, a Spillford home: a red lid with a door in it and a pot plant on the roof. Glass and jam are fixed.',
    examine: [
      'A pale house, round as a log, with a red lid for a roof and a door set into the lid.',
      'The creek brought it down whole. Inside, something red and sticky has set hard, and nobody will open it.',
      'Gnome saying: never trust a house you can see through, or one that rolls down the bank.',
      'Tip: the lid is the door and the roof both, so mind the rain that runs in from the top.',
      'Someone has planted a pot on the roof. It is doing better than the rest of the street.',
    ],
    parts: [
      // the jar: a glass cylinder lying along z, lid end at +z
      { s: 'cyl', d: [0.45, 0.45, 1.2], rot: [90, 0, 0], at: [0, 0.45, 0], c: 'glass', alpha: 0.55, seg: 10 },
      // the jam inside, seen through the glass
      { s: 'cyl', d: [0.38, 0.38, 1.0], rot: [90, 0, 0], at: [0, 0.45, 0], c: 'ruby', seg: 10 },
      // the lid, the front end of the house
      { s: 'cyl', d: [0.46, 0.46, 0.12], rot: [90, 0, 0], at: [0, 0.45, 0.66], c: 'red', seg: 10 },
      // the door in the lid
      { s: 'box', d: [0.24, 0.36, 0.03], at: [0, 0.36, 0.72], c: 'wood-dark' },
      // a stone step in front of the door
      { s: 'box', d: [0.4, 0.06, 0.22], at: [0, 0.03, 0.85], c: 'stone' },
      // a pot plant on the roof: pot, then leaves
      { s: 'cyl', d: [0.08, 0.1, 0.12], at: [0, 0.96, -0.3], c: 'terracotta', seg: 8 },
      { s: 'ball', d: [0.09], at: [0, 1.1, -0.3], c: 'leaf', seg: 6 },
    ],
  },
  {
    id: 'boot-house',
    name: 'Boot house',
    category: 'prop',
    uses: ['place'],
    tags: ['boot', 'shoe', 'leather', 'house', 'home', 'spillford'],
    emoji: ['👢'],
    footprint: { r: 0.4, h: 1.7 },
    about: 'An old boot standing on its heel, a Spillford home: a door in the shaft, a window in the toe and a pot plant on top.',
    examine: [
      'An old boot, tall as a gnome, with a door cut into its leg and a window set in the toe.',
      'Gnome saying: a boot on the Spill walks on its heel, and it never comes home dry.',
      'Tip: the toe is the warm end of the house. Keep its window clear or the cold comes in there.',
      'A pot plant grows out of the top of the leg. The boot was not built for that, and neither was the plant.',
      'The laces are tied to the door handle, so nobody can say who is in and who is out.',
    ],
    parts: [
      // the leg (shaft), standing on the ground, the heel at the back
      { s: 'box', d: [0.7, 1.3, 0.45], at: [0, 0.65, -0.225], c: 'leather' },
      // the foot, narrower than the leg so the sides do not share a plane
      { s: 'box', d: [0.6, 0.22, 0.75], at: [0, 0.11, 0.2], c: 'leather-dark' },
      // the door in the leg, above the foot
      { s: 'box', d: [0.22, 0.5, 0.03], at: [-0.1, 0.5, 0.02], c: 'wood-dark' },
      // the window in the toe
      { s: 'box', d: [0.2, 0.12, 0.03], at: [0, 0.13, 0.585], c: 'glass', alpha: 0.6 },
      // a pot plant on the top of the leg
      { s: 'cyl', d: [0.14, 0.1, 0.2], at: [0.15, 1.4, -0.22], c: 'terracotta', seg: 8 },
      { s: 'ball', d: [0.14], at: [0.15, 1.6, -0.22], c: 'leaf', seg: 6 },
    ],
  },
  {
    id: 'tin-house',
    name: 'Tin house',
    category: 'prop',
    uses: ['place'],
    tags: ['tin', 'can', 'metal', 'house', 'home', 'spillford'],
    emoji: ['🥫'],
    tint: 'silver',
    footprint: { r: 0.5, h: 1.7 },
    about: 'A tin can standing on its end, a Spillford home: a black door, a window, a red label band and a stove pipe. Tint is the tin.',
    examine: [
      'A tin can stood on its end, with a dark door, a small window and a stove pipe on the lid.',
      'Gnome saying: shake a tin before you open it, or it will open you, and the creek will know.',
      'Tip: a tin is warm in the sun and colder than the Spill at night, so keep the stove going.',
      'The red band is a label. Nobody here can read it, so it is painted with a bean instead.',
      'Smoke from the stove pipe means dinner. No smoke means someone has gone down to the creek for clay.',
    ],
    parts: [
      // the can body: tinted, standing on the ground
      { s: 'cyl', d: [0.45, 0.45, 1.2], at: [0, 0.6, 0], c: 'tint', seg: 12 },
      // the red label band round the top third
      { s: 'cyl', d: [0.47, 0.47, 0.2], at: [0, 1.0, 0], c: 'red', seg: 12 },
      // the lid, overlapping the top so it does not share a plane with the can
      { s: 'cyl', d: [0.46, 0.46, 0.04], at: [0, 1.21, 0], c: 'iron-dark', seg: 12 },
      // the door
      { s: 'box', d: [0.3, 0.5, 0.04], at: [0, 0.3, 0.46], c: 'wood-dark' },
      // the window
      { s: 'box', d: [0.16, 0.16, 0.04], at: [-0.22, 0.7, 0.42], c: 'glass', alpha: 0.6 },
      // the stove pipe out of the lid
      { s: 'cyl', d: [0.06, 0.06, 0.5], at: [0.2, 1.43, 0], c: 'iron', seg: 8 },
    ],
  },
];
