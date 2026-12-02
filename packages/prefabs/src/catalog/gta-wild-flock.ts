// Gnome Theft Auto: Wader's Rest's reed wall and gate (batch 3 review FX15).
import type { PrefabDef } from '../types';

export const GTA_WILD_FLOCK: PrefabDef[] = [
  {
    id: 'flock-reed-fence', name: 'Flock Reed Fence', category: 'prop', uses: ['place'],
    tags: ['fence', 'reed', 'woven', 'panel', 'flock', 'waders', 'gate', 'gta', 'wild'], emoji: [],
    about: 'Gnome Theft Auto: a 2 m panel of woven reed between two thin posts, 0.9 m tall, with ragged reed tops. Runs along local x, front faces +z. Low enough to step over, which nobody does.',
    examine: [
      'A neat panel of woven reed, tied to two thin posts with grey string, and ragged along the top in a way that looks deliberate.',
      'Saying: a fence the Flock can see over is a fence the Flock can stand behind.',
      'Tip: the weave is tight but the string is not. Do not lean on it; lean on one leg instead.',
      'Joke: the HOA measured it and found it 0.1 m under the height that needs a permit, which the Flock had measured first.',
    ],
    parts: [
      { s: 'box', d: [0.07, 0.9, 0.07], at: [-0.97, 0.45, 0], c: 'bark' },
      { s: 'box', d: [0.07, 0.9, 0.07], at: [0.97, 0.45, 0], c: 'bark' },
      { s: 'box', d: [1.86, 0.62, 0.05], at: [0, 0.42, 0], c: 'straw' },
      { s: 'box', d: [1.86, 0.05, 0.07], at: [0, 0.2, 0], c: 'moss' },
      { s: 'box', d: [1.86, 0.05, 0.07], at: [0, 0.6, 0], c: 'moss' },
      { s: 'cyl', d: [0.015, 0.012, 0.3], at: [-0.6, 0.82, 0], c: 'straw', seg: 5 },
      { s: 'cyl', d: [0.015, 0.012, 0.22], at: [-0.2, 0.78, 0], c: 'straw', seg: 5 },
      { s: 'cyl', d: [0.015, 0.012, 0.34], at: [0.25, 0.84, 0], c: 'straw', seg: 5 },
      { s: 'cyl', d: [0.015, 0.012, 0.25], at: [0.66, 0.79, 0], c: 'straw', seg: 5 },
    ],
  },
  {
    id: 'flock-gate-bell', name: 'Flock Gate Bell', category: 'prop', uses: ['place'],
    tags: ['bell', 'gate', 'rope', 'post', 'flock', 'waders', 'gta', 'wild'], emoji: [],
    about: 'Gnome Theft Auto: a 2 m post with a short arm, a brass bell hanging from it on a rope and a pull-cord ending in a knot at gnome height. Front faces +z.',
    examine: [
      'A grey post with an arm sticking out of it, and a small brass bell hanging from the arm on a rope that has been mended in grey.',
      'Saying: ring once, and stand until someone has seen you standing.',
      'Tip: the bell is for arriving. For leaving, the Flock say, there is the gate, and the gate does not ring.',
      'Joke: it has never been rung on a Tuesday, because nobody who sits has ever been let near it.',
    ],
    parts: [
      { s: 'box', d: [0.12, 2.0, 0.12], at: [0, 1.0, 0], c: 'bark' },
      { s: 'box', d: [0.08, 0.08, 0.7], at: [0, 1.95, 0.3], c: 'bark' },
      { s: 'cyl', d: [0.012, 0.012, 0.3], at: [0, 1.78, 0.5], c: 'straw', seg: 5 },
      { s: 'cone', d: [0.14, 0.2], at: [0, 1.55, 0.5], c: 0xc9a23a, seg: 8 },
      { s: 'ball', d: [0.04], at: [0, 1.43, 0.5], c: 0x6a5420 },
      { s: 'cyl', d: [0.01, 0.01, 0.9], at: [0.08, 1.4, 0.52], c: 'straw', seg: 5 },
      { s: 'ball', d: [0.06], at: [0.08, 0.94, 0.52], c: 'straw' },
    ],
  },
];
