// Gnome Theft Auto: Pardonlin, allotment sheds, the Jardin's folly and the Wicket's customs gear (FX10, docs/roadmaps/gta-batch-3/review/fix/FX10/).
import type { Part, PrefabDef } from '../types';

// ---- The romantic ruin: an arch of wedge stones with one missing, three broken columns, a fallen drum, ivy -----------
const ARCH_R = 0.9;
const ARCH_Y = 2.0;
/** The arch: nine stones round a half circle, the one at 150 degrees gone (it is on the grass, looking sorry). */
const archStones = (): Part[] => {
  const out: Part[] = [];
  for (let i = 0; i < 9; i++) {
    const a = 10 + i * 20;
    if (a === 150) continue;
    const rad = (a * Math.PI) / 180;
    out.push({
      s: 'box', d: [a === 90 ? 0.44 : 0.36, 0.34, a === 90 ? 0.56 : 0.5],
      at: [Math.cos(rad) * ARCH_R, ARCH_Y + Math.sin(rad) * ARCH_R, 0], rot: [0, 0, a],
      c: a === 90 ? 'chalk' : i % 2 ? 'stone' : 'stone-dark',
    });
  }
  return out;
};

// Ivy: clumps of dark leaf scrambling up the piers and over the arch.
const IVY: readonly (readonly [number, number, number, number])[] = [
  [-0.98, 0.5, 0.25, 0.2], [-1.0, 1.4, 0.26, 0.19], [-0.78, 2.45, 0.25, 0.15],
  [-0.4, 2.85, 0.27, 0.12], [0.86, 2.2, 0.25, 0.13], [0.95, 0.5, 0.28, 0.17],
  [-1.95, 0.25, 0.4, 0.22], [-2.18, 1.4, 0.35, 0.15], [1.85, 0.3, 0.3, 0.2],
];
const ivy = (): Part[] => IVY.map(([x, y, z, r], i): Part => ({
  s: 'ball', d: [r], at: [x, y, z], scale: [1, 0.85, 0.8], c: i % 3 === 0 ? 'moss' : 'leaf-dark', seg: 6,
}));

// ---- The shed: a lean-to of boards, the back wall higher than the front ----------------------------------------------
const SHED_X = -0.2;

