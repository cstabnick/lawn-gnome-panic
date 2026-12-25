// Homeward Gnome pieces, set A: the waypost, the walk plank, the rope anchor stake and the flagstone path.
// Outdoor props a gnome builds or walks on. Worn and broken stages are driven by piece wear (see the README, "Damage stages").
import type { DamageStage, Part, PrefabDef } from '../types';

// A board glyph: a flat strip on the front of the waypost sign (z 0.068, the board's face is at z 0.06).
const glyph = (x: number, y: number, z: number, w: number, h: number, c: 'ink' | 'blue' | 'green' | 'dirt' | 'wood-dark', rot = 0): Part =>
  ({ s: 'box', d: [w, h, 0.012], at: [x, y, z], rot: [0, 0, rot], c, group: 'board' });

export const HOMEWARD_PIECES_A: PrefabDef[] = [
  {
    id: 'waypost', name: 'Waypost', category: 'prop', uses: ['place'],
    tags: ['waypost', 'signpost', 'sign', 'stake', 'flag', 'path', 'guide', 'board'], emoji: ['🪧'],
    tint: 'red', defaultMode: 'keep-going',
    about: 'A stake with a little hat-coloured flag and a sign board. The glyph on the board is the message; 8 modes, one per glyph.',
    examine: [
      'A stake with a flag on it, which is the whole idea of a waypost. The board carries a picture, since few gnomes read.',
      'Old saying: "Where the flag leans, the path is wet. Where the board is blank, ask the next gnome."',
      'Stand the stake deep. A shallow waypost goes wherever the wind goes, and so does the traveller.',
      'Each glyph has been painted over so many times it has a glaze of its own.',
      'The flag is the colour of whoever set it up. Nobody has ever moved one to a different colour and got away with it.',
    ],
    parts: [
      { s: 'cyl', d: [0.028, 0.034, 0.9], at: [0, 0.45, 0], c: 'wood', group: 'stake' },
      { s: 'ball', d: [0.03], at: [0, 0.92, 0], c: 'brass', group: 'stake' },
      { s: 'box', d: [0.14, 0.1, 0.01], at: [0.105, 0.86, 0], c: 'tint', group: 'flag' },
      { s: 'box', d: [0.3, 0.2, 0.02], at: [0, 0.6, 0.05], c: 'wood-light', group: 'board' },
    ],
    modes: {
      // index = the message: mud, good-path, rest, slippery, deep-water, go-left, go-right, keep-going
      'mud': [{ s: 'ball', d: [0.06], at: [0, 0.6, 0.068], scale: [1.3, 0.8, 0.3], c: 'dirt', group: 'board' }],
      'good-path': [
        glyph(-0.04, 0.58, 0.068, 0.1, 0.024, 'green', -40),
        glyph(0.03, 0.6, 0.068, 0.17, 0.024, 'green', 50),
      ],
      'rest': [
        glyph(0, 0.56, 0.068, 0.18, 0.02, 'ink'),
        glyph(0, 0.6, 0.068, 0.18, 0.02, 'ink'),
        glyph(0, 0.64, 0.068, 0.18, 0.02, 'ink'),
      ],
      'slippery': [
        glyph(0, 0.57, 0.068, 0.16, 0.016, 'ink', 12),
        glyph(0, 0.61, 0.068, 0.16, 0.016, 'ink', -12),
      ],
      'deep-water': [
        glyph(0, 0.56, 0.068, 0.18, 0.016, 'blue', 12),
        glyph(0, 0.6, 0.068, 0.18, 0.016, 'blue', -12),
        glyph(0, 0.64, 0.068, 0.18, 0.016, 'blue', 12),
      ],
      'go-left': [
        glyph(0.01, 0.6, 0.068, 0.16, 0.03, 'ink'),
        { s: 'cone', d: [0.05, 0.07], at: [-0.075, 0.6, 0.068], rot: [0, 0, 90], c: 'ink', group: 'board' },
      ],
      'go-right': [
        glyph(-0.01, 0.6, 0.068, 0.16, 0.03, 'ink'),
        { s: 'cone', d: [0.05, 0.07], at: [0.075, 0.6, 0.068], rot: [0, 0, -90], c: 'ink', group: 'board' },
      ],
      'keep-going': [
        glyph(0, 0.58, 0.068, 0.03, 0.12, 'ink'),
        { s: 'cone', d: [0.05, 0.07], at: [0, 0.685, 0.068], c: 'ink', group: 'board' },
      ],
    },
    damage: [
      {
        name: 'worn', darken: 0.25,
        morph: { flag: { rot: [0, 0, -25] } },
        add: [{ s: 'box', d: [0.02, 0.006, 0.1], at: [0.02, 0.5, 0.06], rot: [0, 0, 20], c: 'ink', group: 'board' }],
      },
      {
        name: 'broken', darken: 0.6, sink: 0.03,
        morph: {
          stake: { rot: [0, 0, 18], at: [-0.139, -0.022, 0] },
          board: { rot: [0, 0, 18], at: [-0.185, -0.029, 0] },
          flag: { rot: [0, 0, -10], at: [-0.271, -0.01, 0] },
        },
        add: [{ s: 'box', d: [0.34, 0.12, 0.05], at: [-0.185, 0.5, 0.06], rot: [0, 0, 18], c: 'dirt', group: 'board' }],
      },
    ],
  },
  {
    id: 'walk-plank', name: 'Walk Plank', category: 'prop', uses: ['place'],
    tags: ['plank', 'board', 'walkway', 'boardwalk', 'wood', 'bridge', 'path'], emoji: ['🪵'],
    about: 'One long board 2.4 m along z, with a knot and two nail heads at each end. Worn and broken stages.',
    examine: [
      'One board, two gnome-lengths long. Good for crossing a puddle or a disagreement.',
      'The knots are counted. Every knot is a year a tree did not fall on anybody.',
      'Nails at each end, bent over the back, so the board stays put when the creek comes up.',
      'Gnome law: a board across the water belongs to whoever is halfway over it.',
      'It is wet most of the year, and it still does not complain. Plank wood has no feelings, only grain.',
    ],
    parts: [
      { s: 'box', d: [0.35, 0.05, 2.4], at: [0, 0.025, 0], c: 'wood', name: 'board' },
      { s: 'ball', d: [0.03], at: [0, 0.05, -1.05], scale: [1, 0.5, 1], c: 'wood-dark', group: 'end-north' },
      { s: 'cyl', d: [0.012, 0.012, 0.008], at: [0.1, 0.054, -1.12], c: 'iron-dark', group: 'end-north', mirror: true },
      { s: 'ball', d: [0.03], at: [0, 0.05, 1.05], scale: [1, 0.5, 1], c: 'wood-dark', group: 'end-south' },
      { s: 'cyl', d: [0.012, 0.012, 0.008], at: [0.1, 0.054, 1.12], c: 'iron-dark', group: 'end-south', mirror: true },
    ],
    damage: [
      {
        name: 'worn', darken: 0.25,
        add: [{ s: 'box', d: [0.018, 0.006, 0.4], at: [0.04, 0.0535, -0.3], rot: [0, 10, 0], c: 'ink' }],
      },
      {
        name: 'broken', darken: 0.6, sink: 0.02,
        hide: ['end-south'],
        add: [{ s: 'box', d: [0.02, 0.006, 0.5], at: [-0.05, 0.0535, 0.9], rot: [0, -8, 0], c: 'ink' }],
      },
    ],
  },
  {
    id: 'rope-anchor-stake', name: 'Rope Anchor Stake', category: 'prop', uses: ['place'],
    tags: ['stake', 'rope', 'anchor', 'peg', 'line', 'wood', 'knot'], emoji: ['🪢'],
    about: 'A 0.5 m wooden stake with rope wrapped and knotted round its head. Anchors a rope line or a rope bridge.',
    examine: [
      'A stake with rope wound round its head three times. The rope is older than the stake and has opinions about it.',
      'Gnome saying: "Tie the knot twice, and tie it to something that is not you."',
      'Pull the stake before you pull the rope. The stake does not care, but the rope takes it personally.',
      'The knot is a gnome knot. Tall Ones would not know it, which is why it holds.',
      'Some gnomes hang their hats on these. The hats do not stay, but the rope does.',
    ],
    parts: [
      { s: 'cyl', d: [0.035, 0.04, 0.5], at: [0, 0.25, 0], c: 'wood', name: 'stake' },
      { s: 'ring', d: [0.042, 0.011], at: [0, 0.38, 0], rot: [90, 0, 0], c: 'burlap', group: 'rope' },
      { s: 'ring', d: [0.042, 0.011], at: [0, 0.42, 0], rot: [90, 0, 0], c: 'burlap', group: 'rope' },
      { s: 'ring', d: [0.042, 0.011], at: [0, 0.46, 0], rot: [90, 0, 0], c: 'burlap', group: 'rope' },
      { s: 'ball', d: [0.025], at: [0.045, 0.44, 0], c: 'burlap', group: 'rope' },
    ],
    damage: [
      {
        name: 'worn', darken: 0.25,
        add: [{ s: 'cyl', d: [0.008, 0.008, 0.12], at: [0.05, 0.34, 0.02], rot: [0, 0, 8], c: 'burlap', group: 'rope' }],
      },
      {
        name: 'broken', darken: 0.6, sink: 0.02,
        morph: { stake: { rot: [0, 0, 8] } },
        hide: ['rope'],
        add: [{ s: 'ring', d: [0.05, 0.012], at: [0, 0.012, 0], rot: [90, 0, 0], c: 'burlap' }],
      },
    ],
  },
  {
    id: 'flagstone-path', name: 'Flagstone Path', category: 'prop', uses: ['place'],
    tags: ['path', 'flagstone', 'stone', 'stepping', 'road', 'walkway'], emoji: ['🪨'],
    about: 'Three flat stones in a 2 m strip along z, under 0.05 m tall. Lays a dry path over soft ground.',
    examine: [
      'Three flat stones, each one heavier than a gnome and flatter than a gnome\'s opinion of the weather.',
      'Walk on the stones and keep your boots dry. Walk between them and the mud keeps your boots.',
      'Gnome saying: "The stone that rocks is the stone you should not have stepped on."',
      'They were not laid by gnomes. Gnomes have never been that square.',
      'Each stone has a tiny hollow in the middle where a rain drop waits for someone to step on it.',
    ],
    parts: [
      { s: 'cyl', d: [0.3, 0.3, 0.04], at: [0, 0.02, -0.68], c: 'stone', seg: 7, name: 'stone-a' },
      { s: 'cyl', d: [0.3, 0.3, 0.04], at: [0, 0.02, 0], c: 'stone-dark', seg: 7, name: 'stone-b' },
      { s: 'cyl', d: [0.3, 0.3, 0.04], at: [0, 0.02, 0.68], c: 'stone', seg: 7, name: 'stone-c' },
    ],
  },
];
