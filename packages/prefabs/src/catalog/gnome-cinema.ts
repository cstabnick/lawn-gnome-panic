// Gnomeplex Cinema: the cosmetic rewards for its three achievements (usher cap, popcorn bucket, film reel pack).
import type { PrefabDef } from '../types';

export const GNOME_CINEMA: readonly PrefabDef[] = [
  // ---- Usher Cap (head) ---------------------------------------------------------------------------------------------------
  {
    id: 'usher-cap', name: 'Usher Cap', category: 'armor', uses: ['wear-head'],
    tags: ['usher', 'cap', 'pillbox', 'hat', 'red', 'gold', 'cinema', 'uniform', 'head', 'gnomeplex'], emoji: [],
    tint: 0x8a1a22,
    about: 'Gnomeplex Cinema: the Usher Cap. A flat pillbox cap in deep red (the tint) with a gold band and a tiny gold chin strap. Head slot.',
    examine: [
      'A small flat-topped pillbox cap in deep red, with a gold band around the bottom and a tiny gold chin strap.',
      'Saying: the usher sees all the seats and is seen by none, which is the whole point of a good hat.',
      'Tip: a cap that fits well stays on through the trailer. Keep the strap under the chin and the cap will stay put.',
      'Joke: the usher has never once seen the film, only the back of the people watching it.',
      'Someone has pinned a ticket stub inside the band, dated for a showing that was cancelled for being too popular.',
    ],
    parts: [
      { s: 'cyl', d: [0.115, 0.115, 0.04], at: [0, 0.02, 0], c: 'tint', seg: 10, name: 'band' },
      { s: 'cyl', d: [0.118, 0.118, 0.012], at: [0, 0.04, 0], c: 'gold', seg: 10, name: 'gold-band' },
      { s: 'cyl', d: [0.1, 0.11, 0.07], at: [0, 0.075, 0], c: 'tint', seg: 10, name: 'crown' },
      { s: 'cyl', d: [0.1, 0.1, 0.01], at: [0, 0.115, 0], c: 'tint', seg: 10, name: 'top' },
      { s: 'box', d: [0.01, 0.05, 0.01], at: [0.105, 0.03, 0.04], c: 'gold', mirror: true, name: 'chin-strap' },
    ],
  },

  // ---- Popcorn Bucket (hand) ----------------------------------------------------------------------------------------------
  {
    id: 'popcorn-bucket', name: 'Popcorn Bucket', category: 'consumable', uses: ['hold'],
    tags: ['popcorn', 'bucket', 'snack', 'cinema', 'stripe', 'red', 'white', 'food', 'tub', 'gnomeplex'], emoji: [],
    grip: [0, 0.06, 0],
    about: 'Gnomeplex Cinema: the Popcorn Bucket. A red-and-white striped bucket heaped with popcorn, held in the hand. Hand slot.',
    examine: [
      'A striped cardboard-looking bucket, red and white, heaped with cream-coloured popcorn well above the rim.',
      'Saying: the first kernel is for the gnome, the second is for the gnome beside them, and the rest are for the screen.',
      'Tip: hold it low during the quiet parts. Popcorn is very good at falling out at the loud ones.',
      'Joke: the bucket is only half popcorn. The other half is the kernels that have fallen between the seats.',
      'The bottom of the bucket has a faded ticket price and a small clay stamp, which is the cinema\'s only official seal.',
    ],
    parts: [
      { s: 'cyl', d: [0.072, 0.052, 0.11], at: [0, 0.055, 0], c: 'white', seg: 10, name: 'bucket' },
      { s: 'cyl', d: [0.0735, 0.0635, 0.02], at: [0, 0.03, 0], c: 'red', seg: 10, name: 'stripe-low' },
      { s: 'cyl', d: [0.0735, 0.0715, 0.02], at: [0, 0.08, 0], c: 'red', seg: 10, name: 'stripe-high' },
      { s: 'ball', d: [0.03], at: [0, 0.12, 0], c: 'wool', seg: 6, name: 'popcorn-centre' },
      { s: 'ball', d: [0.03], at: [-0.04, 0.115, 0.02], c: 'wool', seg: 6, name: 'popcorn-left' },
      { s: 'ball', d: [0.03], at: [0.04, 0.115, -0.02], c: 'wool', seg: 6, name: 'popcorn-right' },
      { s: 'ball', d: [0.03], at: [0.0, 0.13, 0.03], c: 'wool', seg: 6, name: 'popcorn-front' },
      { s: 'ball', d: [0.03], at: [0.02, 0.14, -0.01], c: 'wool', seg: 6, name: 'popcorn-top' },
    ],
  },

  // ---- Film Reel Pack (back) ----------------------------------------------------------------------------------------------
  {
    id: 'film-reel-pack', name: 'Film Reel Pack', category: 'armor', uses: ['wear-back'],
    tags: ['film', 'reel', 'pack', 'backpack', 'strap', 'cinema', 'movie', 'strip', 'back', 'gnomeplex'], emoji: [],
    tint: 0x3a3a40,
    about: 'Gnomeplex Cinema: the Film Reel Pack. A small strap pack on the back (the tint) with two silver film reels and a loop of dark film strip. Back slot.',
    examine: [
      'A small dark strap pack with two silver film reels stacked on the back, each with five round holes in it.',
      'Saying: a film is only a great many small pictures that agree to stand still for a moment, one after another.',
      'Tip: keep the reels on the outside of the pack. A reel that is wedged against the back is a reel that is forgotten.',
      'Joke: the reels are very heavy for a film that runs under a minute, but then so is the trailer for it.',
      'The loop of film has one frame of a gnome looking surprised, and nobody has been able to say whether it was the film or the audience.',
    ],
    parts: [
      { s: 'box', d: [0.16, 0.2, 0.06], at: [0, 0.1, 0], c: 'tint', name: 'pack' },
      { s: 'box', d: [0.02, 0.2, 0.012], at: [0.05, 0.1, 0.035], c: 'leather-dark', mirror: true, name: 'strap' },
      { s: 'cyl', d: [0.045, 0.045, 0.02], at: [0, 0.065, -0.04], rot: [90, 0, 0], c: 'silver', seg: 10, name: 'reel-low' },
      { s: 'cyl', d: [0.045, 0.045, 0.02], at: [0, 0.14, -0.04], rot: [90, 0, 0], c: 'silver', seg: 10, name: 'reel-high' },
      { s: 'cyl', d: [0.008, 0.008, 0.03], at: [0.022, 0.065, -0.04], rot: [90, 0, 0], c: 'black', seg: 6, name: 'hole-low-a' },
      { s: 'cyl', d: [0.008, 0.008, 0.03], at: [0.007, 0.086, -0.04], rot: [90, 0, 0], c: 'black', seg: 6, name: 'hole-low-b' },
      { s: 'cyl', d: [0.008, 0.008, 0.03], at: [-0.018, 0.078, -0.04], rot: [90, 0, 0], c: 'black', seg: 6, name: 'hole-low-c' },
      { s: 'cyl', d: [0.008, 0.008, 0.03], at: [-0.018, 0.052, -0.04], rot: [90, 0, 0], c: 'black', seg: 6, name: 'hole-low-d' },
      { s: 'cyl', d: [0.008, 0.008, 0.03], at: [0.007, 0.044, -0.04], rot: [90, 0, 0], c: 'black', seg: 6, name: 'hole-low-e' },
      { s: 'cyl', d: [0.008, 0.008, 0.03], at: [0.022, 0.14, -0.04], rot: [90, 0, 0], c: 'black', seg: 6, name: 'hole-high-a' },
      { s: 'cyl', d: [0.008, 0.008, 0.03], at: [0.007, 0.161, -0.04], rot: [90, 0, 0], c: 'black', seg: 6, name: 'hole-high-b' },
      { s: 'cyl', d: [0.008, 0.008, 0.03], at: [-0.018, 0.153, -0.04], rot: [90, 0, 0], c: 'black', seg: 6, name: 'hole-high-c' },
      { s: 'cyl', d: [0.008, 0.008, 0.03], at: [-0.018, 0.127, -0.04], rot: [90, 0, 0], c: 'black', seg: 6, name: 'hole-high-d' },
      { s: 'cyl', d: [0.008, 0.008, 0.03], at: [0.007, 0.119, -0.04], rot: [90, 0, 0], c: 'black', seg: 6, name: 'hole-high-e' },
      { s: 'box', d: [0.024, 0.14, 0.006], at: [0.1, 0.1, -0.06], c: 'black', name: 'film-strip' },
    ],
  },
];
