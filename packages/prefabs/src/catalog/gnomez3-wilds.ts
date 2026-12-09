// GnomeZ 3 wild-area trees (world revamp, issue 1E): a birch for the pale groves and a moss-grey dead tree for the greywoods.
// Trees are modelled at a tenth of their in-game height: games/gnomez-3 scales every tree copy to a fixed height (TREE_NOMINAL_M),
// so only the proportions matter here.
import type { PrefabDef } from '../types';

export const GNOMEZ3_WILDS: readonly PrefabDef[] = [
  {
    id: 'birch-tree', name: 'Birch Tree', category: 'prop', uses: ['place'],
    tags: ['tree', 'birch', 'white', 'grove', 'wild'], emoji: [], tint: 0xa8d37a,
    about: 'A slim white-trunked birch with dark bands and a pale green crown at a tenth of its size. The crown takes the tint.',
    examine: [
      'A slim white trunk with dark bands, like a candle that has been wrapped in string.',
      'The Charters say a birch grove is where the Tall Ones went to think, and never came back to finish.',
      'Peel the paper bark only in spring, and only from the side the Shed cannot see.',
      'Its leaves rattle in any breeze, which makes it the worst tree to sneak past.',
      'Gnome law: the first birch in a grove belongs to whoever shouted its name loudest.',
    ],
    parts: [
      { s: 'cyl', d: [0.022, 0.024, 1.0], at: [0, 0.5, 0], c: 'chalk', seg: 6 },
      { s: 'cyl', d: [0.026, 0.026, 0.04], at: [0, 0.2, 0], c: 'bark', seg: 6 },
      { s: 'cyl', d: [0.026, 0.026, 0.04], at: [0, 0.45, 0], c: 'bark', seg: 6 },
      { s: 'cyl', d: [0.026, 0.026, 0.04], at: [0, 0.7, 0], c: 'bark', seg: 6 },
      { s: 'cyl', d: [0.026, 0.026, 0.04], at: [0, 0.92, 0], c: 'bark', seg: 6 },
      { s: 'ball', d: [0.3], scale: [0.85, 1.1, 0.85], at: [0, 1.15, 0], c: 'tint' },
      { s: 'ball', d: [0.2], at: [0.12, 0.95, 0.06], c: 'tint' },
    ],
  },
  {
    id: 'grey-dead-tree', name: 'Greyed Tree', category: 'prop', uses: ['place'],
    tags: ['tree', 'dead', 'grey', 'moss', 'greywood', 'wild'], emoji: [], tint: 0x8d9189,
    about: 'A bare dead tree with three or four crooked arms, its trunk and branches moss-grey. Greywood trees; no leaves, no crown.',
    examine: [
      'A bare grey trunk with crooked arms, like a coat stand that has given up.',
      'The moss got here first, then the grey, then the tree stopped bothering to argue.',
      'Gnomes do not sit under a greyed tree. Birds do not nest in one. Birds have standards.',
      'Knock on the trunk and it answers hollow, which the Hedgewood gnomes take as an apology.',
      'Gnome law: a greyed tree is never chopped, because the moss only moves on to the next one.',
    ],
    parts: [
      { s: 'cyl', d: [0.02, 0.036, 1.1], at: [0, 0.55, 0], c: 'tint', seg: 6 },
      { s: 'cyl', d: [0.012, 0.012, 0.4], at: [0.16, 0.85, 0], rot: [0, 0, -50], c: 'tint', seg: 5 },
      { s: 'cyl', d: [0.012, 0.012, 0.34], at: [-0.14, 0.72, 0.04], rot: [0, 0, 55], c: 'tint', seg: 5 },
      { s: 'cyl', d: [0.01, 0.01, 0.26], at: [0.05, 1.02, -0.05], rot: [0, 0, -25], c: 'tint', seg: 5 },
      { s: 'ball', d: [0.07], scale: [1, 0.5, 1], at: [0, 0.07, 0.03], c: 'moss' },
    ],
  },
];
