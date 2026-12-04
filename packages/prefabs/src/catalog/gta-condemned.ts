// Gnome Theft Auto (FX07, D1): the condemned blocks before Founders' Green opens (notices, the squat's boards) and the Green's everyday notices.
import type { PrefabDef, Part } from '../types';

const BEIGE = 0xd9c9a0;
const GOLD = 0xc79a2a;
const CONDEMNED_RED = 0xa8281f;

/** A stake with a weathered Thorne Lawn & Order board (0.9 x 0.8 m, front on +z; the game prints the plate 0.03 m out). */
const noticeParts: Part[] = [
  { s: 'box', d: [0.08, 1.7, 0.08], at: [0, 0.85, -0.01], c: 'wood-dark' },                 // stake
  { s: 'box', d: [0.98, 0.88, 0.03], at: [0, 1.2, -0.005], c: GOLD },                        // gold edge (behind the board)
  { s: 'box', d: [0.9, 0.8, 0.04], at: [0, 1.2, 0.01], c: BEIGE },                           // weathered board
  { s: 'box', d: [0.9, 0.14, 0.05], at: [0, 1.5, 0.012], c: CONDEMNED_RED, name: 'band' },    // red CONDEMNED band
];

const nestParts: Part[] = [
  ...noticeParts,
  { s: 'ball', d: [0.15], at: [0, 1.65, 0], scale: [1, 0.45, 1], c: 0x6b4a2f, name: 'nest' },     // the nest
  { s: 'box', d: [0.34, 0.025, 0.025], at: [0, 1.66, 0.12], rot: [0, 20, 8], c: 0x8a6a45 },       // twigs
  { s: 'box', d: [0.3, 0.025, 0.025], at: [0.02, 1.68, -0.1], rot: [0, -30, -6], c: 0x7a5a3a },
  { s: 'ball', d: [0.07], at: [0, 1.74, 0], scale: [1, 0.85, 1.2], c: 0x8c6b4a, name: 'bird' },  // a small bird, sitting tight
  { s: 'ball', d: [0.045], at: [0, 1.8, 0.07], c: 0x8c6b4a },
  { s: 'cone', d: [0.018, 0.05], at: [0, 1.795, 0.12], rot: [90, 0, 0], c: 0xe08a1e },           // beak
];

/** A green council board on two posts, 1.6 x 1.1 m, with a cork pin-board face (front on +z). */
const councilParts: Part[] = [
  { s: 'box', d: [0.1, 1.7, 0.1], at: [-0.7, 0.85, 0], c: 'wood-dark' },
  { s: 'box', d: [0.1, 1.7, 0.1], at: [0.7, 0.85, 0], c: 'wood-dark' },
  { s: 'box', d: [1.6, 1.1, 0.06], at: [0, 1.15, 0.0], c: 'tint' },                            // green frame
  { s: 'box', d: [1.44, 0.94, 0.03], at: [0, 1.15, 0.04], c: 0xb88a55 },                       // cork pin-board face
  { s: 'box', d: [1.7, 0.08, 0.2], at: [0, 1.74, 0.0], c: 'tint' },                            // little cap
];

export const GTA_CONDEMNED: readonly PrefabDef[] = [
  {
    id: 'condemned-notice', name: 'Condemned Notice', category: 'prop', uses: ['place'],
    tags: ['gta', 'condemned', 'notice', 'sign', 'stake', 'thorne', 'founders', 'green'], emoji: [],
    tint: BEIGE, trim: GOLD,
    about: 'Gnome Theft Auto: a Thorne Lawn & Order condemned notice. A 1.7 m stake with a 0.9 x 0.8 m beige board, a gold edge and a red band across the top. Blank: the game prints a plate 0.03 m out on the +z face.',
    examine: [
      'The notice is so old the word CONDEMNED has gone the colour of the grass it condemns.',
      'A beige board with a gold edge, the HOA colours, nailed to a stake that has outlived three tribunals and one lawnmower.',
      'Tip: a condemned notice is only a request. The grass has been ignoring it for years, and so can you.',
      'Saying: if it is condemned, it was worth something once. Nobody at the Order has worked that out.',
      'Someone has drawn a small, happy gnome under the red band. It is the only part of the notice anyone has read.',
    ],
    parts: noticeParts,
  },
  {
    id: 'condemned-notice-nest', name: 'Condemned Notice (Nest)', category: 'prop', uses: ['place'],
    tags: ['gta', 'condemned', 'notice', 'sign', 'stake', 'nest', 'bird', 'founders', 'green'], emoji: [],
    tint: BEIGE, trim: GOLD,
    about: 'Gnome Theft Auto: the same condemned notice with a twig bird\'s nest on top and a small bird sitting tight. About 1.85 m tall. The nest stayed when the Green opened.',
    examine: [
      'A condemned notice with a bird\'s nest on top. The bird has read the notice and decided it applies to other birds.',
      'The twigs are woven round the top of the board as if the notice were the best branch in the park. It is.',
      'Tip: do not move the nest. The Order tried once. The bird filed a counter-notice, and it was better spelt.',
      'Joke: the bird has been condemned longer than the board, and has paid more rent.',
      'When the ribbon came down and the Green opened, the notice went and the nest stayed. The council calls it heritage.',
    ],
    parts: nestParts,
  },
  {
    id: 'council-notice-board', name: 'Council Notice Board', category: 'prop', uses: ['place'],
    tags: ['gta', 'council', 'notice', 'board', 'pin', 'sign', 'founders', 'green', 'juniper'], emoji: [],
    tint: 0x2f6f45, trim: 0xf2ead8,
    footprint: { r: 0.9, h: 1.8 },
    about: 'Gnome Theft Auto: a green council board on two posts, 1.6 x 1.1 m, with a cork pin-board face and a little cap. Blank: the game pins its text plates 0.03 m out on the +z face. Tint is the frame.',
    examine: [
      'A green council board on two posts, with a cork face that has had every pin it ever wanted and then some.',
      'Tip: read the board before you sit on the grass. It will tell you the hours, the rules, and which hats count.',
      'Saying: the council pins it, the clerk straightens it, and the wind has the last word.',
      'Joke: the pin holes outnumber the notices four to one. The board is very proud of its record.',
      'Juniper Vance\'s clerk checks it every morning with a ruler. Nobody has asked why. Nobody has dared.',
    ],
    parts: councilParts,
  },
];
