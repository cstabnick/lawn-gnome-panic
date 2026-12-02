// Gnome Theft Auto (FX07, D8): the Double Pot's two halves as tapered terracotta pots, and the sales-door dressing.
//
// The pot is two prefabs the game stacks round each office half and scales non-uniformly (a unit pot is 1 wide, 1 tall):
//  - `double-pot-foot`  the ground storey, y 0..1 (the game: 9.3 m), open on +x so the tunnel wall stays bare;
//  - `double-pot-shell` the tapered body, rim, soil lip and round windows, y 0..1 (the game: from 9.3 m up to the roof + rim).
// Both are drawn for a 42.4 m footprint (half 0.5 = 21.2 m, the tower's 21 m half-width plus a 0.2 m gap). Numbers:
// wall outside at 0.5108 (0.66 m off the tower), body top at 0.566 (3.0 m off), rim outside at 0.5802 (3.6 m off).
import type { Part, PrefabDef } from '../types';

const TERRACOTTA = 0xd9814f;
const CLAY = 0xb8582f;
const SOIL = 0x3a2a1c;
const PANE = 0x34505e;
const BEIGE = 0xd9c8a5;
const CREAM = 0xf3ead2;

// ---- the shell ------------------------------------------------------------------------------------------------------
const W0 = 0.5108; // body half-width at the bottom (also the foot's wall outside)
const W1 = 0.566; // body half-width at its top (the rim's foot)
const BODY = 0.93; // the body ends here; the rim sits on top of it up to 1
const RIM = 0.5802; // rim outside half-width
const IN = 0.502; // inner edge of the rim and soil lip, and of the foot walls (0.29 m clear of the tower; off 21.2 m so it shares no plane with street props)
const hw = (y: number): number => W0 + ((W1 - W0) * y) / BODY;
const SQ2 = Math.SQRT2;

const shellParts: Part[] = [
  // a square frustum is a 4-sided cylinder turned 45 degrees: wider at the top, like a pot
  { s: 'cyl', d: [W1 * SQ2, W0 * SQ2, BODY], at: [0, BODY / 2, 0], rot: [0, 45, 0], c: TERRACOTTA, seg: 4 },
  // the fat rim: four boxes round a 0.5 half-width hole, top at y = 1
  { s: 'box', d: [2 * RIM, 0.07, RIM - IN], at: [0, 0.965, -(RIM + IN) / 2], c: CLAY },
  { s: 'box', d: [2 * RIM, 0.07, RIM - IN], at: [0, 0.965, (RIM + IN) / 2], c: CLAY },
  { s: 'box', d: [RIM - IN, 0.07, 2 * IN], at: [-(RIM + IN) / 2, 0.965, 0], c: CLAY, mirror: true },
  // the soil lip: a dark strip on the inner half of the rim top
  { s: 'box', d: [1.08, 0.0025, 0.54 - IN], at: [0, 1.00125, -(IN + 0.54) / 2], c: SOIL },
  { s: 'box', d: [1.08, 0.0025, 0.54 - IN], at: [0, 1.00125, (IN + 0.54) / 2], c: SOIL },
  { s: 'box', d: [0.54 - IN, 0.0025, 2 * IN - 0.04], at: [-(IN + 0.54) / 2, 1.00125, 0], c: SOIL, mirror: true },
];
// round "drainage-hole" windows: three rows, four across, on every face (squashed a little: the game stretches y)
for (const y of [0.2, 0.5, 0.8]) {
  const r = 0.03, t = 0.004, face = hw(y) + 0.0005;
  for (const c of [0.14, 0.3]) {
    shellParts.push({ s: 'cyl', d: [r, r, t], at: [c, y, face], rot: [90, 0, 0], scale: [1, 1, 0.88], c: PANE, seg: 14, mirror: true });
    shellParts.push({ s: 'cyl', d: [r, r, t], at: [c, y, -face], rot: [90, 0, 0], scale: [1, 1, 0.88], c: PANE, seg: 14, mirror: true });
  }
  for (const z of [-0.3, -0.14, 0.14, 0.3]) {
    shellParts.push({ s: 'cyl', d: [r, r, t], at: [face, y, z], rot: [0, 0, 90], scale: [0.88, 1, 1], c: PANE, seg: 14, mirror: true });
  }
}

