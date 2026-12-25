// Gnome Theft Auto (radio): the two rewards for the Turfton FM achievements in packages/achievements/src/catalog.ts.
// Each is the reward of one achievement: Bad Reception (crackle-crystal-set, hand) and Seamless (cue-headphones, head).
import type { PrefabDef } from '../types';

export const GTA_RADIO_GEAR: readonly PrefabDef[] = [
  {
    id: 'crackle-crystal-set', name: 'Crackle Crystal Set', category: 'tool', uses: ['hold'],
    tags: ['radio', 'crystal', 'set', 'wireless', 'aerial', 'antenna', 'coil', 'whisker', 'crackle', 'hand', 'reward', 'gta'],
    emoji: ['📻'],
    about: 'Bad Reception: a small hand-held crystal radio with a wooden base, a copper coil, a bent wire aerial and a cat\'s-whisker arm. Plain colours, no tint.',
    examine: [
      'A small wooden box with a copper coil wound up its middle, a bent wire aerial rising from one end and a thin whisker arm reaching across.',
      'Turfton saying: a crystal set needs no batteries, only patience, a good aerial and a tune nobody else is playing.',
      'Tip: hold it high and keep the aerial clear of the hedge. Hedges eat the tunes first and the news second.',
      'Joke: the whisker arm finds the station by poking at a crystal until it sings, which is also how the Turfton DJ was hired.',
      'Left on a wall by a gnome who swore the static had words in it, and who never came back for the set or the words.',
    ],
    grip: [0, 0.03, 0],
    parts: [
      { s: 'box', d: [0.14, 0.06, 0.1], at: [0, 0.03, 0], c: 'wood' },                                  // wooden base (min.y = 0)
      { s: 'cyl', d: [0.025, 0.025, 0.08], at: [0, 0.1, 0], c: 'wood-dark', seg: 8 },                   // coil former
      { s: 'ring', d: [0.035, 0.007], at: [0, 0.065, 0], rot: [90, 0, 0], c: 'copper', seg: 8 },      // coil winding
      { s: 'ring', d: [0.035, 0.007], at: [0, 0.085, 0], rot: [90, 0, 0], c: 'copper', seg: 8 },      // coil winding
      { s: 'ring', d: [0.035, 0.007], at: [0, 0.105, 0], rot: [90, 0, 0], c: 'copper', seg: 8 },     // coil winding
      { s: 'ring', d: [0.035, 0.007], at: [0, 0.125, 0], rot: [90, 0, 0], c: 'copper', seg: 8 },     // coil winding
      { s: 'cyl', d: [0.004, 0.004, 0.28], at: [-0.09, 0.19, 0], rot: [0, 0, 6], c: 'steel', seg: 5 }, // aerial wire
      { s: 'box', d: [0.04, 0.008, 0.008], at: [-0.1, 0.335, 0], rot: [0, 0, -40], c: 'steel' },      // bent aerial tip
      { s: 'cyl', d: [0.003, 0.003, 0.12], at: [0.06, 0.14, 0.04], rot: [0, 0, -35], c: 'steel', seg: 5 }, // cat's-whisker arm
      { s: 'ball', d: [0.008], at: [0.0, 0.2, 0.04], c: 'brass', seg: 6 },                           // whisker tip
      { s: 'box', d: [0.02, 0.02, 0.02], at: [0.0, 0.06, -0.06], c: 'brass' },                         // tuning knob
    ],
  },
  {
    id: 'cue-headphones', name: 'Cue Headphones', category: 'armor', uses: ['wear-head'],
    tags: ['headphones', 'headphone', 'cans', 'cue', 'dj', 'band', 'cups', 'lead', 'cable', 'head', 'reward', 'gta'],
    emoji: ['🎧'],
    about: 'Seamless: DJ headphones with a black headband, two padded cups and a coiled lead, one cup pushed back off the ear. Plain colours, no tint.',
    examine: [
      'A black headband over two padded cups, one pushed back off the ear and the other still clamped on, with a coiled lead trailing down the side.',
      'Turfton saying: a good DJ listens with one ear and talks with the other, and the car radio does the rest.',
      'Tip: push one cup back to hear the road. Keep both on and you will hear only the song, and the song is not watching the road.',
      'Joke: the cue cup lets the DJ hear the next song before the crowd does, which is how the crowd always ends up a song behind.',
      'Left in a car by a DJ who said the crossfade was perfect. The car was not in the mix, and nobody has seen the car since.',
    ],
    parts: [
      { s: 'ring', d: [0.16, 0.015, 180], at: [0, 0.14, 0], c: 'black', seg: 8 },                     // headband arc (min.y ~ 0.125)
      { s: 'cyl', d: [0.05, 0.05, 0.14], at: [0.16, 0.07, 0], c: 'slate', seg: 10 },                  // right cup (min.y = 0)
      { s: 'cyl', d: [0.04, 0.04, 0.02], at: [0.16, 0.07, 0.05], c: 'red', seg: 10 },                // right cup pad
      { s: 'cyl', d: [0.05, 0.05, 0.14], at: [-0.16, 0.07, -0.07], rot: [0, 0, 0], c: 'slate', seg: 10 }, // left cup, pushed back
      { s: 'cyl', d: [0.04, 0.04, 0.02], at: [-0.16, 0.07, -0.02], c: 'red', seg: 10 },               // left cup pad
      { s: 'box', d: [0.012, 0.012, 0.012], at: [0.16, 0.16, 0], c: 'black' },                         // right yoke
      { s: 'box', d: [0.012, 0.03, 0.012], at: [-0.16, 0.16, 0], c: 'black' },                         // left yoke
      { s: 'ring', d: [0.025, 0.006], at: [0.2, 0.012, 0.09], rot: [90, 0, 0], c: 'black', seg: 6 },  // coiled lead
      { s: 'ring', d: [0.025, 0.006], at: [0.2, 0.024, 0.09], rot: [90, 0, 0], c: 'black', seg: 6 },  // coiled lead
      { s: 'box', d: [0.01, 0.01, 0.12], at: [0.19, 0.03, 0.02], c: 'black' },                          // lead trailing back
    ],
  },
];
