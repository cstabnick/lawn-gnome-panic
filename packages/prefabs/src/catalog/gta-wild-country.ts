// Gnome Theft Auto: The west country between the set pieces (batch 3 review FX15): field gates, margins, the deer pond.
import type { Part, PrefabDef } from '../types';

// A five-bar farm gate between two posts, along x, front on +z. Posts 3.6 m apart, bars at five heights, a diagonal brace.
const gateParts: Part[] = [
  { s: 'box', d: [0.22, 1.5, 0.22], at: [-1.8, 0.75, 0], c: 'wood-dark' },                      // gateposts
  { s: 'box', d: [0.22, 1.5, 0.22], at: [1.8, 0.75, 0], c: 'wood-dark' },
  { s: 'box', d: [0.26, 0.05, 0.26], at: [-1.8, 1.52, 0], c: 'wood-dark' },                     // post caps
  { s: 'box', d: [0.26, 0.05, 0.26], at: [1.8, 1.52, 0], c: 'wood-dark' },
  { s: 'box', d: [0.09, 1.1, 0.06], at: [-1.55, 0.7, 0], c: 'wood-light' },                     // hanging stile and shutting stile
  { s: 'box', d: [0.09, 1.1, 0.06], at: [1.55, 0.7, 0], c: 'wood-light' },
  { s: 'box', d: [0.07, 1.05, 0.06], at: [0, 0.68, 0.0], c: 'wood-light' },                     // middle stile
  { s: 'box', d: [3.1, 0.2, 0.06], at: [0, 1.08, 0.0], rot: [0, 0, 0], c: 'wood-light' },        // top bar, a deep one
  { s: 'box', d: [3.1, 0.08, 0.06], at: [0, 0.88, 0.0], c: 'wood-light' },
  { s: 'box', d: [3.1, 0.08, 0.06], at: [0, 0.68, 0.0], c: 'wood-light' },
  { s: 'box', d: [3.1, 0.08, 0.06], at: [0, 0.48, 0.0], c: 'wood-light' },
  { s: 'box', d: [3.1, 0.08, 0.06], at: [0, 0.28, 0.0], c: 'wood-light' },
  { s: 'box', d: [2.9, 0.07, 0.05], at: [0, 0.68, 0.05], rot: [0, 0, 16], c: 'wood' },           // diagonal brace
  { s: 'cyl', d: [0.04, 0.04, 0.5], at: [1.55, 1.2, 0.06], rot: [0, 0, 90], c: 'iron-dark', seg: 6 }, // latch bolt
];

export const GTA_WILD_COUNTRY: PrefabDef[] = [
  {
    id: 'field-gate', name: 'Field Gate', category: 'prop', uses: ['place'],
    tags: ['gate', 'field', 'farm', 'fivebar', 'five-bar', 'wood', 'hedge', 'wall', 'country', 'gta', 'west'], emoji: [],
    footprint: { r: 2, h: 1.55 },
    about: 'Gnome Theft Auto: a five-bar wooden field gate between two posts, 3.6 m between post centres and 1.5 m tall, with a diagonal brace and an iron latch. Along x, front on +z. Life-size metres.',
    examine: [
      'Five weathered bars, a diagonal brace that is doing most of the work, and two posts that have been leaning on each other for years.',
      'Saying: a gate is only ever open or shut in the farmer\'s mind. To everybody else it is a very polite fence.',
      'Tip: lift the latch with a finger and a prayer, and always leave it the way you found it. The sheep keep notes.',
      'Joke: the gate has been tied shut with the same bit of orange twine since before the twine had a name.',
      'A small sign on the top bar says CLOSE ME. Somebody has added, in pencil, "and see how that goes".',
    ],
    parts: gateParts,
  },
];
