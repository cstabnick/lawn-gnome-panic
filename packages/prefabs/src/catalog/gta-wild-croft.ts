// Gnome Theft Auto: Windfall Croft run down (batch 3 review FX15): weeds, a sagging gate, a broken pane.
import type { Part, PrefabDef } from '../types';

const DEG = Math.PI / 180;

// A weed clump: four dock leaves (squashed balls), a few nettle stems and two dandelions. No soil base.
const weedParts: Part[] = [];
for (let i = 0; i < 4; i++) {
  const a = i * 90 + 20;
  const r = 0.14;
  weedParts.push({
    s: 'ball', d: [0.3], at: [Math.sin(a * DEG) * r, 0.1 + (i % 2) * 0.03, Math.cos(a * DEG) * r],
    scale: [0.55, 0.22, 1], rot: [0, a, 0], c: i % 2 ? 'leaf-dark' : 'moss', seg: 6,
  });
}
for (let i = 0; i < 5; i++) {
  const a = i * 72 + 8;
  const h = 0.55 + (i % 3) * 0.12;
  weedParts.push({ s: 'cone', d: [0.03, h], at: [Math.sin(a * DEG) * 0.08, h / 2, Math.cos(a * DEG) * 0.08], c: 'leaf-dark', seg: 4 });
  weedParts.push({ s: 'ball', d: [0.09], at: [Math.sin(a * DEG) * 0.08, h * 0.7, Math.cos(a * DEG) * 0.08], scale: [1.4, 0.6, 1.4], c: 'leaf', seg: 5 });
}
weedParts.push({ s: 'cyl', d: [0.008, 0.008, 0.42], at: [0.2, 0.21, -0.12], c: 'leaf', seg: 4 });
weedParts.push({ s: 'ball', d: [0.07], at: [0.2, 0.44, -0.12], scale: [1, 0.6, 1], c: 'yellow', seg: 6 });
weedParts.push({ s: 'cyl', d: [0.008, 0.008, 0.3], at: [-0.22, 0.15, 0.1], c: 'leaf', seg: 4 });
weedParts.push({ s: 'ball', d: [0.06], at: [-0.22, 0.32, 0.1], scale: [1, 0.6, 1], c: 'yellow', seg: 6 });

// A thistle: a tall stalk, spiky leaves, a purple head.
const thistleParts: Part[] = [
  { s: 'cyl', d: [0.012, 0.02, 1.0], at: [0, 0.5, 0], c: 'leaf-dark', seg: 5 },
  { s: 'ball', d: [0.1], at: [0, 1.02, 0], scale: [1, 0.9, 1], c: 'purple', seg: 6 },
  { s: 'ball', d: [0.09], at: [0, 0.94, 0], c: 'leaf-dark', seg: 6 },
];
for (let i = 0; i < 6; i++) {
  const a = i * 60;
  thistleParts.push({ s: 'cone', d: [0.05, 0.3], at: [Math.sin(a * DEG) * 0.1, 0.15 + (i % 2) * 0.1, Math.cos(a * DEG) * 0.1], c: 'leaf-dark', seg: 4 });
}

/** A gate leaf along +x, hinge post at x = 0, three boards and a brace; `sag` drops the free end and tips a board. */
function gateParts(sag: boolean): Part[] {
  const tilt = sag ? -7 : 0;
  const parts: Part[] = [
    { s: 'box', d: [0.14, 1.4, 0.14], at: [0, 0.7, 0], c: 'wood-dark' },
  ];
  const dy = sag ? -0.12 : 0;
  for (const y of [0.35, 0.7, 1.05]) {
    parts.push({ s: 'box', d: [3.5, 0.12, 0.04], at: [1.85, y + 0.08 + dy, 0], rot: [0, 0, tilt], c: sag ? 'wood' : 'wood-light' });
  }
  parts.push({ s: 'box', d: [0.08, 0.9, 0.04], at: [0.3, 0.7, 0.03], c: 'wood-dark' });
  parts.push({ s: 'box', d: [0.08, 0.9, 0.04], at: [3.4, 0.7 + dy * 2, 0.03], rot: [0, 0, tilt], c: 'wood-dark' });
  parts.push({ s: 'box', d: [2.4, 0.09, 0.04], at: [1.85, 0.7 + dy, 0.03], rot: [0, 0, sag ? 22 : 24], c: 'wood-dark' });
  if (sag) {
    parts.push({ s: 'box', d: [0.5, 0.1, 0.04], at: [3.0, 0.32, 0.05], rot: [0, 0, -50], c: 'wood' }); // a board hanging by one nail
  }
  return parts;
}

