// Gnome Theft Auto: Reedmere's margins (batch 3 review FX15): the marsh's birds and water plants.
import type { PrefabDef } from '../types';

export const GTA_WILD_REEDMERE: PrefabDef[] = [
  {
    id: 'grey-heron', name: 'Grey Heron', category: 'prop', uses: ['place'],
    tags: ['bird', 'heron', 'grey', 'wader', 'marsh', 'reedmere', 'animal', 'unmown', 'gta', 'wild'], emoji: [],
    about: 'Gnome Theft Auto: a live grey heron about 0.95 m tall, standing on two long legs with its neck in an S, a dagger bill and a black crest stripe. Faces +z. Walk-through, no collider.',
    examine: [
      'A grey heron, standing so still in the shallows that the reeds have started to lean toward it for company.',
      'Saying: the heron waits all morning for one fish and calls it a busy day.',
      'Tip: do not wave. The heron has seen a great many waves and is not impressed by any of them.',
      'Joke: it has been looking at the same patch of water since the HOA first wrote it a letter, and has not replied either.',
    ],
    parts: [
      { s: 'cyl', d: [0.012, 0.008, 0.52], at: [-0.04, 0.26, 0], c: 0xb0a060, seg: 5 },                    // legs
      { s: 'cyl', d: [0.012, 0.008, 0.52], at: [0.04, 0.26, 0.02], c: 0xb0a060, seg: 5 },
      { s: 'box', d: [0.06, 0.012, 0.1], at: [-0.04, 0.006, 0.04], c: 0xb0a060 },                           // feet
      { s: 'box', d: [0.06, 0.012, 0.1], at: [0.04, 0.006, 0.06], c: 0xb0a060 },
      { s: 'ball', d: [0.15], scale: [0.8, 0.85, 1.9], at: [0, 0.6, -0.02], c: 0x9aa4ac },                   // body
      { s: 'box', d: [0.05, 0.02, 0.26], at: [-0.08, 0.62, -0.12], rot: [-8, 0, 0], c: 0x7c868e, mirror: true }, // folded wings
      { s: 'cone', d: [0.05, 0.22], at: [0, 0.62, -0.3], rot: [-100, 0, 0], c: 0x6e7880, seg: 5 },          // tail
      { s: 'cyl', d: [0.026, 0.03, 0.22], at: [0, 0.74, 0.1], rot: [-22, 0, 0], c: 0xdfe4e6, seg: 6 },        // lower neck (S)
      { s: 'cyl', d: [0.022, 0.026, 0.24], at: [0, 0.9, 0.15], rot: [32, 0, 0], c: 0xdfe4e6, seg: 6 },        // upper neck (S)
      { s: 'ball', d: [0.05], at: [0, 1.03, 0.22], c: 0xeef0f0 },                                           // head
      { s: 'box', d: [0.03, 0.014, 0.1], at: [0, 1.045, 0.15], rot: [-10, 0, 0], c: 0x1c1c20 },              // black crest stripe
      { s: 'cone', d: [0.014, 0.2], at: [0, 1.025, 0.34], rot: [90, 0, 0], c: 0xd8a63a, seg: 5 },            // dagger bill
      { s: 'ball', d: [0.01], at: [0.022, 1.04, 0.24], c: 0x111111, mirror: true },                          // eyes
    ],
  },
];
