// Homeward Gnome achievement rewards (head, hand and back slots). See docs/design/homeward-gnome/content.md "Achievements".
import type { PrefabDef } from '../types';

export const HOMEWARD_REWARDS: PrefabDef[] = [
  {
    id: 'post-carrier-cap', name: 'Post Carrier Cap', category: 'armor', uses: ['wear-head'],
    tags: ['post', 'carrier', 'cap', 'hat', 'peak', 'wool', 'brass', 'horn', 'head', 'reward'], emoji: [],
    about: 'A soft cloth cap with a leather peak and a brass post-horn badge on the front. Plain colours, no tint. Reward for Signed For.',
    examine: [
      'A soft cloth cap with a leather peak and a small brass badge on the front, shaped like a post horn.',
      'Saying: the post comes through rain, wind and dogs, and the cap comes through the post.',
      'Tip: keep the peak to the front. A cap worn backwards means you have been delivering to the wrong gnome.',
      'Joke: the badge is the only thing the Long Post has ever given away for free.',
      'The lining has a name stitched inside it, a gnome nobody remembers. The Long Post kept the cap, and kept the name.',
    ],
    parts: [
      { s: 'cyl', d: [0.14, 0.14, 0.035], at: [0, 0.0175, 0], c: 'cloth', seg: 10 },
      { s: 'ball', d: [0.14], at: [0, 0.085, 0], scale: [1, 0.6, 1], c: 'cloth', seg: 10 },
      { s: 'box', d: [0.14, 0.012, 0.1], at: [0, 0.04, 0.15], c: 'leather-dark' },
      { s: 'box', d: [0.05, 0.05, 0.012], at: [0, 0.1, 0.14], c: 'brass' },
      { s: 'box', d: [0.02, 0.03, 0.012], at: [0, 0.13, 0.14], c: 'brass' },
    ],
  },
  {
    id: 'dusk-lantern-hood', name: 'Dusk Lantern Hood', category: 'armor', uses: ['wear-head'],
    tags: ['lantern', 'hood', 'cloak', 'dusk', 'lamp', 'glow', 'slate', 'head', 'reward'], emoji: [],
    about: 'A rare reward for Home Before Dark: a slate hood with a tiny glowing brass lantern hanging at the brim. Only the lantern glows.',
    examine: [
      'A deep slate hood with a stitched brim, and a tiny brass lantern hanging from the front, lit from inside.',
      'Saying: get the gnome home before the light goes. A lantern at the brim is how the Yard finds you in the dark.',
      'Tip: trim the wick short, so the lantern swings clear of the brim and does not scorch the hood.',
      'Joke: it is a rare hood. Only one gnome in a hundred gets home before dark, and they are all wearing it.',
      'The lantern glows honey-gold and never goes out. Nobody has found the oil, and nobody has looked very hard.',
    ],
    parts: [
      { s: 'box', d: [0.2, 0.2, 0.08], at: [0, 0.1, -0.1], c: 'slate' },
      { s: 'ball', d: [0.14], at: [0, 0.13, 0], scale: [1, 0.9, 1.05], c: 'slate', seg: 10 },
      { s: 'ring', d: [0.14, 0.012], at: [0, 0.04, 0], rot: [90, 0, 0], c: 'slate', seg: 12 },
      { s: 'box', d: [0.056, 0.012, 0.056], at: [0, 0.095, 0.16], c: 'brass' },
      { s: 'box', d: [0.04, 0.05, 0.04], at: [0, 0.06, 0.16], c: 'honey', glow: true },
      { s: 'box', d: [0.056, 0.012, 0.056], at: [0, 0.025, 0.16], c: 'brass' },
    ],
  },
  {
    id: 'clay-tile-trowel', name: 'Clay Tile Trowel', category: 'tool', uses: ['hold'],
    wear: { rot: [90, 0, 0] },
    tags: ['trowel', 'tile', 'clay', 'pointing', 'mortar', 'steel', 'hand', 'reward'], emoji: [],
    grip: [0, 0.07, 0],
    about: 'A small pointing trowel: a flat steel blade with a pointed tip on a short wooden handle. Plain colours, no tint. Reward for Steady Hands.',
    examine: [
      'A small pointing trowel with a flat steel blade, a pointed tip and a short wooden handle bound with string.',
      'Saying: a gnome with a trowel is never short of a job, only of a gap to fill.',
      'Tip: wipe the blade clean after each joint, or the mortar sets hard and the next tile comes out crooked.',
      'Joke: the trowel has never once been used on a tile. It has been used on a great deal of argument.',
      'The handle has a notch cut at the top for hanging, and a second notch that nobody has ever been able to explain.',
    ],
    parts: [
      { s: 'cyl', d: [0.012, 0.014, 0.14], at: [0, 0.07, 0], c: 'wood-light', seg: 6 },
      { s: 'cyl', d: [0.015, 0.015, 0.03], at: [0, 0.155, 0], c: 'iron', seg: 6 },
      { s: 'box', d: [0.05, 0.1, 0.006], at: [0, 0.2, 0], c: 'steel' },
      { s: 'box', d: [0.035, 0.035, 0.006], at: [0, 0.265, 0], rot: [0, 0, 45], c: 'steel' },
    ],
  },
  {
    id: 'waypost-pennant-pack', name: 'Waypost Pennant Pack', category: 'armor', uses: ['wear-back'],
    tags: ['pennant', 'flag', 'pack', 'pole', 'waypost', 'canvas', 'back', 'reward', 'red'], emoji: [],
    about: 'A small canvas pack with a pole sticking up from its strap and a red pennant on the pole. Reward for Well Trodden.',
    examine: [
      'A small brown canvas pack with a pole sticking up from its strap, and a red pennant on the pole with a brass tip.',
      'Saying: a pennant on a pole is seen from the Path before the gnome under it is.',
      'Tip: tie the pennant on with a double knot, or the first wind of the Long Wet takes it all the way to the Ford.',
      'Joke: the pennant is a hat-tip with opinions of its own, and it argues with the wind at every turn.',
      'The pole was cut from a stake that once marked the end of the Post Path. Its owner says it still does, from further back.',
    ],
    parts: [
      { s: 'box', d: [0.16, 0.12, 0.06], at: [0, 0.06, 0], c: 'burlap' },
      { s: 'box', d: [0.18, 0.02, 0.07], at: [0, 0.13, 0], c: 'leather-dark' },
      { s: 'cyl', d: [0.02, 0.02, 0.04], at: [0.06, 0.16, 0], c: 'leather-dark', seg: 6 },
      { s: 'cyl', d: [0.008, 0.008, 0.4], at: [0.06, 0.36, 0], c: 'wood', seg: 6 },
      { s: 'box', d: [0.12, 0.06, 0.006], at: [0.12, 0.5, 0], c: 'red' },
      { s: 'ball', d: [0.012], at: [0.06, 0.565, 0], c: 'brass', seg: 6 },
    ],
  },
];
