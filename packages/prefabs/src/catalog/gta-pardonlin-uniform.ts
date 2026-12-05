// Gnome Theft Auto: Pardonlin, the Continental warden's kepi and the customs gnome's gear (FX10, docs/roadmaps/gta-batch-3/review/fix/FX10/).
import type { PrefabDef } from '../types';

const NAVY = 0x1f2a44;

export const GTA_PARDONLIN_UNIFORM: readonly PrefabDef[] = [
  {
    id: 'pl-warden-kepi', name: "Warden's Kepi", category: 'armor', uses: ['wear-head'],
    tags: ['hat', 'kepi', 'cap', 'warden', 'traffic', 'pardonlin', 'continental', 'navy', 'badge', 'peak', 'head', 'reward'], emoji: [],
    about: 'A tall navy kepi with white bands, a gold badge and a white peak, worn by the Continental warden of Pardonlin. Half as tall again as the HOA traffic hat.',
    examine: [
      'A tall navy kepi with two white bands round the crown, a little gold badge on the front, a white peak and a thin black chin strap.',
      'Saying: the taller the kepi, the longer the queue it can see from, and the longer the queue it can see, the longer it gets.',
      'Tip: wear it dead level. A kepi worn at an angle is a beret with a grudge, and Pardonlin has enough of those.',
      "Joke: the Turfton wardens' hats are, in Pardonlin, described as \"too short\". It is not meant as a compliment to the hats.",
      'The badge is a gold gnome hat, and on the hat is a smaller badge of a gold gnome hat, and so on, down to the size of a crumb.',
    ],
    parts: [
      { s: 'cyl', d: [0.15, 0.165, 0.44], at: [0, 0.22, 0], c: NAVY, seg: 12 },                  // crown
      { s: 'cyl', d: [0.172, 0.172, 0.05], at: [0, 0.08, 0], c: 'white', seg: 12 },               // white bands
      { s: 'cyl', d: [0.162, 0.162, 0.05], at: [0, 0.31, 0], c: 'white', seg: 12 },
      { s: 'cyl', d: [0.178, 0.15, 0.045], at: [0, 0.465, 0], c: NAVY, seg: 12 },                // flared top
      { s: 'box', d: [0.3, 0.022, 0.15], at: [0, 0.035, 0.2], rot: [-6, 0, 0], c: 'white' },      // peak
      { s: 'cyl', d: [0.055, 0.055, 0.012], at: [0, 0.19, 0.17], rot: [90, 0, 0], c: 'gold', seg: 8 }, // badge plate
      { s: 'cone', d: [0.034, 0.075], at: [0, 0.2, 0.18], rot: [90, 0, 0], c: 'gold', seg: 6 },   // badge: a tiny gold hat
      { s: 'box', d: [0.012, 0.012, 0.3], at: [0.168, 0.03, 0.03], c: 'black', mirror: true },    // chin strap
      { s: 'ball', d: [0.014], at: [0.168, 0.06, 0.18], c: 'gold', seg: 6, mirror: true },        // strap buttons
    ],
  },
];
