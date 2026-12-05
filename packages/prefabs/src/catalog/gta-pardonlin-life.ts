// Gnome Theft Auto: Pardonlin, queue and street-life props (a dachshund, picnic bits) (FX10, docs/roadmaps/gta-batch-3/review/fix/FX10/).
import type { PrefabDef } from '../types';

export const GTA_PARDONLIN_LIFE: readonly PrefabDef[] = [
  {
    id: 'pl-dachshund', name: 'Dachshund', category: 'prop', uses: ['place'],
    tags: ['gta', 'pardonlin', 'dog', 'dachshund', 'sausage', 'pet', 'queue'], emoji: [],
    about: 'Gnome Theft Auto: Pardonlin dachshund. A long brown sausage dog standing on four short legs, 0.6 m nose to tail and 0.25 m tall, with floppy ears and a tail. Front faces +z. No tint.',
    examine: [
      'A long brown dog on very short legs, built like a sausage that learned to stand and never quite finished the job.',
      'Saying: a dachshund in the queue holds the place of two gnomes, and has opinions about both of them.',
      'Tip: do not step over the middle of it, because the middle goes on for some time and the dog is watching.',
      'Joke: it has queued for the Bean Tower since breakfast, and has so far been the only one to enjoy it.',
      'Its ears hang lower than its belly, which makes it the one thing in Pardonlin that is properly humble.',
    ],
    parts: [
      // Body: a rounded sausage along z, four short legs.
      { s: 'cyl', d: [0.062, 0.062, 0.3], at: [0, 0.135, -0.01], rot: [90, 0, 0], c: 'leather', seg: 8 },
      { s: 'ball', d: [0.062], at: [0, 0.135, -0.16], c: 'leather', seg: 8 },
      { s: 'ball', d: [0.062], at: [0, 0.135, 0.14], c: 'leather', seg: 8 },
      { s: 'cyl', d: [0.02, 0.018, 0.085], at: [-0.04, 0.0425, 0.1], c: 'leather-dark', seg: 6 },
      { s: 'cyl', d: [0.02, 0.018, 0.085], at: [0.04, 0.0425, 0.1], c: 'leather-dark', seg: 6 },
      { s: 'cyl', d: [0.02, 0.018, 0.085], at: [-0.04, 0.0425, -0.12], c: 'leather-dark', seg: 6 },
      { s: 'cyl', d: [0.02, 0.018, 0.085], at: [0.04, 0.0425, -0.12], c: 'leather-dark', seg: 6 },
      // Head, snout, nose, floppy ears, eyes.
      { s: 'ball', d: [0.052], at: [0, 0.2, 0.2], c: 'leather', seg: 8 },
      { s: 'cyl', d: [0.026, 0.034, 0.1], at: [0, 0.185, 0.275], rot: [90, 0, 0], c: 'leather', seg: 6 },
      { s: 'ball', d: [0.016], at: [0, 0.195, 0.327], c: 'black', seg: 6 },
      { s: 'box', d: [0.014, 0.07, 0.045], at: [-0.052, 0.17, 0.19], rot: [0, 0, 8], c: 'leather-dark' },
      { s: 'box', d: [0.014, 0.07, 0.045], at: [0.052, 0.17, 0.19], rot: [0, 0, -8], c: 'leather-dark' },
      { s: 'ball', d: [0.008], at: [-0.03, 0.22, 0.238], c: 'black', seg: 5 },
      { s: 'ball', d: [0.008], at: [0.03, 0.22, 0.238], c: 'black', seg: 5 },
      // Tail, a thin stick pointing up and back.
      { s: 'cyl', d: [0.008, 0.014, 0.12], at: [0, 0.2, -0.22], rot: [-50, 0, 0], c: 'leather-dark', seg: 5 },
    ],
  },
];
