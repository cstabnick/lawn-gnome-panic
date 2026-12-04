// Gnome Theft Auto: the west's rooms (batch 3 review FX16): DJ Moleman's burrow, Loamdeep's tunnels, the Big Tent and
// Brassknock's tasting hall.
import type { Part, PrefabDef } from '../types';

// A leaning pile of seven records: black discs, each with a coloured paper label on top.
const RECORD_STACK: Part[] = [0, 1, 2, 3, 4, 5, 6].flatMap((i): Part[] => {
  const y = 0.006 + i * 0.022;
  const dx = [0.004, -0.006, 0.008, -0.002, 0.005, -0.007, 0.003][i];
  const dz = [-0.003, 0.005, -0.006, 0.002, 0.006, -0.004, 0.001][i];
  const tilt = i % 2 === 0 ? 1.2 : -1.5;
  const label = (['red', 'paper', 'green', 0xd9a21f, 'red', 'paper', 'green'] as const)[i];
  return [
    { s: 'cyl', d: [0.17, 0.17, 0.012], at: [dx, y, dz], rot: [0, 0, tilt], c: 'black', seg: 10 },
    { s: 'cyl', d: [0.07, 0.07, 0.004], at: [dx, y + 0.008, dz], rot: [0, 0, tilt], c: label, seg: 8 },
  ];
});

// Six brass arms on a central column, a candle and a warm flame at each arm end. Modelled standing on y = 0.
const CHANDELIER_ARMS: Part[] = [0, 1, 2, 3, 4, 5].flatMap((k): Part[] => {
  const a = (k * Math.PI) / 3;
  const ux = Math.cos(a);
  const uz = Math.sin(a);
  const deg = (-a * 180) / Math.PI;
  return [
    { s: 'cyl', d: [0.012, 0.012, 0.55], at: [0.275 * ux, 0.35, 0.275 * uz], rot: [0, deg, 90], c: 'brass', seg: 6 },
    { s: 'cyl', d: [0.025, 0.025, 0.1], at: [0.55 * ux, 0.412, 0.55 * uz], c: 'wool', seg: 8 },
    { s: 'ball', d: [0.022], at: [0.55 * ux, 0.49, 0.55 * uz], c: 'yellow', glow: true, seg: 6 },
  ];
});

// Two heavy drawn-back curtains, each three folds of oxblood cloth with a gold tie-back band.
const CURTAIN_FOLDS: Part[] = [-1, 1].flatMap((sx): Part[] => {
  const x = sx * 0.85;
  return [
    { s: 'box', d: [0.14, 1.98, 0.1], at: [x - 0.16, 0.99, 0], c: 'tint' },
    { s: 'box', d: [0.14, 1.98, 0.1], at: [x, 0.99, 0.03], c: 'tint' },
    { s: 'box', d: [0.14, 1.98, 0.1], at: [x + 0.16, 0.99, 0], c: 'tint' },
    { s: 'box', d: [0.5, 0.05, 0.04], at: [x, 1.0, 0.11], c: 'gold' },
  ];
});

// A stack of five cups, mouth down and slightly askew, each with a grey-green band.
const CUP_STACK: Part[] = [0, 1, 2, 3, 4].flatMap((i): Part[] => {
  const y = 0.042 + 0.06 * i;
  const dx = [0.006, -0.004, 0.008, -0.006, 0.003][i];
  const dz = [0.002, 0.005, -0.006, 0.004, -0.002][i];
  const tilt = [1.5, -2, 1, -1.5, 2][i];
  return [
    { s: 'cyl', d: [0.05, 0.05, 0.06], at: [dx, y, dz], rot: [0, 0, tilt], c: 'wool', seg: 10 },
    { s: 'cyl', d: [0.052, 0.052, 0.012], at: [dx, y, dz], rot: [0, 0, tilt], c: 0x7d8f7a, seg: 10 },
  ];
});

