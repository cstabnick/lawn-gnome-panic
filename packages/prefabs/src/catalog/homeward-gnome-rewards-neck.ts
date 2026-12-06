// Homeward Gnome achievement rewards (neck slot). Both hang on the chest, clear of HEAD & FACE (packages/gnome/src/anatomy.ts).
import type { PrefabDef } from '../types';

export const HOMEWARD_REWARDS_NECK: PrefabDef[] = [
  {
    id: 'seed-packet-pendant', name: 'Seed-Packet Pendant', category: 'trinket', uses: ['wear-neck'],
    tags: ['seed', 'packet', 'paper', 'pendant', 'string', 'dry', 'neck', 'reward'], emoji: [],
    about: 'Dry as a Biscuit: a tiny paper seed packet on a string, hung on the chest. The packet is folded shut and the flap is tucked under the string.',
    examine: [
      'A tiny paper packet, folded shut and hung on a string, with a faded picture of a flower printed on the front.',
      'Planting saying: a seed kept dry in a fold of paper will wait out a whole wet summer before it sprouts.',
      'Tip: keep the packet folded in the rain. Once the paper goes soft the seeds fall out and the pendant is just a flap.',
      'Joke: the picture on the packet is of a flower nobody has ever seen, so every gnome is sure it is the one they grew.',
      'Someone has written a name on the flap in very small clay letters, then crossed it out and written it again underneath.',
    ],
    // Cord ring laid under the chin; a short string drops to a flat packet on the chest, well clear of HEAD & FACE.
    parts: [
      { s: 'ring', d: [0.21, 0.01], at: [0, 0.01, -0.05], rot: [90, 0, 0], c: 'leather', seg: 12 },   // cord (min.y = 0)
      { s: 'cyl', d: [0.002, 0.002, 0.07], at: [0, 0.045, 0.16], c: 'leather', seg: 4 },             // string
      { s: 'box', d: [0.05, 0.07, 0.012], at: [0, 0.045, 0.18], c: 'paper', seg: 1 },              // seed packet
      { s: 'box', d: [0.05, 0.014, 0.014], at: [0, 0.08, 0.18], c: 'red', seg: 1 },                 // folded flap
    ],
  },
  {
    id: 'pulley-wheel-pendant', name: 'Pulley-Wheel Pendant', category: 'trinket', uses: ['wear-neck'],
    tags: ['pulley', 'wheel', 'brass', 'cord', 'pendant', 'rope', 'zip', 'neck', 'reward'], emoji: [],
    about: 'Down the Line: a small brass wheel with a deep groove, hung from a cord on the chest. The wheel turns freely on its pin.',
    examine: [
      'A small brass wheel with a deep groove around its rim, hung from a cord on a short string at the chest.',
      'Charter saying: a rope that runs through a wheel will carry more than the gnome who holds the end.',
      'Tip: keep the cord short. A long pendant swings out over the rope and catches on every knot on the line.',
      'Joke: the wheel has been spun so often that it now hums a little tune whenever the wearer goes downhill.',
      'Scratched into the hub are the words "not for climbing", which nobody reads until they have already started.',
    ],
    parts: [
      { s: 'ring', d: [0.21, 0.01], at: [0, 0.01, -0.05], rot: [90, 0, 0], c: 'leather', seg: 12 },    // cord (min.y = 0)
      { s: 'cyl', d: [0.002, 0.002, 0.07], at: [0, 0.045, 0.16], c: 'leather', seg: 4 },              // string
      { s: 'cyl', d: [0.03, 0.03, 0.012], at: [0, 0.05, 0.175], rot: [90, 0, 0], c: 'brass', seg: 10 }, // wheel
      { s: 'ring', d: [0.026, 0.005], at: [0, 0.05, 0.182], c: 'brass', seg: 10 },                   // groove rim
      { s: 'cyl', d: [0.008, 0.008, 0.016], at: [0, 0.05, 0.181], rot: [90, 0, 0], c: 'iron', seg: 6 }, // hub
    ],
  },
];