// A smashed pane: face on +z, centred on a window at y = 1.9. A dark hole with jagged slivers, a board nailed across
// it, and a little glass on the ground below (so the prefab stands on y = 0).
const brokenPaneParts: Part[] = [
  { s: 'box', d: [0.8, 0.7, 0.02], at: [0.1, 1.95, 0.012], c: 'black' },
  { s: 'box', d: [0.5, 0.06, 0.02], at: [-0.5, 2.2, 0.012], rot: [0, 0, 28], c: 'black' },
  { s: 'box', d: [0.45, 0.06, 0.02], at: [0.55, 1.62, 0.012], rot: [0, 0, -34], c: 'black' },
  { s: 'box', d: [0.06, 0.5, 0.02], at: [-0.38, 1.55, 0.012], rot: [0, 0, 12], c: 'black' },
  { s: 'box', d: [0.06, 0.4, 0.02], at: [0.62, 2.25, 0.012], rot: [0, 0, -18], c: 'black' },
  { s: 'box', d: [1.5, 0.14, 0.04], at: [0, 1.82, 0.045], rot: [0, 0, 9], c: 'wood' },
  { s: 'box', d: [0.12, 0.012, 0.1], at: [-0.2, 0.01, 0.35], rot: [0, 30, 0], c: 'glass' },
  { s: 'box', d: [0.08, 0.012, 0.14], at: [0.15, 0.01, 0.5], rot: [0, -20, 0], c: 'glass' },
  { s: 'box', d: [0.1, 0.012, 0.07], at: [0.4, 0.01, 0.3], rot: [0, 70, 0], c: 'glass' },
];

// A mended pane: a clean new sheet of glass in a white frame with a cross bar.
const mendedPaneParts: Part[] = [
  { s: 'box', d: [1.3, 1.0, 0.02], at: [0, 1.9, 0.012], c: 'glass' },
  { s: 'box', d: [1.4, 0.05, 0.03], at: [0, 1.9, 0.02], c: 'white' },
  { s: 'box', d: [0.05, 1.1, 0.03], at: [0, 1.9, 0.02], c: 'white' },
  { s: 'box', d: [0.2, 0.012, 0.2], at: [0.3, 0.006, 0.4], c: 'white' },
];