// Six pale and dark roots hanging from a clod, base at y = 0.9, tips down to y = 0 at the longest.
const ROOT_CONES: Part[] = (
  [
    [0, 0, 0.9, 0xd8c8a0],
    [0.1, 0.05, 0.6, 0xa08a60],
    [-0.09, 0.07, 0.75, 0xd8c8a0],
    [0.05, -0.1, 0.45, 0xa08a60],
    [-0.1, -0.06, 0.3, 0xd8c8a0],
    [0.14, -0.02, 0.7, 0xd8c8a0],
  ] as const
).map(([x, z, len, c]): Part => ({ s: 'cone', d: [0.035, len], at: [x, 0.9 - len / 2, z], rot: [180, 0, 0], c, seg: 6 }));

export const GTA_WEST_ROOMS: PrefabDef[] = [
  {
    id: 'record-stack', name: 'Stack of Records', category: 'prop', uses: ['place'],
    tags: ['record', 'records', 'vinyl', 'disc', 'discs', 'stack', 'label', 'music', 'burrow', 'gta'], emoji: [],
    about: 'Gnome Theft Auto: a leaning pile of seven black discs, each with a coloured paper label, about 0.34 across and 0.15 tall. Stands on y = 0.',
    examine: [
      'A leaning pile of black discs, each with a paper label, stacked as if someone was in a hurry to hear the next one.',
      'Gnome saying: the bottom disc is the oldest and the top disc is the one everybody is humming, and nobody knows the words.',
      'Tip: lift the whole stack from the sides, because the top discs slide off in a dramatic and unforgiving way.',
      'Joke: the labels are red, cream, green and mustard, which the gnomes find very bold for something that only goes round.',
      'A thin paper sleeve has been left under the bottom disc, with a note reading: please return the music to the top of the pile.',
    ],
    parts: RECORD_STACK,
  },
  {
    id: 'supper-cloche', name: 'Supper Cloche', category: 'prop', uses: ['place'],
    tags: ['cloche', 'dome', 'glass', 'plate', 'supper', 'food', 'cover', 'dinner', 'burrow', 'gta'], emoji: [],
    about: 'Gnome Theft Auto: a white plate under a pale glass dome with a small knob on top, a brown supper visible under it; about 0.23 m tall.',
    examine: [
      'A glass dome over a white plate, bright and cool like a small moon, with a brown supper waiting underneath it.',
      'Planting saying: never lift the dome until the supper is ready, or the supper will lift itself out of pure impatience.',
      'Tip: the knob on top is for lifting, and the gnomes have been lifting it for three hundred years without once looking under.',
      'Joke: the dome keeps the supper warm and the flies cold, and the gnomes have never quite worked out which one is the point.',
      'A small brown blob sits under the glass, which may be stew, or may be a very patient root, and nobody has asked it.',
    ],
    parts: [
      { s: 'cyl', d: [0.15, 0.15, 0.02], at: [0, 0.01, 0], c: 'white', seg: 10 },
      { s: 'ball', d: [0.07], at: [0, 0.04, 0], scale: [1, 0.5, 1], c: 0x7a4a2a, seg: 8 },
      { s: 'ball', d: [0.14], at: [0, 0.111, 0], scale: [1, 0.65, 1], c: 0xeaf6fb, alpha: 0.6, glow: false, seg: 10 },
      { s: 'ball', d: [0.018], at: [0, 0.212, 0], c: 'brass', seg: 6 },
    ],
  },
  {
    id: 'chandelier', name: 'Chandelier', category: 'prop', uses: ['place'],
    tags: ['chandelier', 'candelabra', 'candles', 'brass', 'light', 'lamp', 'arms', 'hall', 'gta'], emoji: [],
    about: 'Gnome Theft Auto: a brass chandelier with six arms, a candle and a warm flame on each, about 1.1 m wide, modelled standing on y = 0; the game lifts it to hang from the ceiling.',
    examine: [
      'A brass branch of six arms on a tall column, each arm holding a cream candle with a warm flame, all very proud of themselves.',
      'Charter saying: a light that hangs from the roof is looked up to, and a light on the floor is only stepped over by the careless.',
      'Tip: the chain is only a stub here, because the real chandelier hangs from the ceiling and needs a good strong hook.',
      'Joke: six candles at once is the gnome idea of a feast, and the Flock says it is merely six times as much wax to drip.',
      'One arm is a little bent, and the gnomes say the chandelier has been leaning towards a pair of very interested moles.',
    ],
    parts: [
      { s: 'cyl', d: [0.03, 0.03, 0.9], at: [0, 0.45, 0], c: 'brass', seg: 8 },
      { s: 'ball', d: [0.04], at: [0, 0.35, 0], c: 'brass', seg: 8 },
      { s: 'cyl', d: [0.008, 0.008, 0.12], at: [0, 0.96, 0], c: 'iron-dark', seg: 6 },
      ...CHANDELIER_ARMS,
    ],
  },
  {
    id: 'window-curtains', name: 'Window Curtains', category: 'prop', uses: ['place'],
    tags: ['curtain', 'curtains', 'window', 'drape', 'drapes', 'rod', 'tie', 'velvet', 'oxblood', 'gta'], emoji: [],
    tint: 0x6e1e2a,
    about: 'Gnome Theft Auto: a pair of heavy drawn-back curtains on a brass rod, 2.2 m wide and 2 m tall, tied back with gold bands. Curtain cloth is tint (default oxblood); lowest point y = 0.',
    examine: [
      'A pair of heavy oxblood curtains, drawn back and tied with gold, so that the window can see the whole yard at once.',
      'Gnome saying: a curtain drawn is a secret kept, and a curtain drawn back is a secret shared with the neighbours.',
      'Tip: the bands are gold, but only brass under the gilt, so do not hang your hat on them however tempting the hook looks.',
      'Joke: the curtains are so thick that the gnomes have used them to keep out the draught, the rain and one very nosy snail.',
      'The rod is straight and the curtains are not, which the gnomes find a fair summary of most of the Flock\'s decorating.',
    ],
    parts: [
      { s: 'cyl', d: [0.02, 0.02, 2.2], at: [0, 2.0, 0], rot: [0, 0, 90], c: 'brass', seg: 6 },
      ...CURTAIN_FOLDS,
    ],
  },
  {
    id: 'dust-sheet-chair', name: 'Dust-Sheeted Armchair', category: 'prop', uses: ['place'],
    tags: ['chair', 'armchair', 'sheet', 'dust', 'cover', 'furniture', 'cloth', 'seat', 'burrow', 'gta'], emoji: [],
    about: 'Gnome Theft Auto: an armchair shape under a white dust sheet, hem to the floor, two wooden feet peeping out at the front; about 0.8 m tall and 0.8 m wide.',
    examine: [
      'A lumpy armchair shape under a white sheet, its hem brushing the floor, with two wooden feet poking out at the front.',
      'Planting saying: a sheet over a chair means the house is sleeping, and the house will wake when somebody pulls the sheet.',
      'Tip: the chair is only sheeted, not gone, so lift the hem gently and you may find a supper, a spider and an argument.',
      'Joke: the moles say the chair is a fine piece of furniture, and the gnomes say it has been napping under that sheet for forty years.',
      'A small dent in the sheet shows where someone sat down, got up in a hurry, and never came back to finish the sentence.',
    ],
    parts: [
      { s: 'box', d: [0.8, 0.31, 0.7], at: [0, 0.205, 0], c: 0xe9e4d8 },
      { s: 'box', d: [0.62, 0.2, 0.56], at: [0, 0.46, 0.02], c: 0xe9e4d8 },
      { s: 'box', d: [0.62, 0.4, 0.18], at: [0, 0.56, -0.21], c: 0xe9e4d8 },
      { s: 'ball', d: [0.2], at: [0, 0.72, -0.21], scale: [1.55, 0.5, 0.9], c: 0xe9e4d8, seg: 8 },
      { s: 'box', d: [0.14, 0.26, 0.56], at: [0.34, 0.49, 0], c: 0xe9e4d8, mirror: true },
      { s: 'cyl', d: [0.03, 0.025, 0.1], at: [0.27, 0.05, 0.33], c: 'wood-dark', seg: 6, mirror: true },
    ],
  },
  {
    id: 'reed-mat', name: 'Reed Mat', category: 'prop', uses: ['place'],
    tags: ['mat', 'reed', 'rug', 'woven', 'round', 'straw', 'doormat', 'floor', 'burrow', 'gta'], emoji: [],
    about: 'Gnome Theft Auto: a flat round woven reed mat 1.3 m across and about 0.03 m high, with three darker rings of weave; lowest point y = 0.',
    examine: [
      'A round woven mat of straw-coloured reed, flat as a plate, with three rings of darker weave going inward to the middle.',
      'Charter saying: wipe your feet on the reed, then on the next reed, for the moles count every step taken in the house.',
      'Tip: the mat is light and dry, which makes it a fine seat for a picnic and a poor shield against a sudden shower.',
      'Joke: the weave is so even that the gnomes say it must have been done by a mole with very small and very patient paws.',
      'Someone has written in the middle of the weave, in neat clay: round and round we go, and nobody stays for long.',
    ],
    parts: [
      { s: 'cyl', d: [0.65, 0.65, 0.02], at: [0, 0.01, 0], c: 'straw', seg: 16 },
      { s: 'ring', d: [0.45, 0.01], at: [0, 0.02, 0], rot: [90, 0, 0], c: 'wood-light', seg: 16 },
      { s: 'ring', d: [0.3, 0.01], at: [0, 0.02, 0], rot: [90, 0, 0], c: 'wood-light', seg: 14 },
      { s: 'ring', d: [0.15, 0.01], at: [0, 0.02, 0], rot: [90, 0, 0], c: 'wood-light', seg: 10 },
    ],
  },
  {
    id: 'woven-runner', name: 'Woven Runner', category: 'prop', uses: ['place'],
    tags: ['rug', 'runner', 'carpet', 'woven', 'stripe', 'tassel', 'floor', 'russet', 'burrow', 'gta'], emoji: [],
    tint: 0x8a4a2a,
    about: 'Gnome Theft Auto: a long flat woven rug runner 1.2 m wide and 2.6 m long with two cream stripes and tassels at each end; tint is the russet body colour; height under 0.04 m.',
    examine: [
      'A long russet rug with two cream stripes running its whole length and little tassels at each end, lying flat on the floor.',
      'Planting saying: walk the runner heel to toe and the house will know you have come in, and it will count your steps.',
      'Tip: the tassels are to be counted, not pulled, because the moles keep score and a pulled tassel costs a whole biscuit.',
      'Joke: the runner is only two stripes wide in the gnome sense, which is quite wide enough to trip a visitor twice.',
      'The russet dye is made from a bark the gnomes will not name, and the cream is spun from the moles\' own winter wool.',
    ],
    parts: [
      { s: 'box', d: [1.2, 0.02, 2.6], at: [0, 0.01, 0], c: 'tint' },
      { s: 'box', d: [0.07, 0.006, 2.5], at: [-0.35, 0.023, 0], c: 'wool' },
      { s: 'box', d: [0.07, 0.006, 2.5], at: [0.35, 0.023, 0], c: 'wool' },
      { s: 'box', d: [0.06, 0.01, 0.12], at: [-0.3, 0.005, 1.38], c: 'wool' },
      { s: 'box', d: [0.06, 0.01, 0.12], at: [0, 0.005, 1.38], c: 'wool' },
      { s: 'box', d: [0.06, 0.01, 0.12], at: [0.3, 0.005, 1.38], c: 'wool' },
      { s: 'box', d: [0.06, 0.01, 0.12], at: [-0.3, 0.005, -1.38], c: 'wool' },
      { s: 'box', d: [0.06, 0.01, 0.12], at: [0, 0.005, -1.38], c: 'wool' },
      { s: 'box', d: [0.06, 0.01, 0.12], at: [0.3, 0.005, -1.38], c: 'wool' },
    ],
  },
  {
    id: 'timber-prop-arch', name: 'Timber Prop Arch', category: 'prop', uses: ['place'],
    tags: ['arch', 'timber', 'prop', 'post', 'beam', 'mine', 'tunnel', 'wood', 'brace', 'loamdeep', 'gta'], emoji: [],
    about: 'Gnome Theft Auto: a mine-style timber arch, two posts 2.6 m apart under a cross beam with two corner braces; scaled to 2.9 m wide and 2.9 m tall so the largest side stays under 3.',
    examine: [
      'Two weathered timber posts and a cross beam make a mine-mouth arch, braced in the top corners and dark with age and damp.',
      'Mole saying: a good prop holds up the roof, a better prop does not ask where the roof is going, and the best one is never seen.',
      'Tip: keep the braces in mind when you duck through, because the beam is lower than it looks and the moles like it that way.',
      'Joke: the posts were cut from one very long tree, which the gnomes say was the tallest tree that ever lost an argument.',
      'Someone has carved a tiny face on the left post, and the face is worried about the roof, which is the mole way of wishing good luck.',
    ],
    parts: [
      { s: 'box', d: [0.137, 2.736, 0.137], at: [-1.292, 1.368, 0], c: 'wood-dark' },
      { s: 'box', d: [0.137, 2.736, 0.137], at: [1.292, 1.368, 0], c: 'wood-dark' },
      { s: 'box', d: [2.888, 0.167, 0.167], at: [0, 2.81, 0], c: 'wood' },
      { s: 'box', d: [0.42, 0.05, 0.05], at: [1.13, 2.5, 0], rot: [0, 0, -45], c: 'wood-dark', mirror: true },
    ],
  },
  {
    id: 'hanging-roots', name: 'Hanging Roots', category: 'prop', uses: ['place'],
    tags: ['root', 'roots', 'hanging', 'clod', 'earth', 'ceiling', 'tendril', 'pale', 'loamdeep', 'gta'], emoji: [],
    about: 'Gnome Theft Auto: a clod of dark earth with five or six pale and dark roots hanging down from it, tips reaching to y = 0 at the longest; about 0.9 m long. The game lifts it with y so the clod touches the ceiling.',
    examine: [
      'A cluster of pale roots hangs from a clod of dark earth, six of them, each a different length, and all pointing firmly down.',
      'Mole saying: the roots reach down for the water, and the water is always a little further than you think, which is the root\'s joke.',
      'Tip: stand clear when the clod is pushed, because the longest root has a habit of swinging back at the knees.',
      'Joke: the moles grow their roots upside down on purpose, so that gnomes will look up at them and feel suitably small.',
      'Something is tangled in the roots, a button and a bit of straw, and the moles say it is the hanging-on tradition of Loamdeep.',
    ],
    parts: [
      { s: 'ball', d: [0.14], at: [0, 0.9, 0], scale: [1, 0.5, 1], c: 0x4a3320, seg: 8 },
      ...ROOT_CONES,
    ],
  },
  {
    id: 'pink-ribbon-garland', name: 'Pink Ribbon Garland', category: 'prop', uses: ['place'],
    tags: ['ribbon', 'bow', 'garland', 'pole', 'reed', 'pink', 'offering', 'lady', 'tails', 'gta'], emoji: [],
    about: 'Gnome Theft Auto: a long hot-pink ribbon tied in a big bow on a 1.6 m reed pole, with two fluttering tails; an offering to the Lady, not decoration.',
    examine: [
      'A long pink ribbon tied in a big bow on a reed pole, the loops fat and the tails trailing and fluttering in the breeze.',
      'Gnome saying: pink is for the Lady only, and this ribbon is her offering, tied where she can see it and never anyone else\'s.',
      'Tip: do not touch the ribbon, not even to straighten a loop, because the Lady notices a bent bow from a long way off.',
      'Joke: the reed pole is straight, the bow is perfect, and the gnome who tied it is still looking for the nerve to say so.',
      'A small round knot sits at the centre of the bow, neatly tied in a way that suggests a careful gnome standing very, very still.',
    ],
    parts: [
      { s: 'cyl', d: [0.015, 0.015, 1.6], at: [0, 0.8, 0], c: 'straw', seg: 6 },
      { s: 'ball', d: [0.09], at: [-0.09, 1.56, 0], scale: [1.1, 0.7, 0.4], c: 0xf06aa0, seg: 8, mirror: true },
      { s: 'ball', d: [0.035], at: [0, 1.56, 0.03], c: 0xf06aa0, seg: 6 },
      { s: 'box', d: [0.07, 0.36, 0.01], at: [-0.05, 1.33, 0.03], rot: [0, 0, 10], c: 0xf06aa0 },
      { s: 'box', d: [0.07, 0.32, 0.01], at: [0.06, 1.36, 0.035], rot: [0, 0, -14], c: 0xf06aa0 },
    ],
  },
  {
    id: 'cup-stack', name: 'Stack of Teacups', category: 'prop', uses: ['place'],
    tags: ['cup', 'cups', 'teacup', 'saucer', 'stack', 'tea', 'china', 'crockery', 'burrow', 'gta'], emoji: [],
    about: 'Gnome Theft Auto: five small cream cups with grey-green bands, stacked mouth-down and slightly askew on a saucer; about 0.32 m tall.',
    examine: [
      'Five small cream cups stacked on a saucer, mouth down and slightly crooked, with a grey-green band round each one.',
      'Planting saying: a cup is only a bowl that has been asked to keep its opinions to itself, and it does, mostly.',
      'Tip: lift the stack from the saucer rather than the top cup, because the top cup is the one that wobbles and tips the rest.',
      'Joke: the gnomes stack their tea cups to show how many guests they have, and the stack has never once been finished.',
      'The grey-green band on each cup was painted by a very careful hand, and that hand has not been seen since the last tea.',
    ],
    parts: [
      { s: 'cyl', d: [0.13, 0.13, 0.012], at: [0, 0.006, 0], c: 'wool', seg: 10 },
      ...CUP_STACK,
    ],
  },
  {
    id: 'hat-stand-empty', name: 'Empty Hat Stand', category: 'prop', uses: ['place'],
    tags: ['hat', 'stand', 'rack', 'hooks', 'wood', 'empty', 'mole'], emoji: [],
    about: 'Gnome Theft Auto (FX16): a turned wooden hat stand on three feet, four brass hooks and a ball top, with no hats on it. About 1.6 tall.',
    examine: [
      'A turned wooden pole on three splayed feet, four brass hooks near the top, and not one hat on any of them.',
      'Saying of the burrows: a hook with no hat is a promise kept for later, and moles are very patient about later.',
      'Tip: hang a hat on it and it will be the first hat it has held in years. It may not know what to do.',
      'Joke: the stand is the tidiest thing in the room, because nothing has ever been put on it.',
      'One hook is rubbed bright, as if the same hat went on and off it a thousand times before it went elsewhere.',
    ],
    parts: [
      { s: 'box', d: [0.5, 0.04, 0.06], at: [0, 0.02, 0], c: 'wood-dark' },
      { s: 'box', d: [0.06, 0.04, 0.5], at: [0, 0.02, 0], c: 'wood-dark' },
      { s: 'cyl', d: [0.03, 0.04, 1.5], at: [0, 0.79, 0], c: 'wood', seg: 6 },
      { s: 'ball', d: [0.06], at: [0, 1.58, 0], c: 'wood-dark', seg: 8 },
      { s: 'cyl', d: [0.012, 0.012, 0.18], at: [0.08, 1.42, 0], rot: [0, 0, -55], c: 'brass', seg: 4 },
      { s: 'cyl', d: [0.012, 0.012, 0.18], at: [-0.08, 1.42, 0], rot: [0, 0, 55], c: 'brass', seg: 4 },
      { s: 'cyl', d: [0.012, 0.012, 0.18], at: [0, 1.38, 0.08], rot: [55, 0, 0], c: 'brass', seg: 4 },
      { s: 'cyl', d: [0.012, 0.012, 0.18], at: [0, 1.38, -0.08], rot: [-55, 0, 0], c: 'brass', seg: 4 },
    ],
  },
];