// ---- the foot -------------------------------------------------------------------------------------------------------
const S1 = W0; // wall outside
const S2 = 0.5283; // saucer outside (1.2 m off the tower)
const XE = 0.4953; // the tower face on the open side (x = 21 m)
const SH = 0.095; // saucer height (0.9 m)
const wallH = 1 - SH;
const footParts: Part[] = [
  // three terracotta walls (north, south, west), open on +x
  { s: 'box', d: [S1 + XE, wallH, S1 - IN], at: [(XE - S1) / 2, SH + wallH / 2, -(IN + S1) / 2], c: TERRACOTTA },
  { s: 'box', d: [S1 + XE, wallH, S1 - IN], at: [(XE - S1) / 2, SH + wallH / 2, (IN + S1) / 2], c: TERRACOTTA },
  { s: 'box', d: [S1 - IN, wallH, 2 * IN], at: [-(IN + S1) / 2, SH + wallH / 2, 0], c: TERRACOTTA },
  // the pale saucer band at the foot
  { s: 'box', d: [S2 + XE, SH, S2 - IN], at: [(XE - S2) / 2, SH / 2, -(IN + S2) / 2], c: 0xe9d3b0 },
  { s: 'box', d: [S2 + XE, SH, S2 - IN], at: [(XE - S2) / 2, SH / 2, (IN + S2) / 2], c: 0xe9d3b0 },
  { s: 'box', d: [S2 - IN, SH, 2 * IN], at: [-(IN + S2) / 2, SH / 2, 0], c: 0xe9d3b0 },
];

// ---- the tower crane ------------------------------------------------------------------------------------------------
const craneParts: Part[] = [
  { s: 'box', d: [3, 0.5, 3], at: [0, 0.25, 0], c: 'stone' }, // footing
  { s: 'box', d: [0.2, 20, 0.2], at: [0.7, 10.5, 0.7], c: 'trim', mirror: true }, // mast corners
  { s: 'box', d: [0.2, 20, 0.2], at: [0.7, 10.5, -0.7], c: 'trim', mirror: true },
];
for (const y of [4, 8, 12, 16]) {
  craneParts.push({ s: 'box', d: [1.4, 0.12, 0.12], at: [0, y, 0.7], c: 'tint' }); // lattice bands
  craneParts.push({ s: 'box', d: [1.4, 0.12, 0.12], at: [0, y, -0.7], c: 'tint' });
  craneParts.push({ s: 'box', d: [0.12, 0.12, 1.4], at: [0.7, y, 0], c: 'tint', mirror: true });
}
craneParts.push(
  { s: 'box', d: [1.8, 0.9, 1.8], at: [0, 20.95, 0], c: 'trim' }, // slewing head
  { s: 'box', d: [1.0, 1.1, 1.3], at: [0.9, 22.0, 0.6], c: 'tint' }, // cab
);
const jib = 'jib';
const jibPart = (p: Part): Part => ({ ...p, group: jib });
craneParts.push(
  jibPart({ s: 'box', d: [0.28, 0.28, 18], at: [0, 22.6, 8.4], c: 'tint' }), // jib top chord
  jibPart({ s: 'box', d: [0.28, 0.28, 18], at: [0, 21.4, 8.4], c: 'tint' }), // jib bottom chord
  jibPart({ s: 'box', d: [0.07, 1.5, 0.07], at: [0, 22.0, 3], rot: [-38, 0, 0], c: 'trim' }), // web diagonals
  jibPart({ s: 'box', d: [0.07, 1.5, 0.07], at: [0, 22.0, 6.5], rot: [38, 0, 0], c: 'trim' }),
  jibPart({ s: 'box', d: [0.07, 1.5, 0.07], at: [0, 22.0, 10], rot: [-38, 0, 0], c: 'trim' }),
  jibPart({ s: 'box', d: [0.07, 1.5, 0.07], at: [0, 22.0, 13.5], rot: [38, 0, 0], c: 'trim' }),
  jibPart({ s: 'box', d: [0.28, 0.28, 8], at: [0, 22.0, -4], c: 'tint' }), // counter-jib
  jibPart({ s: 'box', d: [1.6, 1.4, 1.2], at: [0, 21.6, -6.8], c: 'stone' }), // counterweights (21.6 +- 0.7)
  jibPart({ s: 'box', d: [1.4, 1.2, 1.0], at: [0, 22.9, -6.8], c: 'stone-dark' }), // sits on the first (top 22.3)
  jibPart({ s: 'box', d: [0.7, 0.4, 0.9], at: [0, 21.0, 13.5], c: 'trim' }), // trolley
  jibPart({ s: 'cyl', d: [0.03, 0.03, 12], at: [0, 14.8, 13.5], c: 'iron-dark', seg: 4 }), // hoist cable
  jibPart({ s: 'box', d: [0.5, 0.8, 0.5], at: [0, 8.4, 13.5], c: 'trim' }), // hook block
  jibPart({ s: 'box', d: [1.5, 0.8, 1.5], at: [0, 7.2, 13.5], c: 'sand' }), // a pallet of beige blocks
);

