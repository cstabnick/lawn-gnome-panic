// GnomeZ 3 wild-area trees (world revamp, issue 1E): a birch for the pale groves and a moss-grey dead tree for the greywoods.
// Trees are modelled at a tenth of their in-game height: games/gnomez-3 scales every tree copy to a fixed height (TREE_NOMINAL_M),
// so only the proportions matter here.
import type { Part, PrefabDef } from '../types';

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
  {
    id: 'wheat-row', name: 'Wheat Row', category: 'prop', uses: ['place'],
    tags: ['crop', 'field', 'farm', 'wheat', 'grain', 'row', 'golden', 'gnomez3'], emoji: [],
    about: 'A 2 m strip of golden wheat at life size: a row of stalks with fat ears on a strip of dirt, about 0.6 m tall. Straw and honey colours, no tint.',
    examine: [
      'A strip of golden stalks two gnomes long, bowing politely to every breeze as if it had been asked to.',
      'The Fencelands gnomes farm the Tall Ones\' old beds, and the beds have never once asked for the rent back.',
      'Saying: a field of wheat is bread that has not yet made up its mind.',
      'Tip: the stalks hide a gnome to the shoulders, which is the only reason the wheat is allowed to stay.',
      'Joke: the grey moss will eat a wall, a car and a gnome\'s good intentions, but it will not touch the grain.',
    ],
    parts: cropRowParts('dirt', 'straw', 'honey', 0.52, 0),
  },
  {
    id: 'barley-row', name: 'Barley Row', category: 'prop', uses: ['place'],
    tags: ['crop', 'field', 'farm', 'barley', 'grain', 'row', 'pale', 'gnomez3'], emoji: [],
    about: 'A 2 m strip of pale barley at life size: short stalks with ears that droop over, about 0.5 m tall. Sand and chalk colours, no tint.',
    examine: [
      'Paler than the wheat, and bent over its own ears as if listening for the harvest bell.',
      'The Fencelands gnomes say barley is for beer, and beer is for arguing about the wheat.',
      'Saying: barley never stands up straight, and neither does a gnome after the harvest supper.',
      'Tip: the drooping ears rattle when you brush past, so go round the row on your tiptoes.',
      'The grey moss leaves the barley alone, which the barley does not know is a kindness.',
    ],
    parts: cropRowParts('dirt', 'sand', 'chalk', 0.42, 35),
  },
];

/** A 2 m row of stalks on a strip of soil: `stalk` and `ear` colours, `height` to the ear base, `droop` degrees (0 upright). */
function cropRowParts(soil: 'dirt', stalk: 'straw' | 'sand', ear: 'honey' | 'chalk', height: number, droop: number): Part[] {
  const parts: Part[] = [{ s: 'box', d: [2, 0.03, 0.5], at: [0, 0.015, 0], c: soil }];
  for (let i = 0; i < 13; i++) {
    const x = -0.9 + i * 0.15;
    const z = i % 2 === 0 ? -0.1 : 0.1;
    const lean = droop * (i % 2 === 0 ? -1 : 1);
    parts.push({ s: 'cyl', d: [0.008, 0.008, height], at: [x, height / 2 + 0.03, z], c: stalk, seg: 4 });
    parts.push({ s: 'cyl', d: [0.018, 0.01, 0.1], at: [x, height + 0.06, z], rot: [0, 0, lean], c: ear, seg: 5 });
  }
  return parts;
}
