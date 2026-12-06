import type { PrefabDef } from '../types';

// Homeward Gnome gear: the carrier's hod (worn on the back) and the zip trolley (held while riding a zip).
// Design: docs/design/homeward-gnome/content.md "Gear on the gnome".
export const HOMEWARD_GEAR: PrefabDef[] = [
  {
    id: 'carrier-hod', name: 'Carrier Hod', category: 'armor', uses: ['wear-back'],
    tags: ['hod', 'pack', 'frame', 'carrier', 'back', 'wood', 'straps', 'load', 'post'],
    emoji: ['🎒'],
    tint: 0x5a6b3a,
    wear: { at: [0, 0.01, 0.02], rot: [6, 0, 0] },
    about: 'A wooden pack frame with three cargo shelves (low, mid, high), two hooks and shoulder straps. Mode bare (default) or covered (a brown-green oilcloth box over the shelves). Pivots slot-low, slot-mid, slot-high and hook-l, hook-r are where the game parents cargo.',
    examine: [
      'A wooden pack frame with three shelves, two shoulder straps and a footplate, all lashed with string so it creaks in the right places.',
      'Saying: the hod carries the Post, and the Post carries the gnome, and nobody is sure which is the heavier.',
      'Tip: load the heavy sacks low, on the footplate. A high load makes a gnome wobble, and a wobbling gnome drops everything.',
      'Joke: the hod has been up the Rockery and down the Spigot, and it has never once come back lighter.',
      'Gnomes say a hod that creaks is honest. A hod that goes quiet is either new or carrying something it should not.',
    ],
    pivots: {
      'slot-low': [0, 0.2, 0.08],
      'slot-mid': [0, 0.42, 0.08],
      'slot-high': [0, 0.64, 0.08],
      'hook-l': [0.135, 0.5, -0.02],
      'hook-r': [-0.135, 0.5, -0.02],
    },
    parts: [
      { s: 'box', d: [0.03, 0.75, 0.04], at: [0.11, 0.375, -0.02], c: 'wood', mirror: true },
      { s: 'box', d: [0.26, 0.03, 0.04], at: [0, 0.735, -0.02], c: 'wood' },
      { s: 'box', d: [0.26, 0.03, 0.22], at: [0, 0.015, 0.08], c: 'wood-dark' },
      { s: 'box', d: [0.22, 0.02, 0.2], at: [0, 0.2, 0.08], c: 'wood-light' },
      { s: 'box', d: [0.22, 0.02, 0.2], at: [0, 0.42, 0.08], c: 'wood-light' },
      { s: 'box', d: [0.22, 0.02, 0.2], at: [0, 0.64, 0.08], c: 'wood-light' },
      { s: 'box', d: [0.04, 0.5, 0.012], at: [0.08, 0.5, 0.03], c: 'leather', mirror: true },
      { s: 'box', d: [0.03, 0.03, 0.05], at: [0.135, 0.5, -0.02], c: 'iron', mirror: true },
      { s: 'cyl', d: [0.01, 0.01, 0.26], at: [0, 0.3, 0.08], rot: [0, 0, 90], c: 'straw', seg: 6 },
      { s: 'cyl', d: [0.01, 0.01, 0.26], at: [0, 0.56, 0.08], rot: [0, 0, 90], c: 'straw', seg: 6 },
    ],
    modes: {
      bare: [],
      covered: [
        { s: 'box', d: [0.25, 0.46, 0.2], at: [0, 0.42, 0.08], c: 'tint' },
        { s: 'box', d: [0.27, 0.02, 0.22], at: [0, 0.66, 0.08], c: 'tint' },
      ],
    },
    defaultMode: 'bare',
  },
  {
    id: 'zip-trolley', name: 'Zip Trolley', category: 'tool', uses: ['hold'],
    tags: ['zip', 'trolley', 'pulley', 'wheel', 'grip', 'wire', 'ride', 'iron'],
    emoji: [],
    about: 'A short wooden hand grip under a small iron pulley wheel between two side plates. Held only while riding a zip line. Grip is the bar.',
    examine: [
      'A short wooden grip under a small iron pulley wheel, with side plates that keep the wheel on its wire.',
      'Saying: hold on with both hands and let the wire do the work, which is the only sensible way to travel.',
      'Tip: let go at the far post and not before. The brake block there is for gnomes who forget this.',
      'Joke: the trolley was made by a gnome who wanted to go downhill faster, and nobody has yet asked him to explain why.',
      'The wheel squeals on the wire. Gnomes say it is singing, and that a singing gnome is a brave one, or a very high one.',
    ],
    grip: [0, 0.018, 0],
    wear: { rot: [90, 0, 0] },
    parts: [
      { s: 'cyl', d: [0.018, 0.018, 0.2], at: [0, 0.018, 0], rot: [0, 0, 90], c: 'wood', seg: 8 },
      { s: 'box', d: [0.012, 0.2, 0.05], at: [0.045, 0.11, 0], c: 'iron-dark', mirror: true },
      { s: 'cyl', d: [0.01, 0.01, 0.1], at: [0, 0.2, 0], rot: [0, 0, 90], c: 'iron', seg: 6 },
      { s: 'cyl', d: [0.05, 0.05, 0.03], at: [0, 0.2, 0], rot: [0, 0, 90], c: 'iron', seg: 10 },
      { s: 'cyl', d: [0.012, 0.012, 0.06], at: [0, 0.27, 0], c: 'iron-dark', seg: 6 },
    ],
  },
];