export const GTA_WILD_CROFT: PrefabDef[] = [
  {
    id: 'croft-weed-clump', name: 'Croft Weed Clump', category: 'prop', uses: ['place'],
    tags: ['weed', 'weeds', 'dock', 'nettle', 'dandelion', 'croft', 'overgrown', 'gta', 'wild'], emoji: [],
    about: 'Gnome Theft Auto: a weed clump about 0.8 m across and 0.7 tall: four broad dock leaves, a few nettle stems and two dandelions, no soil base. Standing on the ground at y = 0.',
    examine: [
      'Docks, nettles and a pair of dandelions, all growing in the bed as if somebody had planted them on purpose.',
      'Saying: a weed is only a plant that arrived before it was asked.',
      'Tip: the nettles are the tall ones. The dock leaf beside them is the cure, and it grows there out of tact.',
      'Joke: the agent called it a wildflower meadow. It is eleven square feet of agent.',
    ],
    parts: weedParts,
  },
  {
    id: 'croft-thistle', name: 'Croft Thistle', category: 'prop', uses: ['place'],
    tags: ['thistle', 'weed', 'purple', 'spiky', 'croft', 'overgrown', 'gta', 'wild'], emoji: [],
    about: 'Gnome Theft Auto: one thistle about 1 m tall: a thin green stalk, a ring of spiky leaves and a purple head. Standing on the ground at y = 0.',
    examine: [
      'A tall thistle with a purple crown and the manner of something that has never once been invited to lean on a fence.',
      'Saying: the thistle keeps its own company, and the company keeps its distance.',
      'Tip: pick it by the stalk, in a glove, and only if you have to.',
      'Joke: bees love it. Everyone else has been very polite about it.',
    ],
    parts: thistleParts,
  },
  {
    id: 'croft-gate-sagging', name: 'Croft Gate (Sagging)', category: 'prop', uses: ['place'],
    tags: ['gate', 'sagging', 'croft', 'farm', 'wood', 'broken', 'gta', 'wild'], emoji: [],
    footprint: { r: 2, h: 1.4 },
    about: 'Gnome Theft Auto: one 3.6 m gate leaf along local x from its hinge post at x = 0, 1.4 m tall, three boards and a brace, the free end dropped about 0.25 m and one board hanging by a nail. Front on +z.',
    examine: [
      'A farm gate hung from one good post, the far end dropped so low it is almost resting on the grass.',
      'Saying: a gate that sags has simply decided to stay open, and has told nobody.',
      'Tip: lift the latch end as you go through. It does nothing, but it feels respectful.',
      'Joke: the For Sale board says "characterful". The gate says "please".',
    ],
    parts: gateParts(true),
  },
  {
    id: 'croft-gate-neat', name: 'Croft Gate (Mended)', category: 'prop', uses: ['place'],
    tags: ['gate', 'mended', 'croft', 'farm', 'wood', 'tidy', 'gta', 'wild'], emoji: [],
    footprint: { r: 2, h: 1.4 },
    about: 'Gnome Theft Auto: one 3.6 m gate leaf along local x from its hinge post at x = 0, 1.4 m tall, three level boards and a brace. The tidy twin of the sagging gate. Front on +z.',
    examine: [
      'A straight, level farm gate with new pale boards and a brace that is doing its job.',
      'Saying: a gate that hangs true is a house that has made up its mind.',
      'Tip: it swings both ways, which is more than can be said for the last owner.',
      'Joke: it was mended in an afternoon, and the gnome who did it has not stopped telling people.',
    ],
    parts: gateParts(false),
  },
  {
    id: 'croft-broken-pane', name: 'Croft Broken Pane', category: 'prop', uses: ['place'],
    tags: ['window', 'pane', 'broken', 'glass', 'board', 'croft', 'farmhouse', 'gta', 'wild'], emoji: [],
    about: 'Gnome Theft Auto: a smashed window pane to stand on the face of a 1.4 x 1.1 window centred at y = 1.9: a dark hole with jagged slivers, a board nailed across it and glass on the ground. Face on +z.',
    examine: [
      'A window with a hole in it where the glass used to be, and one board nailed across it with great optimism.',
      'Saying: a broken pane is the house letting the weather in to meet the family.',
      'Tip: the glass on the ground is not for collecting. It collects you.',
      'Joke: the agent said it lets in the air. It lets in a good deal more than the air.',
    ],
    parts: brokenPaneParts,
  },
  {
    id: 'croft-mended-pane', name: 'Croft Mended Pane', category: 'prop', uses: ['place'],
    tags: ['window', 'pane', 'mended', 'glass', 'croft', 'farmhouse', 'tidy', 'gta', 'wild'], emoji: [],
    about: 'Gnome Theft Auto: a new window pane to stand on the face of a 1.4 x 1.1 window centred at y = 1.9: clean glass in a white cross-barred frame. Face on +z.',
    examine: [
      'A clean new pane in a white frame, so clear a bird has already tried to fly through it.',
      'Saying: a mended window is a house that has started to look at the view again.',
      'Tip: it is still wet putty. Please admire it from a metre away.',
      'Joke: it is the only part of the farmhouse that has been replaced and the only part that squeaks.',
    ],
    parts: mendedPaneParts,
  },
];
