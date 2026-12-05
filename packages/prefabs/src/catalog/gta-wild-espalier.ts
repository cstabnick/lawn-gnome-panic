// Gnome Theft Auto: Espalier End (batch 3 review FX15): pears, the pear stand and its honesty box.
import type { PrefabDef } from '../types';

const PEAR = 0xc3cf4a;

export const GTA_WILD_ESPALIER: PrefabDef[] = [
  {
    id: 'pear-tree', name: 'Garden Pear Tree', category: 'prop', uses: ['place'],
    tags: ['pear', 'fruit', 'tree', 'garden', 'orchard', 'espalier', 'gta'], emoji: [],
    tint: 'leaf',
    footprint: { r: 1.4, h: 3.6 },
    about: 'Gnome Theft Auto: the Garden Pear Tree. A free-standing pear in an Espalier End garden: a short crooked trunk, a lumpy leafy crown (takes the tint) and a few yellow-green pears. About 3.6 m tall.',
    examine: [
      'A free-standing pear tree, allowed to be a tree for once, with a lumpy crown and pears hanging in places the owner has not yet noticed.',
      'Saying: every garden in Espalier End has a pear tree, and every pear tree has a neighbour who believes it is theirs.',
      'Tip: a pear is ready the day after you gave up waiting for it, and ruined the day after that.',
      'Joke: the tree was trained flat for years, and has taken up standing out of spite ever since.',
      'A small label tied to a branch reads "Do not photograph the pears. They are shy, and Judge Quince is looking."',
    ],
    parts: [
      { s: 'cyl', d: [0.12, 0.2, 1.7], at: [0, 0.85, 0], c: 'bark', seg: 6 },                       // trunk
      { s: 'cyl', d: [0.06, 0.1, 0.9], at: [0.35, 1.9, 0.1], rot: [0, 0, -35], c: 'bark', seg: 5 },  // crooked limb
      { s: 'ball', d: [1.05], at: [0, 2.7, 0], scale: [1, 0.85, 1], c: 'tint', seg: 8 },             // crown
      { s: 'ball', d: [0.65], at: [0.8, 2.3, 0.3], c: 'leaf-dark', seg: 7 },
      { s: 'ball', d: [0.55], at: [-0.7, 2.4, -0.4], c: 'tint', seg: 7 },
      { s: 'ball', d: [0.1], at: [0.5, 1.8, 0.9], scale: [0.9, 1.25, 0.9], c: PEAR, seg: 6 },       // pears
      { s: 'ball', d: [0.1], at: [-0.5, 1.9, 0.8], scale: [0.9, 1.25, 0.9], c: PEAR, seg: 6 },
      { s: 'ball', d: [0.1], at: [1.2, 2.0, -0.1], scale: [0.9, 1.25, 0.9], c: PEAR, seg: 6 },
      { s: 'ball', d: [0.1], at: [-1.1, 2.1, 0.1], scale: [0.9, 1.25, 0.9], c: PEAR, seg: 6 },
      { s: 'ball', d: [0.1], at: [0.1, 2.0, -0.9], scale: [0.9, 1.25, 0.9], c: PEAR, seg: 6 },
    ],
  },
  {
    id: 'fallen-pear', name: 'Fallen Pear', category: 'prop', uses: ['place'],
    tags: ['pear', 'fruit', 'fallen', 'windfall', 'garden', 'gta'], emoji: [],
    footprint: { r: 0.1, h: 0.2 },
    about: 'Gnome Theft Auto: a Fallen Pear. A yellow-green pear on its side, about 0.2 m long, with a bruise and a short stalk.',
    examine: [
      'A pear that has left the tree without permission and is now rolling, slowly and with great dignity, toward the road.',
      'Saying: a fallen pear is a free pear, until somebody from the hamlet is looking.',
      'Tip: pears roll downhill, and the hill at Espalier End has opinions about where.',
      'Joke: this one is on its way to the lost-property office, which is also the road.',
    ],
    parts: [
      { s: 'ball', d: [0.08], at: [0, 0.08, 0.05], scale: [1, 1, 1], c: PEAR, seg: 6 },          // belly
      { s: 'ball', d: [0.05], at: [0, 0.07, -0.06], c: PEAR, seg: 6 },                               // shoulder
      { s: 'cyl', d: [0.008, 0.008, 0.05], at: [0, 0.12, -0.12], rot: [60, 0, 0], c: 'bark', seg: 4 }, // stalk
      { s: 'ball', d: [0.025], at: [0.04, 0.05, 0.1], c: 0x8a7a2a, seg: 5 },                         // bruise
    ],
  },
  {
    id: 'pear-honesty-box', name: 'Pear Honesty Box', category: 'prop', uses: ['place'],
    tags: ['pear', 'honesty', 'box', 'coins', 'shop', 'stall', 'gta'], emoji: [],
    footprint: { r: 0.3, h: 1.2 },
    about: 'Gnome Theft Auto: the Pear Honesty Box. A coin box shaped like a big pear on a post, with a slot in the belly and a leaf on the stalk. 1.2 m tall.',
    examine: [
      'A box shaped like a very large pear, on a post, with a coin slot where the pear would keep its opinions.',
      'Saying: an honest gnome pays the pear; a thrifty gnome pays the pear and checks the pear.',
      'Tip: the slot only takes coins. Several have tried a pear, and the box is very firm about it.',
      'Joke: it has never been robbed, mostly because the pear looks so smug about it.',
    ],
    parts: [
      { s: 'cyl', d: [0.05, 0.06, 0.7], at: [0, 0.35, 0], c: 'wood-dark', seg: 6 },                  // post
      { s: 'ball', d: [0.25], at: [0, 0.8, 0], scale: [1, 0.95, 1], c: PEAR, seg: 8 },                 // belly
      { s: 'ball', d: [0.16], at: [0, 1.1, 0], c: PEAR, seg: 8 },                                     // shoulder
      { s: 'cyl', d: [0.02, 0.02, 0.12], at: [0, 1.3, 0], c: 'bark', seg: 4 },                        // stalk
      { s: 'box', d: [0.16, 0.04, 0.03], at: [0.1, 1.33, 0], rot: [0, 0, 20], c: 'leaf' },            // leaf
      { s: 'box', d: [0.14, 0.02, 0.03], at: [0, 0.88, 0.24], c: 'iron' },                            // coin slot
    ],
  },
  {
    id: 'pear-stand', name: 'Pear Stand', category: 'prop', uses: ['place'],
    tags: ['pear', 'stand', 'stall', 'market', 'table', 'crate', 'fruit', 'gta'], emoji: [],
    footprint: { r: 1.3, h: 2.0 },
    about: 'Gnome Theft Auto: the Pear Stand. A little wooden table under a straw-yellow awning with crates of pears and a front panel for a sign. Front on +z, 2.2 m wide, 2.0 m tall.',
    examine: [
      'A little table under a yellow awning, with crates of yellow-green pears stacked in rows that have been checked twice for symmetry and then un-checked.',
      'Saying: the pear stand is open when the pears are ready, and the pears are ready when the stand is open.',
      'Tip: pay at the honesty box. The pears can tell, and so can Pip Pearsley.',
      'Joke: the stand has never had a keeper. It has had several witnesses.',
    ],
    parts: [
      { s: 'box', d: [2.2, 0.08, 0.9], at: [0, 0.9, 0], c: 'wood' },                                  // table top
      { s: 'box', d: [2.1, 0.5, 0.04], at: [0, 0.62, 0.43], c: 'wood-dark' },                         // front panel for the sign
      { s: 'box', d: [0.08, 0.86, 0.08], at: [1.0, 0.43, 0.38], c: 'wood-dark', mirror: true },       // front legs
      { s: 'box', d: [0.08, 1.9, 0.08], at: [1.0, 0.95, -0.4], c: 'wood-dark', mirror: true },        // awning posts, behind
      { s: 'box', d: [2.5, 0.06, 1.3], at: [0, 1.95, -0.05], rot: [-8, 0, 0], c: 0xd9c27a },         // awning
      { s: 'box', d: [0.7, 0.24, 0.5], at: [-0.65, 1.06, 0], c: 'wood-dark' },                        // crates
      { s: 'box', d: [0.7, 0.24, 0.5], at: [0.15, 1.06, 0.05], c: 'wood' },
      { s: 'box', d: [0.5, 0.24, 0.45], at: [0.8, 1.06, -0.05], c: 'wood-dark' },
      { s: 'ball', d: [0.08], at: [-0.8, 1.26, 0.05], scale: [1, 1.2, 1], c: PEAR, seg: 6 },           // pears
      { s: 'ball', d: [0.08], at: [-0.6, 1.26, -0.08], scale: [1, 1.2, 1], c: PEAR, seg: 6 },
      { s: 'ball', d: [0.08], at: [-0.5, 1.26, 0.1], scale: [1, 1.2, 1], c: PEAR, seg: 6 },
      { s: 'ball', d: [0.08], at: [0.0, 1.26, 0.1], scale: [1, 1.2, 1], c: PEAR, seg: 6 },
      { s: 'ball', d: [0.08], at: [0.2, 1.26, -0.05], scale: [1, 1.2, 1], c: PEAR, seg: 6 },
      { s: 'ball', d: [0.08], at: [0.35, 1.28, 0.12], scale: [1, 1.2, 1], c: PEAR, seg: 6 },
      { s: 'ball', d: [0.08], at: [0.75, 1.26, 0.0], scale: [1, 1.2, 1], c: PEAR, seg: 6 },
      { s: 'ball', d: [0.08], at: [0.9, 1.26, -0.12], scale: [1, 1.2, 1], c: PEAR, seg: 6 },
    ],
  },
];