const POT_HINT = 'Gnome Theft Auto';

export const GTA_DOUBLE_POT: readonly PrefabDef[] = [
  {
    id: 'double-pot-shell', name: 'Double Pot Shell', category: 'prop', uses: ['place'],
    tags: ['pot', 'flowerpot', 'terracotta', 'tower', 'shell', 'rim', 'double-pot', 'gta'], emoji: [],
    footprint: { r: 0.6, h: 1 },
    about: `${POT_HINT}: the body of a giant terracotta pot, 1 wide and 1 tall at scale 1: a tapered square body, a fat rim, a dark soil lip and rows of round windows. The game scales it round a tower, from just above the foot (double-pot-foot) to just above the roof.`,
    examine: [
      'A tower dressed as a flower pot: orange clay sides that lean outward, a fat rim round the top and rows of round dark holes where the water would leave.',
      'Saying: a pot is only a hole with ambitions, and this one has ambitions to be an address.',
      'Tip: the rim is wider than the street kerb below it. Walk in the middle of the pavement and it only looks like it is falling on you.',
      'Joke: it has holes in the bottom so the water drains out. The HOA has asked the water to stay in.',
      'Somebody has painted the clay to look older than it is, and then the rain has painted it back.',
    ],
    parts: shellParts,
  },
  {
    id: 'double-pot-foot', name: 'Double Pot Foot', category: 'prop', uses: ['place'],
    tags: ['pot', 'foot', 'saucer', 'terracotta', 'wall', 'double-pot', 'gta'], emoji: [],
    footprint: { r: 0.6, h: 1 },
    about: `${POT_HINT}: the ground storey of the Double Pot, 1 wide and 1 tall at scale 1: three terracotta walls on a pale saucer band, open on +x so the tunnel wall stays bare. Build it, scale it (42.4 x 9.3 x 42.4 in the game) and turn it so the open side faces the tunnel.`,
    examine: [
      'The foot of a very large pot: clay walls standing on a pale saucer band, the saucer wide enough to catch what the pot spills.',
      'Saying: every pot needs a saucer, and every saucer needs somebody to empty it, and nobody ever asks who.',
      'Tip: the open side is the tunnel. Go in there and the walls stop, so do the pavements and so does the HOA, for about a minute.',
      'Joke: the saucer is pale, the wall is orange, and the architect has described the two together as a choice.',
      'A tide line runs round the saucer a hand above the ground. It says the pot has been full before.',
    ],
    parts: footParts,
  },
  {
    id: 'even-estates-sales-canopy', name: 'Even-Estates Sales Canopy', category: 'prop', uses: ['place'],
    tags: ['canopy', 'awning', 'beige', 'scallop', 'shop', 'sales', 'even-estates', 'thorne', 'gta'], emoji: [],
    tint: BEIGE, trim: CREAM,
    footprint: { r: 2, h: 0.7 },
    about: `${POT_HINT}: a beige fabric canopy 4 m wide and 1.2 m deep with a scalloped front edge and cream stripes, hung over a door: its back (-z) edge goes on the wall, 0.7 m above its lowest point. Tint colours the fabric, trim the stripes.`,
    examine: [
      'A beige cloth roof over a door, sloping out from the wall, with cream stripes and a scalloped edge that hangs in little half-moons.',
      'Saying: the shade goes to whoever is standing at the door, and the shade is always beige.',
      'Tip: the scallops drip in the rain. Stand just behind the third one and you are under the only dry bit.',
      'Joke: the scalloped edge is the only curved line in the whole estate, and it has been asked to keep it to itself.',
      'A tag sewn inside the hem reads Even Cloth, one tone, no returns. The tone is the one you are looking at.',
    ],
    parts: [
      { s: 'box', d: [4, 0.05, 1.28], at: [0, 0.42, 0], rot: [20, 0, 0], c: 'tint' }, // the fabric, sloping down toward +z
      { s: 'box', d: [0.4, 0.054, 1.29], at: [0.4, 0.42, 0], rot: [20, 0, 0], c: 'trim', mirror: true }, // cream stripes
      { s: 'box', d: [0.4, 0.054, 1.29], at: [1.2, 0.42, 0], rot: [20, 0, 0], c: 'trim', mirror: true },
      { s: 'ball', d: [0.2], at: [0, 0.2, 0.6], scale: [1, 1, 0.3], c: 'tint', seg: 8 }, // scalloped front edge
      { s: 'ball', d: [0.2], at: [0.45, 0.2, 0.6], scale: [1, 1, 0.3], c: 'trim', seg: 8, mirror: true },
      { s: 'ball', d: [0.2], at: [0.9, 0.2, 0.6], scale: [1, 1, 0.3], c: 'tint', seg: 8, mirror: true },
      { s: 'ball', d: [0.2], at: [1.35, 0.2, 0.6], scale: [1, 1, 0.3], c: 'trim', seg: 8, mirror: true },
      { s: 'ball', d: [0.2], at: [1.8, 0.2, 0.6], scale: [1, 1, 0.3], c: 'tint', seg: 8, mirror: true },
      { s: 'box', d: [4, 0.1, 0.06], at: [0, 0.62, -0.62], c: 'iron' }, // the wall bar
      { s: 'cyl', d: [0.02, 0.02, 1.3], at: [1.85, 0.12, 0], rot: [90, 0, 0], c: 'iron', seg: 6, mirror: true }, // arms
    ],
  },
  {
    id: 'model-estate-display', name: 'Model Estate Display', category: 'prop', uses: ['place'],
    tags: ['model', 'estate', 'display', 'window', 'houses', 'beige', 'even-estates', 'sales', 'gta'], emoji: [],
    footprint: { r: 1.3, h: 1.5 },
    about: `${POT_HINT}: a shop display window 2.6 m wide, 1.5 m tall and 0.5 m deep, with a green board of ten identical beige houses behind glass. Stand it on its plinth (y = 0) or lift it to eye height; its front is +z.`,
    examine: [
      'A glass box with a small green field inside and ten little beige houses on it, every one the same, every roof the same, every door the same.',
      'Saying: if you have seen one house you have seen them all, and that is the sales pitch.',
      'Tip: count the houses twice. You will get ten both times, and so will everyone who counts them, and that is the point.',
      'Joke: there is one tiny tree in the corner. It is the same as the houses. It has been sold.',
      'No gnome is allowed to be in the model. A card says so, and the card has a very small gnome crossed out on it.',
    ],
    parts: [
      { s: 'box', d: [2.6, 0.15, 0.5], at: [0, 0.075, 0], c: 'clay' }, // plinth
      { s: 'box', d: [2.6, 0.1, 0.5], at: [0, 1.45, 0], c: 'clay' }, // top rail
      { s: 'box', d: [0.1, 1.5, 0.5], at: [1.25, 0.75, 0], c: 'clay', mirror: true }, // frame sides
      { s: 'box', d: [2.4, 1.3, 0.04], at: [0, 0.75, -0.23], c: BEIGE }, // back panel
      { s: 'box', d: [2.4, 1.25, 0.02], at: [0, 0.78, 0.23], c: 'glass', alpha: 0.25 }, // glass
      { s: 'box', d: [2.3, 0.06, 0.4], at: [0, 0.18, 0], c: 'green' }, // the green board
      // two rows of five houses: body and a four-sided roof
      { s: 'box', d: [0.22, 0.14, 0.14], at: [0, 0.28, -0.1], c: BEIGE },
      { s: 'box', d: [0.22, 0.14, 0.14], at: [0.5, 0.28, -0.1], c: BEIGE, mirror: true },
      { s: 'box', d: [0.22, 0.14, 0.14], at: [1.0, 0.28, -0.1], c: BEIGE, mirror: true },
      { s: 'box', d: [0.22, 0.14, 0.14], at: [0, 0.28, 0.12], c: BEIGE },
      { s: 'box', d: [0.22, 0.14, 0.14], at: [0.5, 0.28, 0.12], c: BEIGE, mirror: true },
      { s: 'box', d: [0.22, 0.14, 0.14], at: [1.0, 0.28, 0.12], c: BEIGE, mirror: true },
      { s: 'cone', d: [0.16, 0.09], at: [0, 0.395, -0.1], rot: [0, 45, 0], c: 0xb09a74, seg: 4 },
      { s: 'cone', d: [0.16, 0.09], at: [0.5, 0.395, -0.1], rot: [0, 45, 0], c: 0xb09a74, seg: 4, mirror: true },
      { s: 'cone', d: [0.16, 0.09], at: [1.0, 0.395, -0.1], rot: [0, 45, 0], c: 0xb09a74, seg: 4, mirror: true },
      { s: 'cone', d: [0.16, 0.09], at: [0, 0.395, 0.12], rot: [0, 45, 0], c: 0xb09a74, seg: 4 },
      { s: 'cone', d: [0.16, 0.09], at: [0.5, 0.395, 0.12], rot: [0, 45, 0], c: 0xb09a74, seg: 4, mirror: true },
      { s: 'cone', d: [0.16, 0.09], at: [1.0, 0.395, 0.12], rot: [0, 45, 0], c: 0xb09a74, seg: 4, mirror: true },
    ],
  },
  {
    id: 'tower-crane', name: 'Levelright Tower Crane', category: 'prop', uses: ['place'],
    tags: ['crane', 'tower', 'jib', 'lattice', 'mast', 'counterweight', 'levelright', 'construction', 'beige', 'orange', 'gta'], emoji: [],
    tint: BEIGE, trim: 0xe8822e,
    footprint: { r: 1.6, h: 23 },
    pivots: { jib: [0, 22, 0] },
    about: `${POT_HINT}: a Levelright tower crane, 22 m tall with a 18 m jib (+z) and a counter-jib, beige lattice and orange corners, a pallet of beige blocks on the hook. The jib is the pivot 'jib': turn it about y. Tint colours the bands, trim the corners.`,
    examine: [
      'A tall lattice crane in beige and orange with a long arm out one way, a pair of concrete blocks the other way and a pallet of beige blocks on a thin hook.',
      'Crane saying: the arm that lifts is the arm that waits, and a crane is mostly waiting at the top of a very long ladder.',
      'Tip: never stand under the pallet. The hook is rated for beige blocks, and it has opinions about everything else.',
      'Joke: the crane turns very slowly, so that no part of the estate can say it was built any faster than any other part.',
      'Painted on the cab in tidy letters: LEVEL IS KIND. Somebody has added underneath, in pencil, for now.',
    ],
    parts: craneParts,
  },
];