export const GTA_PARDONLIN_SHEDS: readonly PrefabDef[] = [
  {
    id: 'pl-allotment-shed', name: 'Allotment Shed', category: 'prop', uses: ['place'],
    tags: ['shed', 'allotment', 'lean-to', 'garden', 'timber', 'padlock', 'butt', 'pardonlin', 'gta', 'continental'], emoji: [],
    tint: 0x7d9a76, trim: 0x34383c,
    footprint: { r: 1.15, h: 2.3 },
    about: 'Gnome Theft Auto: a little timber lean-to shed, 1.7 x 1.4 m, 2.3 m at the back. Painted boards (tint), roofing felt (trim), a ledged door with a padlock, a window, a downpipe into a water butt and a spade on the wall. Door on +z.',
    examine: [
      'A lean-to of painted boards with a felt roof, a ledged door shut with a brass padlock, one small window and a rain butt at the corner.',
      'Saying: a shed is where a gnome keeps the things he is saving for a better shed.',
      'Tip: knock before you open it. Whatever is inside has been in there since the war, and has views.',
      'Joke: each allotment shed has a padlock, a key and a second key to the first key, which lives in the same shed.',
      'A spade is propped by the door in exactly the way a spade is propped by the door when its gnome has gone for a sit-down.',
    ],
    parts: [
      { s: 'box', d: [1.76, 0.1, 1.46], at: [SHED_X, 0.05, 0], c: 'wood-dark' },                                    // floor frame
      { s: 'box', d: [1.7, 2.2, 0.06], at: [SHED_X, 1.2, -0.67], c: 'tint' },                                      // back wall
      { s: 'box', d: [1.7, 1.8, 0.06], at: [SHED_X, 1.0, 0.67], c: 'tint' },                                       // front wall
      { s: 'box', d: [0.06, 1.8, 1.34], at: [SHED_X - 0.82, 1.0, 0], c: 'tint' },                                  // side walls
      { s: 'box', d: [0.06, 1.8, 1.34], at: [SHED_X + 0.82, 1.0, 0], c: 'tint' },
      { s: 'wedge', d: [0.06, 0.4, 1.34], at: [SHED_X - 0.82, 2.1, 0], rot: [0, 180, 0], c: 'tint' },              // the slope
      { s: 'wedge', d: [0.06, 0.4, 1.34], at: [SHED_X + 0.82, 2.1, 0], rot: [0, 180, 0], c: 'tint' },
      { s: 'box', d: [1.98, 0.06, 1.72], at: [SHED_X, 2.13, 0], rot: [16.6, 0, 0], c: 'trim' },                    // roof felt
      { s: 'box', d: [2.0, 0.09, 0.05], at: [SHED_X, 1.9, 0.84], rot: [16.6, 0, 0], c: 'wood-dark' },              // front fascia
      { s: 'box', d: [0.05, 1.8, 0.03], at: [SHED_X - 0.83, 1.0, 0.7], c: 'wood-dark' },                           // front corner and door posts
      { s: 'box', d: [0.05, 1.8, 0.03], at: [SHED_X + 0.83, 1.0, 0.7], c: 'wood-dark' },
      { s: 'box', d: [0.05, 1.8, 0.03], at: [SHED_X - 0.37, 1.0, 0.7], c: 'wood-dark' },
      { s: 'box', d: [0.05, 1.8, 0.03], at: [SHED_X + 0.37, 1.0, 0.7], c: 'wood-dark' },
      { s: 'box', d: [0.62, 1.58, 0.045], at: [SHED_X, 0.89, 0.715], c: 'wood' },                                  // door
      { s: 'box', d: [0.62, 0.09, 0.03], at: [SHED_X, 0.35, 0.745], c: 'wood-dark' },                              // ledges
      { s: 'box', d: [0.62, 0.09, 0.03], at: [SHED_X, 1.5, 0.745], c: 'wood-dark' },
      { s: 'box', d: [0.07, 1.15, 0.03], at: [SHED_X, 0.92, 0.745], rot: [0, 0, 28], c: 'wood-dark' },             // brace
      { s: 'box', d: [0.2, 0.05, 0.02], at: [SHED_X + 0.2, 1.1, 0.755], c: 'iron-dark' },                          // hasp
      { s: 'box', d: [0.06, 0.07, 0.03], at: [SHED_X + 0.2, 1.04, 0.775], c: 'brass' },                            // padlock
      { s: 'ball', d: [0.025], at: [SHED_X + 0.24, 0.9, 0.745], c: 'iron-dark', seg: 6 },                          // handle
      { s: 'box', d: [0.02, 0.4, 0.5], at: [SHED_X - 0.855, 1.3, 0], c: 'glass', alpha: 0.6 },                     // window
      { s: 'box', d: [0.04, 0.04, 0.58], at: [SHED_X - 0.865, 1.5, 0], c: 'wood-dark' },                           // window frame
      { s: 'box', d: [0.04, 0.04, 0.58], at: [SHED_X - 0.865, 1.1, 0], c: 'wood-dark' },
      { s: 'box', d: [0.04, 0.44, 0.04], at: [SHED_X - 0.865, 1.3, 0], c: 'wood-dark' },
      { s: 'cyl', d: [0.014, 0.014, 1.35], at: [SHED_X - 0.74, 0.8, 0.77], rot: [0, 0, 5], c: 'wood-light', seg: 5 }, // the spade
      { s: 'box', d: [0.15, 0.2, 0.02], at: [SHED_X - 0.77, 0.12, 0.77], c: 'steel' },
      { s: 'cyl', d: [0.022, 0.022, 1.3], at: [0.7, 1.22, 0.66], c: 'iron-dark', seg: 6 },                          // downpipe
      { s: 'cyl', d: [0.24, 0.21, 0.62], at: [0.98, 0.31, 0.5], c: 'wood-dark', seg: 10 },                         // water butt
      { s: 'cyl', d: [0.245, 0.245, 0.03], at: [0.98, 0.17, 0.5], c: 'iron', seg: 10 },                            // hoops
      { s: 'cyl', d: [0.25, 0.25, 0.03], at: [0.98, 0.46, 0.5], c: 'iron', seg: 10 },
      { s: 'cyl', d: [0.21, 0.21, 0.02], at: [0.98, 0.6, 0.5], c: 'water', seg: 10 },                              // the water
    ],
  },
  {
    id: 'pl-folly', name: 'Romantic Ruin', category: 'prop', uses: ['place'],
    tags: ['folly', 'ruin', 'arch', 'column', 'ivy', 'stone', 'garden', 'jardin', 'romantic', 'pardonlin', 'gta', 'continental'], emoji: [],
    footprint: { r: 2.3, h: 3.0 },
    about: 'Gnome Theft Auto: the Jardin\'s folly, built to look old. A round arch of nine stones with one missing, three columns broken at three heights, a fallen drum and a lot of ivy, 4.6 x 2.4 m. Front on +z.',
    examine: [
      'A stone arch with a gap in its curve where a stone should be, three columns snapped at three heights, and ivy that has taken the whole thing very seriously.',
      'Saying: a folly is a ruin that was in a hurry to get there.',
      'Tip: the fallen stone beside the arch is a seat. The committee says it is not, but nobody has been fined yet.',
      'Joke: the plaque says Built last Tuesday. Ruined Wednesday. The ivy was brought in on Thursday to look as though it had always been there.',
      'The gap in the arch is exactly one stone wide. The stone is on the grass, with the expression of a stone that knows.',
    ],
    parts: [
      { s: 'box', d: [4.6, 0.06, 2.3], at: [0, 0.03, 0.3], c: 'stone-dark' },                                       // broken paving
      { s: 'box', d: [1.9, 0.08, 1.1], at: [-0.2, 0.04, 0.35], rot: [0, 8, 0], c: 'stone' },
      { s: 'box', d: [0.5, 2.0, 0.5], at: [-ARCH_R, 1.0, 0], c: 'stone' },                                         // arch piers
      { s: 'box', d: [0.5, 1.8, 0.5], at: [ARCH_R, 0.9, 0], c: 'stone-dark' },
      { s: 'box', d: [0.62, 0.22, 0.62], at: [-ARCH_R, 0.11, 0], c: 'stone-dark' },                                 // pier feet
      { s: 'box', d: [0.62, 0.22, 0.62], at: [ARCH_R, 0.11, 0], c: 'stone' },
      { s: 'box', d: [0.5, 0.2, 0.5], at: [ARCH_R, 1.9, 0], rot: [0, 0, 10], c: 'stone' },                          // right pier, chipped off at the top
      ...archStones(),
      { s: 'cyl', d: [0.24, 0.29, 0.14], at: [-2.1, 0.07, -0.3], c: 'stone-dark', seg: 9 },                         // the tall column
      { s: 'cyl', d: [0.22, 0.25, 2.6], at: [-2.1, 1.44, -0.3], c: 'stone', seg: 9 },
      { s: 'box', d: [0.62, 0.14, 0.62], at: [-2.1, 2.8, -0.3], c: 'stone-dark' },                                  // capital
      { s: 'box', d: [0.5, 0.1, 0.5], at: [-2.1, 2.92, -0.3], rot: [3, 20, 4], c: 'stone' },                        // slab, slipping
      { s: 'cyl', d: [0.24, 0.29, 0.14], at: [2.1, 0.07, -0.2], c: 'stone-dark', seg: 9 },                          // the middle one, snapped
      { s: 'cyl', d: [0.21, 0.25, 1.5], at: [2.1, 0.89, -0.2], c: 'stone', seg: 9 },
      { s: 'wedge', d: [0.4, 0.3, 0.4], at: [2.1, 1.78, -0.2], rot: [0, 30, 0], c: 'stone-dark' },                  // jagged top
      { s: 'cyl', d: [0.24, 0.28, 0.12], at: [1.4, 0.06, 1.05], c: 'stone-dark', seg: 9 },                          // the stump
      { s: 'cyl', d: [0.2, 0.24, 0.5], at: [1.4, 0.37, 1.05], c: 'stone', seg: 9 },
      { s: 'wedge', d: [0.36, 0.2, 0.36], at: [1.4, 0.72, 1.05], rot: [0, -50, 0], c: 'stone' },
      { s: 'cyl', d: [0.24, 0.24, 0.9], at: [-1.15, 0.25, 1.0], rot: [0, 0, 90], c: 'stone', seg: 9 },               // the fallen drums
      { s: 'cyl', d: [0.22, 0.22, 0.6], at: [-0.1, 0.23, 1.5], rot: [90, 0, 0], c: 'stone-dark', seg: 9 },
      { s: 'box', d: [0.36, 0.34, 0.5], at: [-1.7, 0.17, 0.95], rot: [0, 25, 0], c: 'stone' },                      // the missing arch stone
      { s: 'ball', d: [0.28], at: [1.0, 0.1, 1.7], scale: [1.4, 0.45, 1], c: 'moss', seg: 6 },                      // moss on the paving
      ...ivy(),
    ],
  },
  {
    id: 'pl-customs-stamp', name: 'Customs Counter Ledge', category: 'prop', uses: ['place'],
    tags: ['stamp', 'ink', 'pad', 'ledge', 'counter', 'customs', 'wicket', 'rubber', 'paper', 'pardonlin', 'gta', 'continental'], emoji: [],
    footprint: { r: 0.5, h: 0.3 },
    about: 'Gnome Theft Auto: the customs officer\'s counter ledge: a plank on two brackets (top at y 0.155) with a wooden rubber stamp, a red ink pad and a stamped paper. 0.95 x 0.3 m. Front on +z.',
    examine: [
      'A plank ledge on two iron brackets holding a wooden-handled stamp, a red ink pad and a paper that has been stamped so often it is mostly stamp.',
      'Saying: a stamp is a very small hammer, and every hat in Pardonlin is a nail.',
      'Tip: ink the stamp, press twice, then stamp the stamp. The officer will not say why, and you will not ask.',
      'Joke: the paper has Purpose of visit written on it. The answer written beside it is Lunch, in four different hands.',
      'The ink pad is red because blue was out. It has been out since the Wicket opened.',
    ],
    parts: [
      { s: 'box', d: [0.95, 0.035, 0.32], at: [0, 0.1375, 0], c: 'wood' },                                          // the plank
      { s: 'box', d: [0.03, 0.12, 0.22], at: [-0.35, 0.06, -0.04], c: 'iron-dark' },                                // brackets
      { s: 'box', d: [0.03, 0.12, 0.22], at: [0.35, 0.06, -0.04], c: 'iron-dark' },
      { s: 'box', d: [0.22, 0.004, 0.16], at: [-0.12, 0.157, 0.02], rot: [0, 8, 0], c: 'paper' },                   // the paper
      { s: 'box', d: [0.05, 0.002, 0.04], at: [-0.17, 0.16, 0.0], rot: [0, 20, 0], c: 'wax' },                      // stamp marks
      { s: 'box', d: [0.05, 0.002, 0.04], at: [-0.08, 0.16, 0.05], rot: [0, -10, 0], c: 'wax' },
      { s: 'box', d: [0.16, 0.03, 0.11], at: [0.22, 0.17, 0.02], c: 'iron-dark' },                                  // ink pad tin
      { s: 'box', d: [0.13, 0.012, 0.085], at: [0.22, 0.188, 0.02], c: 'wax' },                                     // the ink
      { s: 'box', d: [0.07, 0.03, 0.05], at: [0.33, 0.185, 0.1], rot: [0, 25, 0], c: 'black' },                     // the stamp: rubber, block, handle, knob
      { s: 'box', d: [0.075, 0.025, 0.055], at: [0.33, 0.21, 0.1], rot: [0, 25, 0], c: 'wood-dark' },
      { s: 'cyl', d: [0.014, 0.018, 0.06], at: [0.33, 0.255, 0.1], c: 'wood', seg: 6 },
      { s: 'ball', d: [0.026], at: [0.33, 0.295, 0.1], c: 'wood-dark', seg: 7 },
    ],
  },
  {
    id: 'pl-welcome-board', name: 'Welcome Board', category: 'prop', uses: ['place'],
    tags: ['welcome', 'board', 'sign', 'gate', 'wicket', 'frame', 'pardonlin', 'gta', 'continental'], emoji: [],
    footprint: { r: 1.6, h: 3.1 },
    about: 'Gnome Theft Auto: the frame for the Wicket\'s welcome sign: two timber posts, a back board with a chalk border and a little roof. 2.9 x 2.2 m, text plates at y 2.25 (banner) and 1.4 (plaque) on +z, 0.04 m proud.',
    examine: [
      'Two stout timber posts hold a dark green board with a chalk border, and a small roof over the top to keep the welcome dry.',
      'Saying: the welcome is the only thing in Pardonlin that you are allowed to walk straight past.',
      'Tip: read the small line. The town means it.',
      'Joke: the board has been repainted every spring, and every spring the word Pardon has been put back first.',
      'The roof is the width of a polite apology and about as much use in a downpour.',
    ],
    parts: [
      { s: 'cyl', d: [0.1, 0.12, 3.0], at: [-1.35, 1.5, -0.04], c: 'wood-dark', seg: 8 },                            // posts
      { s: 'cyl', d: [0.1, 0.12, 3.0], at: [1.35, 1.5, -0.04], c: 'wood-dark', seg: 8 },
      { s: 'box', d: [2.7, 1.9, 0.06], at: [0, 1.85, 0.0], c: 'leaf-dark' },                                        // back board
      { s: 'box', d: [2.78, 0.07, 0.1], at: [0, 2.82, 0.0], c: 'chalk' },                                           // border
      { s: 'box', d: [2.78, 0.07, 0.1], at: [0, 0.88, 0.0], c: 'chalk' },
      { s: 'box', d: [0.07, 2.01, 0.1], at: [-1.375, 1.85, 0.0], c: 'chalk' },
      { s: 'box', d: [0.07, 2.01, 0.1], at: [1.375, 1.85, 0.0], c: 'chalk' },
      { s: 'box', d: [3.1, 0.07, 0.5], at: [0, 3.0, 0.1], rot: [-8, 0, 0], c: 'slate' },                           // roof
      { s: 'box', d: [0.08, 0.12, 0.08], at: [-1.35, 3.07, -0.04], c: 'wood-dark' },                                // post caps
      { s: 'box', d: [0.08, 0.12, 0.08], at: [1.35, 3.07, -0.04], c: 'wood-dark' },
      { s: 'box', d: [0.16, 0.12, 0.16], at: [-1.35, 0.06, -0.04], c: 'stone', },                                   // post feet
      { s: 'box', d: [0.16, 0.12, 0.16], at: [1.35, 0.06, -0.04], c: 'stone' },
      { s: 'box', d: [1.3, 0.05, 0.05], at: [0, 1.0, 0.04], c: 'wood' },                                            // a shelf for the small print
    ],
  },
];
