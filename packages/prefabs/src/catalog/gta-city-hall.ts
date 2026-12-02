// Gnome Theft Auto (FX07, D8): Turfton City Hall, an upside-down terracotta planter, and its forecourt pieces.
import type { PrefabDef } from '../types';

const POT = 0xc4622f;      // terracotta
const POT_LIGHT = 0xd0713a;
const POT_DARK = 0x8f4524; // rim and foot
const GLAZE = 0xe8d8b0;    // the pale glaze line
const TURF = 0x4caf2e;     // astroturf
const GLASS = 0xa8dcf0;

export const GTA_CITY_HALL: readonly PrefabDef[] = [
  {
    id: 'gta-city-hall', name: 'Turfton City Hall', category: 'prop', uses: ['place'],
    tags: ['city', 'hall', 'council', 'pot', 'planter', 'terracotta', 'building', 'turfton', 'astroturf', 'steps', 'mayor'],
    emoji: [],
    footprint: { r: 10.3, h: 12.8 },
    about: 'Gnome Theft Auto: Turfton City Hall, the biggest flower pot in the yard turned upside down. Terracotta rim, three tapering tiers, round windows, a glass cupola in the drainage hole, a stone plaque over a double door and green astroturf steps. About 17 wide, 20.5 deep (steps) and 12.8 tall; the door faces +z; the game scales it by footprint and letters the plaque.',
    examine: [
      'Turfton built its City Hall from the biggest pot in the yard and turned it over, so the council could not be planted.',
      'The steps are astroturf. It has never needed water, and the council has never needed an excuse.',
      'The little glass hat on top is the drainage hole. Rain gets in. Opinions get out.',
      'Tip: the front door opens inward, the back door opens onto a flowerbed, and both lead to a form.',
      'A chalk line on the rim says: this side up. Somebody has crossed out up.',
    ],
    parts: [
      // The upside-down pot: rim at the ground, tiers narrowing upward.
      { s: 'cyl', d: [8.5, 8.5, 1.5], at: [0, 0.75, 0], c: POT_DARK, seg: 24, name: 'rim' },
      { s: 'cyl', d: [8.55, 8.55, 0.25], at: [0, 1.5, 0], c: GLAZE, seg: 24 },
      { s: 'cyl', d: [7.2, 8.0, 3.2], at: [0, 3.1, 0], c: POT, seg: 24, name: 'tier-1' },
      { s: 'cyl', d: [7.25, 7.25, 0.2], at: [0, 4.7, 0], c: GLAZE, seg: 24 },
      { s: 'cyl', d: [5.6, 6.8, 3.0], at: [0, 6.2, 0], c: POT_LIGHT, seg: 24, name: 'tier-2' },
      { s: 'cyl', d: [5.65, 5.65, 0.2], at: [0, 7.7, 0], c: GLAZE, seg: 24 },
      { s: 'cyl', d: [4.0, 5.2, 2.6], at: [0, 9.0, 0], c: POT, seg: 24, name: 'tier-3' },
      { s: 'cyl', d: [4.05, 4.05, 0.2], at: [0, 10.3, 0], c: GLAZE, seg: 24 },
      { s: 'cyl', d: [2.8, 3.2, 0.8], at: [0, 10.7, 0], c: POT_DARK, seg: 20, name: 'foot-ring' },
      // The drainage hole: a dark rim and a glass cupola.
      { s: 'cyl', d: [2.0, 2.0, 0.1], at: [0, 11.13, 0], c: 0x2a1a12, seg: 16, name: 'drain-hole' },
      { s: 'cyl', d: [1.3, 1.7, 1.0], at: [0, 11.62, 0], c: GLASS, alpha: 0.7, seg: 16, name: 'cupola' },
      { s: 'ball', d: [1.3], at: [0, 12.1, 0], scale: [1, 0.5, 1], c: GLASS, alpha: 0.7, seg: 12 },
      // Astroturf steps, wide shallow boxes down to the ground.
      { s: 'box', d: [12, 0.45, 7], at: [0, 0.225, 8.5], c: TURF, name: 'step-1' },
      { s: 'box', d: [11.2, 0.9, 6], at: [0, 0.45, 8.0], c: TURF, name: 'step-2' },
      { s: 'box', d: [10.4, 1.35, 5], at: [0, 0.675, 7.5], c: TURF, name: 'step-3' },
      { s: 'box', d: [9.6, 1.8, 4], at: [0, 0.9, 7.0], c: TURF, name: 'step-4' },
      // The door: a pale surround and two civic doors.
      { s: 'box', d: [3.6, 3.4, 0.5], at: [0, 3.5, 7.6], c: 0xd8c9a6, name: 'door-surround' },
      { s: 'box', d: [1.3, 2.8, 0.6], at: [0.68, 3.2, 7.6], c: 0x5a3a22, mirror: true, name: 'door' },
      { s: 'box', d: [0.1, 0.5, 0.1], at: [0.15, 3.2, 7.95], c: 0xc9a227, mirror: true },
      // The stone plaque over the door (the game letters it on the +z face at z 7.0).
      { s: 'box', d: [5.0, 1.1, 1.6], at: [0, 5.6, 6.2], c: 0xcfc9b8, name: 'plaque' },
      // Rows of small round windows.
      { s: 'cyl', d: [0.38, 0.38, 0.5], at: [3.6, 3.2, 6.6], rot: [90, 0, 0], c: GLASS, alpha: 0.85, mirror: true, seg: 10 },
      { s: 'cyl', d: [0.38, 0.38, 0.5], at: [5.4, 3.2, 5.1], rot: [90, 0, 0], c: GLASS, alpha: 0.85, mirror: true, seg: 10 },
      { s: 'cyl', d: [0.38, 0.38, 0.5], at: [0, 6.9, 5.7], rot: [90, 0, 0], c: GLASS, alpha: 0.85, seg: 10 },
      { s: 'cyl', d: [0.38, 0.38, 0.5], at: [2.4, 6.9, 5.2], rot: [90, 0, 0], c: GLASS, alpha: 0.85, mirror: true, seg: 10 },
      { s: 'cyl', d: [0.38, 0.38, 0.5], at: [4.2, 6.9, 3.9], rot: [90, 0, 0], c: GLASS, alpha: 0.85, mirror: true, seg: 10 },
      { s: 'cyl', d: [0.34, 0.34, 0.5], at: [0, 9.1, 4.4], rot: [90, 0, 0], c: GLASS, alpha: 0.85, seg: 10 },
      { s: 'cyl', d: [0.34, 0.34, 0.5], at: [2.0, 9.1, 4.0], rot: [90, 0, 0], c: GLASS, alpha: 0.85, mirror: true, seg: 10 },
    ],
  },
  {
    id: 'zoning-board-bench', name: 'Zoning Board Bench', category: 'furniture', uses: ['place'],
    tags: ['bench', 'zoning', 'board', 'civic', 'seat', 'council', 'brass', 'plate', 'city', 'hall'],
    emoji: [],
    about: 'Gnome Theft Auto: the Zoning Board\'s long civic bench on City Hall\'s top step. About 2.4 long, 0.9 tall, a seat and back on iron feet and a small brass ZONING BOARD plate on the back. Seats five.',
    examine: [
      'A long green bench with five worn dips in it, one for each member of the Zoning Board.',
      'The brass plate says ZONING BOARD. It has been polished more often than the bench has been sat on.',
      'Tip: the board meets here at dawn, in the one hour the steps are not in the sun.',
      'Joke: the fifth seat is reserved for a member nobody has met. Minutes are taken anyway.',
      'Scratched under the seat: permitted, pending, permitted, denied, pending.',
    ],
    parts: [
      { s: 'box', d: [2.4, 0.08, 0.5], at: [0, 0.3, 0], c: 0x5b7f4a },                     // seat
      { s: 'box', d: [2.4, 0.4, 0.07], at: [0, 0.6, -0.22], c: 0x5b7f4a },                 // back
      { s: 'box', d: [2.5, 0.07, 0.1], at: [0, 0.84, -0.22], c: 0x4a6a3c },                // top rail
      { s: 'box', d: [0.08, 0.3, 0.46], at: [1.12, 0.15, 0], c: 'iron', mirror: true },     // end feet
      { s: 'box', d: [0.08, 0.3, 0.46], at: [0.0, 0.15, 0], c: 'iron' },                    // middle foot
      { s: 'box', d: [0.5, 0.12, 0.03], at: [0, 0.62, -0.17], c: 0xc9a227 },               // brass plate
    ],
  },
  {
    id: 'ribbon-podium', name: 'Ribbon Podium', category: 'furniture', uses: ['place', 'read'],
    tags: ['podium', 'ribbon', 'cut', 'red', 'mayor', 'lectern', 'ceremony', 'city', 'hall', 'scissors'],
    emoji: [],
    about: 'Gnome Theft Auto: the ribbon-cutting podium on City Hall\'s forecourt. About 1 wide, 1.1 tall: a pale wood stand with a cut red ribbon draped over it and a cream plate panel on the front, which the game letters.',
    examine: [
      'A wooden podium with a red ribbon draped over it, cut clean in two. The scissors were taken home as a souvenir.',
      'The ribbon has been cut so often it is mostly knots. The council keeps one in reserve.',
      'Tip: stand behind it and everyone assumes you have an announcement. It works for gnomes with none.',
      'Joke: the plate on the front is the only thing in Turfton that has been signed for in full.',
      'The top is worn smooth where a lot of speeches were gripped, mostly in the middle.',
    ],
    parts: [
      { s: 'box', d: [0.9, 1.0, 0.5], at: [0, 0.5, 0], c: 0xb98a55 },                      // body
      { s: 'box', d: [1.0, 0.07, 0.6], at: [0, 1.035, 0], c: 0x8a6238 },                   // top
      { s: 'box', d: [0.7, 0.4, 0.04], at: [0, 0.45, 0.25], c: 0xf2ead8 },                 // plate panel (front face z 0.27)
      { s: 'box', d: [0.96, 0.12, 0.56], at: [0, 0.82, 0], c: 0xd32f2f },                  // ribbon band round the top
      { s: 'box', d: [0.12, 0.34, 0.03], at: [-0.3, 0.64, 0.29], rot: [0, 0, 8], c: 0xd32f2f }, // tail, left
      { s: 'box', d: [0.12, 0.28, 0.03], at: [0.34, 0.67, 0.29], rot: [0, 0, -14], c: 0xb71c1c }, // tail, right (cut)
    ],
  },
  {
    id: 'gold-revolving-door', name: 'Gold Revolving Door', category: 'prop', uses: ['place'],
    tags: ['door', 'revolving', 'gold', 'lobby', 'thorne', 'glass', 'entrance', 'turfton', 'tower'],
    emoji: [],
    about: 'Gnome Theft Auto: the gold revolving door in Thorne Tower\'s lobby. About 2.6 wide, 2.9 tall and 1.6 deep: a gold frame round a glass drum with a cross of gold vanes. Faces +z.',
    examine: [
      'A glass drum in a gold frame, with four gold leaves that turn so that nobody ever has to hold a door open for anybody.',
      'Thorne Lawn & Order installed it to keep the draught, and the public, firmly out of the lobby.',
      'Tip: go in at the pace of the door. Gnomes who push it get a free lap and a polite cough.',
      'Joke: it turns in only one direction, which the HOA calls consistency and everyone else calls a loop.',
      'The brass says wipe your boots. The door has never once been seen to need it.',
    ],
    parts: [
      { s: 'box', d: [2.6, 0.12, 1.6], at: [0, 0.06, 0], c: 0x2a2a30, name: 'sill' },
      { s: 'box', d: [0.14, 2.7, 1.5], at: [-1.24, 1.47, 0], c: 0xc9a227, name: 'jamb-left' },
      { s: 'box', d: [0.14, 2.7, 1.5], at: [1.24, 1.47, 0], c: 0xc9a227, name: 'jamb-right' },
      { s: 'box', d: [2.68, 0.2, 1.64], at: [0, 2.8, 0], c: 0xc9a227, name: 'lintel' },
      { s: 'cyl', d: [1.0, 1.0, 2.6], at: [0, 1.42, 0], c: 0x89c4e1, alpha: 0.35, seg: 12, name: 'glass-drum' },
      { s: 'box', d: [1.9, 2.5, 0.05], at: [0, 1.37, 0], c: 0xc9a227, name: 'vane-a' },
      { s: 'box', d: [0.05, 2.5, 1.9], at: [0, 1.37, 0], c: 0xc9a227, name: 'vane-b' },
      { s: 'cyl', d: [0.12, 0.12, 2.6], at: [0, 1.42, 0], c: 0xe8c14a, seg: 8, name: 'spindle' },
    ],
  },
  {
    id: 'topiary-cube', name: 'Topiary Cube', category: 'prop', uses: ['place'],
    tags: ['topiary', 'cube', 'hedge', 'clipped', 'box', 'boxwood', 'pot', 'thorne', 'turfton', 'tidy'],
    emoji: [],
    about: 'Gnome Theft Auto: a boxwood clipped to a cube exactly 1 m a side, stood in a small dark planter (about 1.5 tall in all). Used outside Thorne Tower.',
    examine: [
      'A bush clipped into a perfect cube, one pace on every side, with a corner so sharp it looks angry.',
      'Thorne Lawn & Order permits one shape of hedge. This is it.',
      'Tip: do not lean on it. The corners are inspected, and the dent would be noticed by lunch.',
      'Joke: it has never grown a leaf out of place, because a gardener stands next to it with a ruler.',
      'There are no flowers in the planter. A small card says flowers are a deviation.',
    ],
    parts: [
      { s: 'box', d: [0.8, 0.4, 0.8], at: [0, 0.2, 0], c: 0x2a2a30, name: 'planter' },
      { s: 'box', d: [0.86, 0.06, 0.86], at: [0, 0.43, 0], c: 0xc9a227, name: 'planter-rim' },
      { s: 'box', d: [1, 1, 1], at: [0, 0.96, 0], c: 0x2f7d32, name: 'cube' },
    ],
  },
  {
    id: 'velvet-rope-post', name: 'Velvet Rope Posts', category: 'prop', uses: ['place'],
    tags: ['velvet', 'rope', 'post', 'posts', 'stanchion', 'club', 'queue', 'red', 'brass', 'bouncer'],
    emoji: [],
    about: 'Gnome Theft Auto: a pair of brass posts 1.8 apart with a sagging red velvet rope between them, 0.95 tall. Used at the Mulch Club\'s door.',
    examine: [
      'Two brass posts and a red rope hung between them. A gnome who would never step over a line is stopped by this one.',
      'The rope is velvet. Nobody has ever been allowed to touch it twice.',
      'Tip: the rope is not a barrier, it is a question. The answer is on the other side of a very large gnome.',
      'Joke: the rope is the only thing in the Mulch Club that is exactly as soft as it looks.',
      'The brass at the foot of each post is worn bright, where a lot of hopeful boots have waited.',
    ],
    parts: [
      { s: 'cyl', d: [0.22, 0.26, 0.06], at: [-0.9, 0.03, 0], c: 0xc9a227, seg: 8, name: 'base-left' },
      { s: 'cyl', d: [0.04, 0.04, 0.85], at: [-0.9, 0.455, 0], c: 0xe8c14a, seg: 6, name: 'post-left' },
      { s: 'ball', d: [0.07], at: [-0.9, 0.9, 0], c: 0xe8c14a, seg: 6, name: 'knob-left' },
      { s: 'cyl', d: [0.22, 0.26, 0.06], at: [0.9, 0.03, 0], c: 0xc9a227, seg: 8, name: 'base-right' },
      { s: 'cyl', d: [0.04, 0.04, 0.85], at: [0.9, 0.455, 0], c: 0xe8c14a, seg: 6, name: 'post-right' },
      { s: 'ball', d: [0.07], at: [0.9, 0.9, 0], c: 0xe8c14a, seg: 6, name: 'knob-right' },
      { s: 'box', d: [0.62, 0.05, 0.05], at: [-0.6, 0.76, 0], rot: [0, 0, -9], c: 0x9c1c1c, name: 'rope-left' },
      { s: 'box', d: [0.62, 0.05, 0.05], at: [0.6, 0.76, 0], rot: [0, 0, 9], c: 0x9c1c1c, name: 'rope-right' },
      { s: 'box', d: [0.5, 0.05, 0.05], at: [0, 0.68, 0], c: 0x9c1c1c, name: 'rope-middle' },
    ],
  },
  {
    id: 'measuring-stick', name: 'Measuring Stick', category: 'prop', uses: ['place', 'read'],
    tags: ['measuring', 'stick', 'ruler', 'yardstick', 'rule', 'metre', 'hoa', 'thorne', 'inspector', 'wood'],
    emoji: [],
    about: 'Gnome Theft Auto: a pale wooden measuring stick 1.15 tall on a small foot, with dark ticks and a red line at exactly 1 m above the foot. Stands beside the topiary at Thorne Tower.',
    examine: [
      'A long pale stick marked in tenths, with a red line near the top. Everything it measures is either under it or a violation.',
      'The Thorne Lawn & Order inspectors carry one each. They also carry a smaller one, for grass.',
      'Tip: a hedge is allowed exactly one stick of height. A hedge is permitted nothing else.',
      'Joke: it has measured every bush in Turfton, and the bushes are all the same height. The stick is very proud.',
      'The red line was repainted lower once. The inspector who did it is now the stick.',
    ],
    parts: [
      { s: 'box', d: [0.3, 0.05, 0.3], at: [0, 0.025, 0], c: 0x6b4f32, name: 'foot' },
      { s: 'box', d: [0.07, 1.1, 0.02], at: [0, 0.6, 0], c: 0xe8d8a8, name: 'stick' },
      { s: 'box', d: [0.09, 0.02, 0.025], at: [0, 0.25, 0.015], c: 0x2b2116 },
      { s: 'box', d: [0.09, 0.02, 0.025], at: [0, 0.45, 0.015], c: 0x2b2116 },
      { s: 'box', d: [0.09, 0.02, 0.025], at: [0, 0.65, 0.015], c: 0x2b2116 },
      { s: 'box', d: [0.09, 0.02, 0.025], at: [0, 0.85, 0.015], c: 0x2b2116 },
      { s: 'box', d: [0.11, 0.025, 0.03], at: [0, 1.05, 0.016], c: 0xc62828, name: 'one-metre-line' },
    ],
  },
];
