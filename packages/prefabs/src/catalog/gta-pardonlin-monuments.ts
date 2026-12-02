// Gnome Theft Auto: Pardonlin, the roundabout monuments (the Hatwheel's bronze hat, Place du Pot's empty plinth) (FX10, docs/roadmaps/gta-batch-3/review/fix/FX10/).
import type { Part, PrefabDef } from '../types';

const DEG = Math.PI / 180;
const BRONZE = 0xb38a3c;
const BRONZE_DARK = 0x8a6a2c;
const VERDIGRIS = 0x4f9c86;
const VERDIGRIS_DARK = 0x3d7f6d;

/** A stone plinth standing on y = 0: base, shaft, moulding, cornice and cap. `w` is the cornice width, `h` the total height. */
const plinthParts = (w: number, h: number, shaft: number): Part[] => {
  const base = 0.3, cornice = 0.14, cap = 0.06, moulding = 0.1;
  const shaftH = h - base - cornice - cap - moulding;
  const y0 = base;
  return [
    { s: 'box', d: [w + 0.2, base, w + 0.2], at: [0, base / 2, 0], c: 'stone-dark' },                         // plinth foot
    { s: 'box', d: [w + 0.05, 0.05, w + 0.05], at: [0, base + 0.02, 0], c: 'stone' },                          // foot step
    { s: 'box', d: [shaft, shaftH, shaft], at: [0, y0 + shaftH / 2, 0], c: 'stone' },                          // shaft
    { s: 'box', d: [shaft + 0.16, moulding, shaft + 0.16], at: [0, y0 + shaftH + moulding / 2, 0], c: 'chalk' }, // moulding
    { s: 'box', d: [w, cornice, w], at: [0, y0 + shaftH + moulding + cornice / 2, 0], c: 'stone' },             // cornice
    { s: 'box', d: [w - 0.14, cap, w - 0.14], at: [0, h - cap / 2, 0], c: 'chalk' },                           // cap
  ];
};

// ---- The bent bronze gnome hat on its plinth --------------------------------------------------------------------------
const hatMonumentParts = (): Part[] => {
  const w = 2.4, plinthH = 1.6, shaft = 2.0;
  const parts = plinthParts(w, plinthH, shaft);
  // Front panel, a brass plate and a little stone festoon on the plinth.
  parts.push({ s: 'box', d: [1.3, 0.5, 0.04], at: [0, 0.78, shaft / 2 + 0.02], c: 'stone-dark' });
  parts.push({ s: 'box', d: [1.2, 0.4, 0.03], at: [0, 0.78, shaft / 2 + 0.055], c: 'brass', name: 'plaque-face' });
  for (const sx of [-1, 1]) parts.push({ s: 'ball', d: [0.06], at: [sx * 0.55, 0.78, shaft / 2 + 0.09], c: 'gold', seg: 6 });
  // The brim: verdigris underneath where the rain runs, bronze on top.
  parts.push({ s: 'cyl', d: [1.92, 1.98, 0.1], at: [0, plinthH + 0.07, 0], c: VERDIGRIS, seg: 24 });
  parts.push({ s: 'cyl', d: [1.55, 1.92, 0.14], at: [0, plinthH + 0.19, 0], c: BRONZE, seg: 24 });
  parts.push({ s: 'ring', d: [1.98, 0.06], at: [0, plinthH + 0.08, 0], rot: [90, 0, 0], c: VERDIGRIS_DARK, seg: 24 });
  // The crown: stacked, tapering cylinders, each leaning a little more to the side (+x), so the tip flops over in profile.
  const lean = [0, 4, 14, 32, 58];
  const radii = [1.4, 1.1, 0.82, 0.54, 0.3, 0.05];
  const len = 0.92;
  let y = plinthH + 0.26, x = 0;
  lean.forEach((a, i) => {
    const dy = Math.cos(a * DEG) * len, dx = Math.sin(a * DEG) * len;
    parts.push({
      s: 'cyl', d: [radii[i + 1], radii[i], len], at: [x + dx / 2, y + dy / 2, 0], rot: [0, 0, -a],
      c: i % 2 ? BRONZE_DARK : BRONZE, seg: 16,
    });
    y += dy; x += dx;
    if (i < lean.length - 1) parts.push({ s: 'ball', d: [radii[i + 1] + 0.012], at: [x, y, 0], c: BRONZE, seg: 14 });
  });
  parts.push({ s: 'ball', d: [0.11], at: [x + 0.03, y + 0.02, 0], c: 'brass', seg: 8 });                   // polished tip
  // A hat band round the foot of the crown, with a buckle, and verdigris streaks down the front.
  parts.push({ s: 'cyl', d: [1.4, 1.46, 0.24], at: [0, plinthH + 0.42, 0], c: BRONZE_DARK, seg: 24 });
  parts.push({ s: 'box', d: [0.42, 0.34, 0.06], at: [0, plinthH + 0.42, 1.46], c: 'brass' });
  parts.push({ s: 'box', d: [0.24, 0.18, 0.07], at: [0, plinthH + 0.42, 1.485], c: BRONZE_DARK });
  for (const sx of [-0.8, -0.3, 0.25, 0.7]) {
    parts.push({ s: 'box', d: [0.12, 0.55, 0.05], at: [sx, plinthH + 0.84, 1.25 - Math.abs(sx) * 0.12], rot: [-16, 0, 0], c: VERDIGRIS });
  }
  return parts;
};

// ---- The empty plinth: a pale square where a pot once stood ---------------------------------------------------------
const emptyPlinthParts = (): Part[] => {
  const w = 2.0, h = 1.4, shaft = 1.7;
  const parts = plinthParts(w, h, shaft);
  parts.push({ s: 'box', d: [1.1, 0.016, 1.1], at: [0, h + 0.008, 0], c: 'chalk' });                          // the pale square
  parts.push({ s: 'ring', d: [0.46, 0.02], at: [0, h + 0.022, 0], rot: [90, 0, 0], c: 'sand', seg: 14 });     // a ring of old pot-rim
  parts.push({ s: 'ball', d: [0.05], at: [0.55, h + 0.04, 0.4], scale: [1.3, 0.5, 1], c: 'terracotta', seg: 5 }); // crumbs of a pot
  parts.push({ s: 'ball', d: [0.04], at: [-0.38, h + 0.035, -0.5], scale: [1.2, 0.5, 1], c: 'terracotta', seg: 5 });
  parts.push({ s: 'box', d: [1.1, 0.5, 0.04], at: [0, 0.78, shaft / 2 + 0.02], c: 'stone-dark' });             // plaque surround
  parts.push({ s: 'box', d: [1.0, 0.4, 0.03], at: [0, 0.78, shaft / 2 + 0.055], c: 'brass', name: 'plaque-face' });
  for (const sx of [-1, 1]) parts.push({ s: 'ball', d: [0.05], at: [sx * 0.47, 0.78, shaft / 2 + 0.09], c: 'gold', seg: 6 });
  return parts;
};

export const GTA_PARDONLIN_MONUMENTS: readonly PrefabDef[] = [
  {
    id: 'pl-bronze-hat-monument', name: 'The Great Bronze Hat', category: 'prop', uses: ['place'],
    tags: ['monument', 'hat', 'bronze', 'plinth', 'statue', 'hatwheel', 'roundabout', 'pardonlin', 'verdigris', 'landmark'], emoji: [],
    footprint: { r: 2.1, h: 7 },
    about: 'The Hatwheel\'s monument: a giant bronze gnome hat, tip bent forward, on a 2.4 m stone plinth with a brass plate. About 6 m tall in all, front toward +z.',
    examine: [
      'A bronze gnome hat as tall as a bus stands on a stone plinth, its tip flopped forward and its brim gone green where the rain runs off.',
      'Saying: the hat is for whoever is not here. Everyone who passes tips an imaginary one to it, and it never tips back.',
      'Tip: drive round it as many times as you like. The sign says several laps are allowed, and nobody has ever said how many is several.',
      'Joke: it is the only hat in Pardonlin that has never been lost, because nobody has managed to lift it.',
      'The brass plate has been polished by hand so many times that the name is gone, and the polishing has become the name.',
    ],
    parts: hatMonumentParts(),
  },
  {
    id: 'pl-empty-plinth', name: 'The Empty Plinth', category: 'prop', uses: ['place'],
    tags: ['monument', 'plinth', 'pot', 'empty', 'place-du-pot', 'roundabout', 'pardonlin', 'plaque', 'landmark'], emoji: [],
    footprint: { r: 1.1, h: 1.4 },
    about: 'Place du Pot\'s monument: a stone plinth with a pale square on top where a pot once stood, and a small brass plate on the front. 1.4 m tall, front toward +z.',
    examine: [
      'A stone plinth with a pale square worn on its top and three crumbs of terracotta in the corners, and a brass plate on the front.',
      'Saying: the pot was taken for cleaning on a Tuesday. The cleaning has been booked, and Pardonlin is very patient about bookings.',
      'Tip: nobody climbs the plinth. A gnome who stands where the pot stood is asked, politely, to wait his turn.',
      'Joke: the plate says the pot is not included, which is the only part of the monument that is still accurate.',
      'In the corner of the pale square someone has left a small flower in a thimble, so that the pot has something to come back to.',
    ],
    parts: emptyPlinthParts(),
  },
];
