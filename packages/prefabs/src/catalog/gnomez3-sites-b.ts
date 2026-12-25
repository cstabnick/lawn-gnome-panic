// GnomeZ 3 key-site prefabs, part b (E9): the Mast, the Fence Gate and the Grey Garden. Units: 1 = one gnome height.
// These are Tall-scale scenery: the game renders 1 unit as 1.7 m, so a 60-unit mast stands about 100 m tall.
// Sizes (width x depth x height) are a contract with games/gnomez-3/src/sites/layout.ts. Only the Mast tower, hut,
// the gate, the gateposts and the still are solid. `lit` names the glowing part of the tower, the lamp and the still.
import type { Part, PrefabDef, Vec3 } from '../types';

const SOUR = 0x8a9a6a;
const SOUR_DARK = 0x5f6e48;
const CONC = 0xa8a69e;
const CONC_DARK = 0x8a8880;
const TIN = 0x9ba3a3;
const TIN_DARK = 0x8a9494;
const GREY_WOOD = 0x8d8d86;
const GREY_WOOD_D = 0x6c6c66;
const GREY_SOIL = 0x5b5b53;
const MOSS_GREY = 0x737a6c;
const ASH = 0x4a4a46;
const COLD = 0xcfe9ff;

type C = Part['c'];

/** A box standing on `y0`. */
const bx = (w: number, h: number, d: number, x: number, y0: number, z: number, c: C, rot?: Vec3): Part =>
  ({ s: 'box', d: [w, h, d], at: [x, y0 + h / 2, z], c, ...(rot ? { rot } : {}) });
/** A cylinder standing on `y0`. */
const cy = (rt: number, rb: number, h: number, x: number, y0: number, z: number, c: C, seg = 8, rot?: Vec3): Part =>
  ({ s: 'cyl', d: [rt, rb, h], at: [x, y0 + h / 2, z], c, seg, ...(rot ? { rot } : {}) });
/** A cone standing on `y0`. */
const cn = (r: number, h: number, x: number, y0: number, z: number, c: C, seg = 5, rot?: Vec3): Part =>
  ({ s: 'cone', d: [r, h], at: [x, y0 + h / 2, z], c, seg, ...(rot ? { rot } : {}) });
/** A thin cylinder running from point a to point b (guy wire, brace, string, stake). */
function wire(a: Vec3, b: Vec3, r: number, c: C, seg = 4): Part {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  const rx = Math.atan2(dz / len, dy / len) * 180 / Math.PI;
  const rz = -Math.asin(dx / len) * 180 / Math.PI;
  return { s: 'cyl', d: [r, r, len], at: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], rot: [rx, 0, rz], c, seg };
}
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}
/** Sourgrass tufts scattered over a disc or a rectangle. */
function tufts(n: number, seed: number, place: (u: number, v: number) => [number, number], y0: number, hMin: number, hMax: number): Part[] {
  const r = rng(seed);
  const out: Part[] = [];
  for (let i = 0; i < n; i++) {
    const [x, z] = place(r(), r());
    const h = hMin + r() * (hMax - hMin);
    out.push(cn(0.28, h, x, y0, z, i % 2 ? SOUR : SOUR_DARK, 5, [(r() - 0.5) * 16, 0, (r() - 0.5) * 16]));
    out.push(cn(0.2, h * 0.8, x + 0.25, y0, z - 0.1, i % 2 ? SOUR_DARK : SOUR, 5, [0, 0, -14]));
  }
  return out;
}
const disc = (R: number) => (u: number, v: number): [number, number] => {
  const rr = R * Math.sqrt(u), t = v * Math.PI * 2;
  return [rr * Math.sin(t), rr * Math.cos(t)];
};
const rect = (W: number, D: number) => (u: number, v: number): [number, number] => [(u - 0.5) * W, (v - 0.5) * D];

const SITE_TAGS = ['site', 'tall', 'gnomez3'];

// ---------------------------------------------------------------- the Mast

function towerParts(): Part[] {
  const out: Part[] = [];
  const hw = (y: number) => 2.6 - 1.6 * (y / 58);
  const corners: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [sx, sz] of corners) {
    out.push(wire([sx * hw(0), 0, sz * hw(0)], [sx * hw(58), 58, sz * hw(58)], 0.2, 'iron', 5));
    out.push(bx(1, 0.6, 1, sx * hw(0), 0, sz * hw(0), CONC));
  }
  const lv = [0.8, 8, 16, 24, 32, 40, 48, 56];
  lv.forEach((y, i) => {
    for (let k = 0; k < 4; k++) {
      const [ax, az] = corners[k], [cx, cz] = corners[(k + 1) % 4];
      out.push(wire([ax * hw(y), y, az * hw(y)], [cx * hw(y), y, cz * hw(y)], 0.1, 'iron-dark'));
      if (i < lv.length - 1) {
        const y2 = lv[i + 1];
        const [p, q] = i % 2 === 0 ? [[ax, az], [cx, cz]] : [[cx, cz], [ax, az]];
        out.push(wire([p[0] * hw(y), y, p[1] * hw(y)], [q[0] * hw(y2), y2, q[1] * hw(y2)], 0.09, 'rust'));
      }
    }
  });
  // platform, rails, ladder
  out.push(bx(4.4, 0.25, 4.4, 0, 48, 0, 'iron-dark'));
  for (const [x, z, w, d] of [[0, 2.1, 4.4, 0.1], [0, -2.1, 4.4, 0.1], [2.1, 0, 0.1, 4.4], [-2.1, 0, 0.1, 4.4]] as const) {
    out.push(bx(w, 0.12, d, x, 49.1, z, 'iron'));
    out.push(bx(w, 0.12, d, x, 48.6, z, 'iron'));
  }
  out.push(wire([0, 0.2, 2.1], [0, 48, 2.1], 0.06, 'rust'));
  // aerials on the platform and the mast top, and the red lamp
  out.push(bx(4.2, 0.16, 0.16, 0, 52, 0, 'steel'));
  out.push(bx(0.16, 0.16, 4, 0, 54, 0, 'steel'));
  out.push(wire([1.8, 48, 1.8], [1.8, 53.5, 1.8], 0.05, 'steel'));
  out.push(cy(0.1, 0.22, 4.4, 0, 54.5, 0, 'iron', 6));
  out.push(cy(0.14, 0.14, 0.4, 0, 58.9, 0, 'iron-dark', 6));
  out.push({ s: 'ball', d: [0.45], at: [0, 59.4, 0], c: 'red', glow: true, name: 'lit', seg: 8 });
  return out;
}

function dishParts(): Part[] {
  const out: Part[] = [];
  // the bowl: a wide cylinder squashed to 6 high, facing +z (rot x 90 sends the top to +z)
  out.push({ s: 'cyl', d: [5, 0.8, 1.7], at: [0, 41, 2.8], rot: [90, 0, 0], scale: [1, 1, 0.6], c: 'chalk', seg: 14 });
  out.push({ s: 'cyl', d: [4.3, 4.3, 0.2], at: [0, 41, 3.55], rot: [90, 0, 0], scale: [1, 1, 0.6], c: 0xb8b8b0, seg: 14 });
  out.push(wire([0, 41, -4.6], [0, 41, 4.4], 0.14, 'iron', 6));           // boom through the mast
  out.push(bx(1.2, 0.9, 1.2, 0, 40.55, -4.4, 'iron-dark'));               // counterweight
  out.push(bx(0.4, 2.4, 0.4, 0, 39.8, 1.9, 'iron'));                      // mount arm
  out.push(wire([0, 41, 4.6], [-2.2, 43.4, 3.4], 0.07, 'iron-dark'));     // feed horn stays
  out.push(wire([0, 41, 4.6], [2.2, 43.4, 3.4], 0.07, 'iron-dark'));
  out.push(wire([0, 41, 4.6], [0, 38.7, 3.4], 0.07, 'iron-dark'));
  out.push(cn(0.4, 0.6, 0, 40.7, 4.9, 'steel', 6, [90, 0, 0]));
  return out;
}

function hutParts(): Part[] {
  return [
    bx(7.8, 0.3, 7.8, 0, 0, 0, CONC_DARK),
    bx(7.4, 4.3, 7.4, 0, 0.3, 0, CONC),
    bx(7.9, 0.4, 7.9, 0, 4.6, 0, CONC_DARK),
    bx(1.8, 3.2, 0.2, 0, 0.3, 3.75, 'iron-dark'),                        // the door, on +z
    bx(0.2, 0.2, 0.15, 0.6, 1.8, 3.9, 'brass'),
    bx(2.4, 0.2, 1.4, 0, 0.3, 4.0 - 0.1, CONC_DARK),                     // step
    bx(0.15, 1.2, 1.6, 3.75, 2.4, -1.4, 'iron'),                         // vent, louvred, on the side
    bx(0.12, 0.08, 1.4, 3.85, 2.8, -1.4, 'iron-dark'), bx(0.12, 0.08, 1.4, 3.85, 3.1, -1.4, 'iron-dark'), bx(0.12, 0.08, 1.4, 3.85, 3.4, -1.4, 'iron-dark'),
    cy(0.35, 0.35, 0.4, -2.2, 4.4, -2, 'iron', 8),                       // roof vent pipe
    { s: 'cyl', d: [0.55, 0.55, 0.12], at: [-2.2, 4.84, -2], c: 'iron-dark', seg: 8 },
    bx(0.3, 3.5, 0.3, 3.0, 0.9, 3.7, 'iron-dark'),                       // cable conduit
  ];
}

function staysParts(): Part[] {
  const out: Part[] = [];
  const top: Vec3 = [0, 29.4, 0];
  for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    const ax = sx * 13, az = sz * 13;
    out.push(wire(top, [ax, 0.9, az], 0.09, 'steel'));
    out.push(wire([sx * 6.5, 15.1, sz * 6.5], [sx * 6.9, 14.5, sz * 6.9], 0.2, 'rust', 5)); // turnbuckle
    out.push(bx(1.6, 0.9, 1.6, ax, 0, az, CONC_DARK));
    out.push({ s: 'ring', d: [0.35, 0.09], at: [ax, 1.3, az], c: 'iron', seg: 6 });
  }
  out.push({ s: 'ball', d: [0.5], at: [0, 29.4, 0], c: 'iron', seg: 6 });
  out.push(bx(0.3, 0.3, 0.3, 0, 0, 0, CONC_DARK));
  return out;
}

const MAST: PrefabDef[] = [
  {
    id: 'gz3-mast-core-tower', name: 'The Mast', category: 'prop', uses: ['place'],
    footprint: { r: 3, h: 60 },
    tags: [...SITE_TAGS, 'mast', 'tower', 'lattice', 'radio', 'aerial', 'lamp'], emoji: [],
    about: 'GnomeZ 3 Mast core: lattice radio tower, 6x6x60, with a red lamp (part "lit"). Solid.',
    examine: [
      'A tower of crossed iron bars that goes up until you stop being able to see where it stops. A red light blinks at the top, patient as a star.',
      'Old gnome saying: the Mast talks to the sky, and the sky is still deciding whether to answer.',
      'Tip: the red light can be seen from every field. Walk towards it at night and you will not be lost, only watched.',
      'Joke: the Tall Ones built a ladder to the clouds and then, wisely, did not climb it.',
      'The bars hum when the wind is in the east. Some gnomes call it a song. Others call it leaving.',
    ],
    parts: towerParts(),
  },
  {
    id: 'gz3-mast-core-dish', name: 'The Mast Dish', category: 'prop', uses: ['place'],
    tags: [...SITE_TAGS, 'mast', 'dish', 'aerial', 'raised', 'listening'], emoji: [],
    about: 'GnomeZ 3 Mast core: a dish aerial 10x10x6 modelled raised (parts at y 38..44); hangs on the tower. Open.',
    examine: [
      'A great grey bowl bolted to the tower, face turned up and out, as if it were holding its breath for a very long reply.',
      'The old ones say it is the Tall Ones\' ear. Whatever it hears, it keeps.',
      'Tip: it points the same way the radio hiss is thickest. Follow its stare and you will find where the sound comes from.',
      'Joke: the biggest soup bowl in the Fencelands, and absolutely nothing in it.',
    ],
    parts: dishParts(),
  },
  {
    id: 'gz3-mast-core-hut', name: 'Mast Hut', category: 'prop', uses: ['place'],
    footprint: { r: 4, h: 5 },
    tags: [...SITE_TAGS, 'mast', 'hut', 'concrete', 'shelter', 'equipment'], emoji: [],
    about: 'GnomeZ 3 Mast core: a concrete equipment hut 8x8x5 with a door on +z and a vent. Solid.',
    examine: [
      'A squat grey hut with a heavy iron door and a slotted vent. It is the dryest place for a mile, which is its whole appeal.',
      'Saying: whatever the Tall Ones kept inside, it needed to be cool, quiet and shut. Gnomes feel the same about their pantry.',
      'Tip: cables run from the door up to the tower. Where there is a cable there are batteries, and where there are batteries there are wrecks.',
      'Joke: the door is gnome-high and the lock is Tall-high. Bring a crate, or a better personality.',
    ],
    parts: hutParts(),
  },
  {
    id: 'gz3-mast-core-stays', name: 'Mast Stays', category: 'prop', uses: ['place'],
    tags: [...SITE_TAGS, 'mast', 'stays', 'wire', 'guy', 'anchor'], emoji: [],
    about: 'GnomeZ 3 Mast core: four guy wires from the mast top down to ground anchors, 28x28x30. Open.',
    examine: [
      'Four taut wires slant away from the Mast to four concrete blocks in the grass. They sing when the wind leans on them.',
      'Gnome saying: the Mast stands because four things pull against it. Most gnomes only need two.',
      'Tip: stay clear of the wires at night. You cannot see them, but the Hatless can feel them, and so can your shins.',
      'Joke: the world\'s largest tent, with no tent and no one willing to sleep in it.',
    ],
    parts: staysParts(),
  },
];

const ANNEX_TAGS = [...SITE_TAGS, 'mast', 'annex', 'camp'];

function drum(x: number, y: number, r: number): Part[] {
  return [
    { s: 'cyl', d: [r, r, 0.25], at: [x, y, -0.8], rot: [90, 0, 0], c: 'wood-dark', seg: 12 },
    { s: 'cyl', d: [r, r, 0.25], at: [x, y, 0.8], rot: [90, 0, 0], c: 'wood-dark', seg: 12 },
    { s: 'cyl', d: [r * 0.8, r * 0.8, 1.4], at: [x, y, 0], rot: [90, 0, 0], c: 0x2a2a2c, seg: 12 },
    { s: 'cyl', d: [r * 0.25, r * 0.25, 1.9], at: [x, y, 0], rot: [90, 0, 0], c: 'iron', seg: 6 },
  ];
}

const MAST_ANNEXES: PrefabDef[] = [
  {
    id: 'gz3-mast-annexes-1', name: 'Generator Shed', category: 'prop', uses: ['place'],
    tags: [...ANNEX_TAGS, 'generator', 'shed', 'tin'], emoji: [],
    about: 'GnomeZ 3 Mast annex 1 (8x8x5): a tin generator shed with a rusted generator and exhaust pipe.',
    examine: [
      'A tin shed with a fat rusty engine in it and a pipe poking through the roof. It smells of old oil and older stubbornness.',
      'Saying: the Tall Ones fed it black dew and it gave them light. Gnomes just give it a respectful distance.',
      'Tip: there is often a cup of dew left in the bottom. Do not drink it. Burn it.',
      'Joke: it has not run in years but still looks smug about it.',
    ],
    parts: [
      bx(6, 3, 4.5, -0.6, 0, -0.5, TIN), bx(6.4, 0.25, 5, -0.6, 3.0, -0.5, 'rust', [0, 0, -6]),
      bx(1.8, 2.2, 0.15, -1.2, 0, 1.8, 'iron-dark'),
      bx(2.2, 1.4, 1.4, 3.2, 0, 1.2, 'rust'), cy(0.5, 0.5, 1.0, 3.2, 1.4, 1.2, 'iron', 8), bx(0.5, 0.5, 0.5, 3.8, 0, 2.2, 'iron-dark'),
      cy(0.2, 0.2, 4.4, 1.6, 0.4, -2.4, 'iron-dark', 6), cy(0.32, 0.32, 0.12, 1.6, 4.8, -2.4, 'iron', 6),
      cy(0.5, 0.5, 1.1, 3.1, 0, -2.4, 'rust', 8),
      cy(0.5, 0.5, 1.1, -3.0, 0, 3.5, 'rust', 8), cy(0.5, 0.5, 1.1, -1.9, 0, 3.5, 'iron-dark', 8), bx(1.6, 0.9, 1.0, 0.5, 0, -3.5, 'wood'),
    ],
  },
  {
    id: 'gz3-mast-annexes-2', name: 'Cable Drums', category: 'prop', uses: ['place'],
    tags: [...ANNEX_TAGS, 'cable', 'drum', 'spool', 'stack'], emoji: [],
    about: 'GnomeZ 3 Mast annex 2 (8x8x5): three wooden cable drums stacked, a loose coil of cable and a pallet.',
    examine: [
      'Three huge wooden spools stacked like cheeses, wound thick with black cable. One has come unwound and lies in the grass like a sleeping snake.',
      'Gnome saying: a gnome can live a year on the rope in a single spool, if the rope does not live on the gnome first.',
      'Tip: the cable is good for snares, belts and tying things you do not want to remember.',
      'Joke: the Tall Ones rolled them here, and then, like all of us, ran out of ideas about where to go next.',
    ],
    parts: [
      ...drum(-1.9, 1.8, 1.8), ...drum(1.9, 1.8, 1.8), ...drum(0, 3.86, 1.0),
      { s: 'ring', d: [1.4, 0.22], at: [0, 0.22, 3.0], rot: [90, 0, 0], c: 0x2a2a2c, seg: 8 },
      { s: 'ring', d: [1.0, 0.22], at: [0, 0.44, 3.0], rot: [90, 0, 0], c: 0x2a2a2c, seg: 8 },
      bx(1.2, 0.3, 3, 3.4, 0, 2.6, 'wood-light'), bx(3.2, 0.3, 1.2, 0, 0, -3.4, 'wood-light'), bx(1.2, 0.8, 1.2, -3.3, 0, -3.3, 'wood'),
    ],
  },
  {
    id: 'gz3-mast-annexes-3', name: 'Tin Shack', category: 'prop', uses: ['place'],
    tags: [...ANNEX_TAGS, 'shack', 'tin', 'corrugated', 'shelter'], emoji: [],
    about: 'GnomeZ 3 Mast annex 3 (8x8x5): a lean-to shack of corrugated tin with a stovepipe and a barrel.',
    examine: [
      'A shack of wavy tin sheets leaning on each other for company. The roof is mostly rust and the door is mostly hope.',
      'Saying: a tin roof is the best alarm clock. Every raindrop has an opinion and every one of them is loud.',
      'Tip: rain barrels beside shacks are usually full. Check what is floating in them before you decide it is water.',
      'Joke: it is draught-proof, in the sense that it lets the draught in and keeps it.',
    ],
    parts: [
      ...[-2.2, -1.1, 0, 1.1, 2.2].map((x) => bx(1.1, 3.4, 0.15, x, 0, 2, x % 2 ? TIN : TIN_DARK)),
      ...[-2.2, -1.1, 0, 1.1, 2.2].map((x) => bx(1.1, 3.9, 0.15, x, 0, -2, x % 2 ? TIN_DARK : TIN)),
      bx(0.15, 3.6, 4, -2.6, 0, 0, TIN), bx(0.15, 3.6, 4, 2.6, 0, 0, TIN_DARK),
      bx(6.4, 0.2, 5.2, 0, 3.55, 0, 'rust', [-7, 0, 0]),
      bx(1.4, 2.4, 0.1, 0.4, 0, 2.1, 'iron-dark'),
      cy(0.22, 0.22, 1.4, -1.6, 3.7, -1.2, 'iron-dark', 6),
      cy(0.9, 0.9, 1.7, -3.0, 0, 3.0, 'rust', 8), { s: 'cyl', d: [0.8, 0.8, 0.05], at: [-3.0, 1.72, 3.0], c: 'water', seg: 8 },
      bx(0.6, 0.6, 0.6, 3.4, 0, 3.0, 'wood'), bx(2.0, 0.5, 0.8, 1.2, 0, -3.6, 'wood-dark'),
    ],
  },
  {
    id: 'gz3-mast-annexes-4', name: 'Dead Aerial Cabin', category: 'prop', uses: ['place'],
    tags: [...ANNEX_TAGS, 'cabin', 'aerial', 'dead', 'wood'], emoji: [],
    about: 'GnomeZ 3 Mast annex 4 (8x8x5): a small wooden cabin with a crooked dead aerial on the roof.',
    examine: [
      'A grey wooden cabin with a black window and a bent aerial on its roof, leaning like a plant looking for a light that never comes.',
      'Saying: the aerial hears nothing, but the cabin hears everything, and has sworn to say so to nobody.',
      'Tip: cabins by masts usually hold a battered radio. Try the drawers before you try the door.',
      'Joke: the last occupant left a note on the table. It says: back soon. That was a long soon ago.',
    ],
    parts: [
      bx(5.6, 3.2, 4.6, 0, 0, -0.5, GREY_WOOD_D),
      bx(3.2, 0.25, 5.4, -1.45, 3.35, -0.5, 'wood-dark', [0, 0, 30]), bx(3.2, 0.25, 5.4, 1.45, 3.35, -0.5, 'wood-dark', [0, 0, -30]),
      bx(1.2, 2.2, 0.12, 1.2, 0, 1.85, 'wood'), bx(1.2, 1.0, 0.12, -1.4, 1.2, 1.85, 'black'),
      bx(1.4, 0.15, 0.4, -1.4, 0.95, 2.0, 'wood-dark'),
      wire([0, 4.0, -0.5], [-0.3, 4.9, -0.4], 0.09, 'iron-dark'),
      wire([-0.1, 4.5, -0.5], [-1.2, 4.9, -0.5], 0.05, 'iron'), wire([-0.1, 4.0, -0.5], [1.1, 4.6, -0.5], 0.05, 'iron'),
      wire([0, 4.0, -0.5], [-1.9, 2.7, 1.2], 0.03, 'steel'),
      bx(1.0, 0.6, 0.7, 3.2, 0, 1.4, 'wood-light'), cy(0.55, 0.55, 1.6, -3.5, 0, 0.5, 'rust', 8), bx(2.4, 0.9, 1.0, 0.5, 0, -3.5, 'wood'), bx(2.2, 0.15, 0.7, -0.5, 0.45, 3.5, 'wood-light'),
    ],
  },
];

// ---------------------------------------------------------------- the Fence Gate

function gateLeaf(sx: number): Part[] {
  const out: Part[] = [];
  const x0 = sx * 0.2; // inner edge
  const w = 10.6;
  const cx = x0 + sx * (w / 2);
  for (let i = 0; i < 10; i++) {
    const px = x0 + sx * (0.53 + i * 1.05);
    out.push(bx(0.98, 12 + (i % 3) * 0.3, 1.0, px, 0, 0, i % 2 ? GREY_WOOD : GREY_WOOD_D));
  }
  out.push(bx(w, 0.7, 0.4, cx, 1.8, 0.7, GREY_WOOD_D));
  out.push(bx(w, 0.7, 0.4, cx, 10.6, 0.7, GREY_WOOD_D));
  out.push(bx(w, 0.7, 0.3, cx, 1.8, -0.75, GREY_WOOD_D));
  out.push(bx(w, 0.7, 0.3, cx, 10.6, -0.75, GREY_WOOD_D));
  // cross brace: diagonal from the low hinge side to the high latch side
  out.push(wire([x0 + sx * (w - 0.4), 2.1, 1.0], [x0 + sx * 0.5, 10.9, 1.0], 0.3, 'wood-dark', 4));
  out.push(bx(2.2, 0.55, 0.15, x0 + sx * (w - 1.1), 3.0, 1.0, 'iron-dark'));
  out.push(bx(2.2, 0.55, 0.15, x0 + sx * (w - 1.1), 9.6, 1.0, 'iron-dark'));
  out.push(cy(0.2, 0.2, 0.4, x0 + sx * (w - 0.3), 2.8, 1.1, 'iron', 6, [90, 0, 0]));
  out.push(cy(0.2, 0.2, 0.4, x0 + sx * (w - 0.3), 9.4, 1.1, 'iron', 6, [90, 0, 0]));
  out.push(bx(0.5, 0.3, 0.3, x0 + sx * 0.6, 6.2, 0.7, 'iron'));
  return out;
}

function postParts(): Part[] {
  const out: Part[] = [];
  for (const sx of [-1, 1]) {
    const x = sx * 11;
    out.push(bx(2.0, 13.2, 2.0, x, 0, 0, GREY_WOOD_D));
    out.push(bx(2.5, 0.5, 2.5, x, 13.2, 0, GREY_WOOD));
    out.push(cn(1.3, 0.7, x, 13.7, 0, GREY_WOOD, 4, [0, 45, 0]));
    out.push(bx(2.2, 0.4, 2.2, x, 0, 0, 'stone-dark'));
    out.push(bx(2.1, 0.3, 2.1, x, 9.0, 0, 'iron-dark'));
    out.push(bx(0.5, 1.4, 0.5, x, 5.4, 1.15, 'rust'));
  }
  return out;
}

function chainParts(): Part[] {
  const out: Part[] = [];
  let n = 0;
  for (const sx of [-1, 1]) {
    for (const ax of [0.9, 1.8, 2.7, 3.6, 4.5]) {
      const y = 1.1 + 2.3 * (ax / 4.5) ** 2;
      out.push({ s: 'ring', d: [0.45, 0.1], at: [sx * ax, y, 0], rot: [0, n++ % 2 ? 90 : 0, 0], c: 'iron', seg: 6 });
    }
  }
  out.push(bx(1.0, 1.3, 0.5, 0, 0, 0, 'brass'));
  out.push({ s: 'ring', d: [0.32, 0.09, 200], at: [0, 1.5, 0], rot: [0, 0, -10], c: 'steel', seg: 6 });
  out.push(bx(0.2, 0.3, 0.05, 0, 0.5, 0.27, 'iron-dark'));
  return out;
}

const FENCE_GATE: PrefabDef[] = [
  {
    id: 'gz3-fence-gate-core-gate', name: 'The Fence Gate', category: 'prop', uses: ['place'],
    footprint: { r: 11, h: 13 },
    tags: [...SITE_TAGS, 'fence-gate', 'gate', 'timber', 'hinge', 'closed'], emoji: [],
    about: 'GnomeZ 3 Fence Gate core: two closed leaves of grey timber gate, 22x2x13, iron hinges and a cross brace. Solid.',
    examine: [
      'Two grey timber doors as tall as a hill, shut tight and braced with a single great diagonal beam. The hinges are as big as a gnome.',
      'Saying: the gate was built to keep the Tall Ones\' dogs in. Now it keeps something else out, and the dogs are the least of it.',
      'Tip: gates this big have a wicket, a gap or a loose plank somewhere. Go round before you go through.',
      'Joke: a gnome-sized lock on a door fit for a giant. Somebody was very optimistic about gnome strength.',
    ],
    parts: [...gateLeaf(-1), ...gateLeaf(1)],
  },
  {
    id: 'gz3-fence-gate-core-chain', name: 'Gate Chain', category: 'prop', uses: ['place'],
    tags: [...SITE_TAGS, 'fence-gate', 'chain', 'padlock', 'lock'], emoji: [],
    about: 'GnomeZ 3 Fence Gate core: a heavy chain looped through the gate leaves with a padlock, 10x1x4. Open.',
    examine: [
      'A chain with links as thick as a gnome\'s wrist hangs in a deep loop through both leaves, with a padlock the size of a hay bale.',
      'Saying: whoever has the key has the gate, and whoever has the gate has the Fencelands. Nobody has the key.',
      'Tip: the weakest link is never the one you expect. Look for rust, not for shine.',
      'Joke: the lock is shut, the chain is shut, the gate is shut. The only thing open is the argument over who lost the key.',
    ],
    parts: chainParts(),
  },
  {
    id: 'gz3-fence-gate-core-post', name: 'Gateposts', category: 'prop', uses: ['place'],
    footprint: { r: 12, h: 14 },
    tags: [...SITE_TAGS, 'fence-gate', 'post', 'gatepost', 'cap'], emoji: [],
    about: 'GnomeZ 3 Fence Gate core: the two gateposts with caps, centred at x = +-11 (span 24), 24x2x14. Solid.',
    examine: [
      'Two massive grey posts, one at each end, capped with a little hat of wood so the rain slides off their heads.',
      'Saying: the posts hold the gate, the gate holds the fence, and the fence holds the rest of us, the lucky ones.',
      'Tip: moss grows thickest on the north side of a post. If you are lost in the fog, walk away from the moss.',
      'Joke: two giants standing guard, forever polite, forever looking straight ahead. Excellent colleagues.',
    ],
    parts: postParts(),
  },
  {
    id: 'gz3-fence-gate-core-lamp', name: 'Gate Lamp', category: 'prop', uses: ['place'],
    tags: [...SITE_TAGS, 'fence-gate', 'lamp', 'post', 'cold', 'light'], emoji: [],
    about: 'GnomeZ 3 Fence Gate core: a lamp post with a cold lamp 1.5x1.5x9; the glass is the "lit" part. Open.',
    examine: [
      'A tall iron lamp post with a glass lamp that gives a cold blue light, like the moon with the warmth taken out.',
      'Saying: the Tall Ones lit it every dusk and left it lit every dawn. Now it lights itself, and does not say why.',
      'Tip: a lamp at a gate shows you what is coming. It also shows what is coming that you are.',
      'Joke: the only streetlamp in the Fencelands, and every moth is a regular customer.',
    ],
    parts: [
      bx(1.2, 0.5, 1.2, 0, 0, 0, 'stone-dark'),
      cy(0.14, 0.2, 7.6, 0, 0.5, 0, 'iron-dark', 6),
      cy(0.3, 0.3, 0.25, 0, 7.9, 0, 'iron', 6),
      { s: 'cyl', d: [0.6, 0.4, 1.2], at: [0, 8.3, 0], c: COLD, glow: true, alpha: 0.85, name: 'lit', seg: 6 },
      { s: 'cone', d: [0.8, 0.5], at: [0, 8.75, 0], c: 'iron-dark', seg: 6 },
      bx(0.12, 1.2, 0.12, 0.55, 7.6, 0, 'iron'), bx(0.12, 1.2, 0.12, -0.55, 7.6, 0, 'iron'),
      { s: 'ring', d: [0.5, 0.06], at: [0, 3.5, 0], rot: [90, 0, 0], c: 'iron', seg: 6 },
    ],
  },
];

const stallTags = [...SITE_TAGS, 'fence-gate', 'stall', 'trader', 'market'];

const FENCE_STALLS: PrefabDef[] = [
  {
    id: 'gz3-fence-gate-stalls-1', name: 'Canvas Stall', category: 'prop', uses: ['place'],
    tags: [...stallTags, 'canvas', 'awning'], emoji: [],
    about: 'GnomeZ 3 Fence Gate stall 1 (6x4x4): a canvas awning on four poles over a plank counter with goods.',
    examine: [
      'A patched canvas roof on four crooked poles, a plank counter beneath, and a lot of small goods nobody is guarding.',
      'Saying: a trader who leaves the stall unattended is either very trusting or already in the ditch.',
      'Tip: traders at the Gate will swap anything for sourgrass. Name your price in sourgrass, and keep a spare.',
      'Joke: the sign says all sales final. The stall says it will be final soon.',
    ],
    parts: [
      ...[[-2.6, -1.6], [2.6, -1.6], [-2.6, 1.6], [2.6, 1.6]].map(([x, z]) => cy(0.12, 0.14, 3.4, x, 0, z, 'wood', 5)),
      bx(5.8, 0.12, 4.0, 0, 3.3, 0, 'cloth', [8, 0, 0]),
      bx(5.8, 0.4, 0.1, 0, 2.9, 2.0, 'burlap'),
      bx(4.6, 0.9, 1.4, 0, 0, 0.6, 'wood-dark'), bx(4.8, 0.1, 1.6, 0, 0.9, 0.6, 'wood-light'),
      cy(0.3, 0.3, 0.5, -1.4, 1.0, 0.6, 'clay', 6), cy(0.25, 0.25, 0.4, -0.6, 1.0, 0.6, 'glaze-green', 6), bx(0.6, 0.4, 0.6, 0.6, 1.0, 0.6, 'wood'),
      { s: 'ball', d: [0.3], at: [1.5, 1.3, 0.6], c: 'sand', seg: 6 }, bx(0.5, 0.5, 0.5, 2.1, 0, -0.9, 'wood-light'),
    ],
  },
  {
    id: 'gz3-fence-gate-stalls-2', name: 'Trader Barrow', category: 'prop', uses: ['place'],
    tags: [...stallTags, 'barrow', 'cart', 'wheelbarrow'], emoji: [],
    about: 'GnomeZ 3 Fence Gate stall 2 (6x4x4): a barrow piled with goods and a plank sign on a stake.',
    examine: [
      'A one-wheeled barrow heaped with sacks, pots and a stray boot. Its owner is never far, and never as relaxed as they look.',
      'Saying: a barrow is a shop that can run. In the Fencelands, that is the only shop worth owning.',
      'Tip: a barrow\'s load tells you what it can trade. A boot means somebody lost a fight, and that you may win one.',
      'Joke: the wheel squeaks in a different key every day. It is the only advertising the trader pays for.',
    ],
    parts: [
      bx(2.8, 0.15, 2.0, -0.4, 1.1, 0, 'wood'),
      bx(2.8, 0.7, 0.15, -0.4, 1.1, 1.0, 'wood-dark'), bx(2.8, 0.7, 0.15, -0.4, 1.1, -1.0, 'wood-dark'),
      bx(0.15, 0.7, 2.0, 1.0, 1.1, 0, 'wood-dark'), bx(0.15, 0.7, 2.0, -1.8, 1.1, 0, 'wood-dark'),
      { s: 'cyl', d: [0.8, 0.8, 0.2], at: [1.7, 0.8, 0], rot: [0, 0, 90], c: 'wood-dark', seg: 10 },
      wire([-1.8, 1.1, 0.6], [-3.3, 1.6, 0.6], 0.09, 'wood'), wire([-1.8, 1.1, -0.6], [-3.3, 1.6, -0.6], 0.09, 'wood'),
      bx(0.15, 1.1, 0.15, -0.4, 0, 1.0, 'wood'), bx(0.15, 1.1, 0.15, -0.4, 0, -1.0, 'wood'),
      { s: 'ball', d: [0.5], at: [-1.2, 1.7, 0], scale: [1, 0.9, 1], c: 'burlap', seg: 7 }, { s: 'ball', d: [0.45], at: [-0.2, 1.7, 0.3], c: 'burlap', seg: 7 },
      cy(0.3, 0.3, 0.55, 0.5, 1.25, -0.3, 'clay', 6), bx(0.5, 0.45, 0.5, 0.6, 1.25, 0.5, 'wood-light'),
      bx(0.12, 3.0, 0.12, 2.4, 0, 1.8, 'wood'), bx(1.2, 0.7, 0.1, 2.4, 2.0, 1.8, 'wood-light'),
      bx(1.0, 1.0, 1.0, -0.6, 0, -1.9, 'wood-dark'), cy(0.5, 0.5, 1.1, 2.0, 0, -1.7, 'wood', 8),
    ],
  },
  {
    id: 'gz3-fence-gate-stalls-3', name: 'Crate Counter', category: 'prop', uses: ['place'],
    tags: [...stallTags, 'crate', 'counter'], emoji: [],
    about: 'GnomeZ 3 Fence Gate stall 3 (6x4x4): an L of stacked crates with a plank top, jars and a tin sign.',
    examine: [
      'Crates stacked into an L with a plank across the top. A trader\'s idea of architecture: it holds the goods and nothing else.',
      'Saying: if the crate can hold the goods, it can hold the argument. If it cannot, it will hold the wound.',
      'Tip: crates with a tin lid hold food. Crates with a chalk cross hold something worse.',
      'Joke: the prices are on the crate, written in a language that is mostly numbers and entirely lies.',
    ],
    parts: [
      bx(1.6, 1.0, 1.6, -2.0, 0, 0, 'wood-dark'), bx(1.6, 1.0, 1.6, -0.4, 0, 0, 'wood'), bx(1.6, 1.0, 1.6, 1.2, 0, 0, 'wood-dark'),
      bx(1.6, 1.0, 1.6, 2.4, 0, -1.0, 'wood'), bx(1.6, 1.0, 1.6, 2.4, 0, 0.6, 'wood-dark'),
      bx(6.0, 0.18, 1.9, -0.1, 1.0, 0, 'wood-light'), bx(1.9, 0.18, 3.6, 2.4, 1.0, -0.2, 'wood-light'),
      cy(0.3, 0.3, 0.7, -1.8, 1.18, 0, 'glass', 6), cy(0.3, 0.3, 0.6, -1.0, 1.18, 0.1, 'glaze-green', 6), bx(0.7, 0.5, 0.7, 0.4, 1.18, 0, 'wood'),
      bx(0.12, 3.0, 0.12, -2.6, 1.18, -0.6, 'wood'), bx(1.4, 0.7, 0.08, -2.0, 2.4, -0.6, TIN),
      bx(1.2, 0.5, 1.0, 2.3, 1.18, -0.6, 'burlap'),
    ],
  },
  {
    id: 'gz3-fence-gate-stalls-4', name: 'Lantern Post Stall', category: 'prop', uses: ['place'],
    tags: [...stallTags, 'lantern', 'post'], emoji: [],
    about: 'GnomeZ 3 Fence Gate stall 4 (6x4x4): a lantern post with a hanging lantern over a small trestle table.',
    examine: [
      'A tall post with a lantern swinging from a hook, and a little trestle table below where small things wait to be sold.',
      'Saying: a lit lantern is a promise. A cold lantern is a rumour. A swinging lantern is a warning.',
      'Tip: the lantern oil at a post is usually fresh. Whoever keeps it lit has come back each night.',
      'Joke: three goods for sale and one of them is the table. Be careful what you haggle over.',
    ],
    parts: [
      cy(0.12, 0.16, 3.8, -2.6, 0, 0, 'wood-dark', 6), bx(1.8, 0.12, 0.12, -1.8, 3.6, 0, 'wood-dark'),
      wire([-1.2, 3.6, 0], [-1.2, 3.1, 0], 0.03, 'iron'),
      bx(0.5, 0.7, 0.5, -1.2, 2.4, 0, 'iron-dark'), bx(0.34, 0.5, 0.34, -1.2, 2.5, 0, 0xffe6a8),
      { s: 'ball', d: [0.2], at: [-1.2, 2.75, 0], c: 'flame', glow: true, seg: 6 },
      bx(3.6, 0.14, 2.4, 1.2, 1.0, 0.3, 'wood-light'),
      wire([-0.4, 0.06, 1.7], [0.1, 1.0, 1.3], 0.09, 'wood'), wire([2.8, 0.06, 1.7], [2.4, 1.0, 1.3], 0.09, 'wood'),
      wire([-0.4, 0.06, -1.1], [0.1, 1.0, -0.7], 0.09, 'wood'), wire([2.8, 0.06, -1.1], [2.4, 1.0, -0.7], 0.09, 'wood'),
      bx(0.9, 0.6, 0.7, 2.3, 0, 1.8, 'wood'),
      cy(0.28, 0.2, 0.5, 0.5, 1.14, 0.4, 'clay', 6), bx(0.6, 0.35, 0.5, 1.5, 1.14, 0.4, 'leather'), { s: 'ball', d: [0.22], at: [2.4, 1.4, 0.4], c: 'honey', seg: 6 },
    ],
  },
];

// ---------------------------------------------------------------- the Grey Garden

function ringParts(): Part[] {
  const out: Part[] = [];
  const r = rng(11);
  const R = 26, n = 36;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const h = 0.4 + r() * 0.3;
    const rr = R + (r() - 0.5) * 1.2;
    out.push(bx(5.2, h, 2.8 + r() * 1.2, rr * Math.sin(t), 0, rr * Math.cos(t), i % 3 ? MOSS_GREY : 0x667060, [0, (t * 180) / Math.PI, 0]));
  }
  for (let i = 0; i < 20; i++) {
    const t = (i / 20) * Math.PI * 2 + r() * 0.2;
    const rr = R + (r() - 0.5) * 3.2;
    const s = 0.5 + r() * 0.3;
    out.push({ s: 'ball', d: [s], at: [rr * Math.sin(t), s * 0.6, rr * Math.cos(t)], scale: [1.2, 0.6, 1], c: i % 2 ? 'stone' : 'stone-dark', seg: 5, rot: [0, r() * 180, 0] });
  }
  return out;
}

function stakesParts(): Part[] {
  const out: Part[] = [];
  const n = 24, R = 29.6;
  const r = rng(5);
  const tops: Vec3[] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const lean = 0.8 + r() * 0.8;
    const base: Vec3 = [R * Math.sin(t), 0.08, R * Math.cos(t)];
    const top: Vec3 = [(R - lean) * Math.sin(t), 3.7 - r() * 0.4, (R - lean) * Math.cos(t)];
    tops.push(top);
    out.push(wire(base, top, 0.14, i % 2 ? 'wood' : 'wood-dark', 5));
    if (i % 5 === 0) out.push(bx(0.5, 0.7, 0.05, top[0] * 0.98, top[1] - 0.9, top[2] * 0.98, 'cloth', [0, (t * 180) / Math.PI, 0]));
  }
  for (let i = 0; i < n; i++) {
    if (i % 3 === 2) continue;
    const a = tops[i], b = tops[(i + 1) % n];
    out.push(wire([a[0], a[1] - 0.5, a[2]], [b[0], b[1] - 0.8, b[2]], 0.035, 'straw', 3));
  }
  return out;
}

const GARDEN: PrefabDef[] = [
  {
    id: 'gz3-grey-garden-core-bed', name: 'The Sourbed', category: 'prop', uses: ['place'],
    tags: [...SITE_TAGS, 'grey-garden', 'bed', 'sourgrass', 'garden', 'soil'], emoji: [],
    about: 'GnomeZ 3 Grey Garden core: the sourgrass bed, 40x40x2, on grey soil (many small cones). Open, flat: lay it on a draw layer.',
    examine: [
      'A wide bed of grey-green blades on soil the colour of ash. The grass is thick and still, and smells like a lemon that went off in a shed.',
      'Saying: in the Grey Garden the grass grows and the Hatless do not. Gnomes put the two facts together and then do not say them aloud.',
      'Tip: cut it low and dry it flat. Wet sourgrass only smells, and dry sourgrass smells and burns.',
      'Joke: every faction wants it, which is a lot of attention for a weed.',
    ],
    parts: [cy(20, 20, 0.3, 0, 0, 0, GREY_SOIL, 20), ...tufts(56, 7, disc(18), 0.3, 1.0, 1.7)],
  },
  {
    id: 'gz3-grey-garden-core-ring', name: 'The Grey Ring', category: 'prop', uses: ['place'],
    tags: [...SITE_TAGS, 'grey-garden', 'ring', 'moss', 'stones', 'border'], emoji: [],
    about: 'GnomeZ 3 Grey Garden core: a flat ring of grey moss slabs and stones round the bed, 56x56x1, clear inside. Open.',
    examine: [
      'A low ring of grey moss and flat stones circles the bed like a fence made of silence. The moss never creeps inward.',
      'Saying: step over the ring and you are in the garden. Step back and you are still in the Fencelands. Only one of those feels like a decision.',
      'Tip: the moss does not grow on the sourgrass side. Whatever the garden does to it, it does it every day.',
      'Joke: the moss has a perfect border and zero ambition. It is the model citizen of the Fencelands.',
    ],
    parts: ringParts(),
  },
  {
    id: 'gz3-grey-garden-core-still', name: 'The Copper Still', category: 'prop', uses: ['place'],
    footprint: { r: 3, h: 7 },
    tags: [...SITE_TAGS, 'grey-garden', 'still', 'copper', 'pot', 'coil', 'sourdraught'], emoji: [],
    about: 'GnomeZ 3 Grey Garden core: a copper still with a pot, a coil and a fire (part "lit"), 6x6x7. Solid.',
    examine: [
      'A fat copper pot on a stone hearth, with a pipe curling into a barrel wound round with a coil. A sour green fire burns beneath it.',
      'Saying: boil the sourgrass down with something worse and you get a night, maybe two. Gnomes call it Sourdraught. The still calls it Tuesday.',
      'Tip: keep the fire low and the lid on. The steam is what does the stopping, and what does the choking.',
      'Joke: it is the busiest place in the garden, and the only one with a queue that is not made of nerves.',
    ],
    parts: [
      bx(3.8, 1.6, 4.4, -1.2, 0, 0, 'stone-dark'), bx(2.4, 0.8, 1.0, -1.2, 0, -2.8, 'wood'),
      { s: 'box', d: [1.8, 0.9, 0.3], at: [-1.2, 0.85, 2.2], c: SOUR_DARK, glow: true, name: 'lit' },
      cy(1.8, 1.8, 2.4, -1.2, 1.6, 0, 'copper', 12), cy(1.5, 1.8, 0.5, -1.2, 3.9, 0, 'copper', 12),
      cn(1.2, 1.0, -1.2, 4.4, 0, 'copper', 10), cy(0.25, 0.25, 1.2, -1.2, 5.2, 0, 'copper', 8), { s: 'ball', d: [0.3], at: [-1.2, 6.6, 0], c: 'copper', seg: 6 },
      wire([-1.2, 6.0, 0], [1.9, 4.9, 0], 0.22, 'copper', 6),
      cy(1.1, 1.1, 4.3, 1.9, 0, 0, 'wood', 10),
      ...[0.9, 1.7, 2.5, 3.3].map((y): Part => ({ s: 'ring', d: [1.15, 0.13], at: [1.9, y, 0], rot: [90, 0, 0], c: 'copper', seg: 8 })),
      cy(0.35, 0.35, 0.5, 1.9, 4.3, 0, 'copper', 8),
      wire([1.9, 0.6, 1.0], [1.9, 0.5, 2.2], 0.1, 'brass'),
      cy(0.3, 0.25, 0.5, 1.9, 0, 2.4, 'clay', 6),
    ],
  },
  {
    id: 'gz3-grey-garden-core-stakes', name: 'The Stake Ring', category: 'prop', uses: ['place'],
    tags: [...SITE_TAGS, 'grey-garden', 'stakes', 'string', 'warning'], emoji: [],
    about: 'GnomeZ 3 Grey Garden core: a ring of leaning stakes (radius about 30) with string between most, 60x60x4. Open.',
    examine: [
      'A ring of thin wooden stakes leans toward the garden like gnomes at a keyhole, with sagging string between most of them.',
      'Saying: the string is not for keeping anything out. It is for telling you where you were when you began to wonder.',
      'Tip: a torn string means something went through. A knotted string means someone meant it to.',
      'Joke: if every gnome who walked this line had left a rag on a stake, the ring would be fancier than the garden.',
    ],
    parts: stakesParts(),
  },
];

const gvTags = [...SITE_TAGS, 'grey-garden', 'vignette', 'camp'];

/** A drying rack of sourgrass bundles, centred on (x, z), `w` long along x, turned `rotY` degrees. */
function rack(x: number, z: number, w: number, h: number, bundles: number, rotY = 0): Part[] {
  const out: Part[] = [];
  const cs = Math.cos((rotY * Math.PI) / 180), sn = Math.sin((rotY * Math.PI) / 180);
  const P = (lx: number, lz: number): [number, number] => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const [a, b] = P(sx * w / 2, sz * 0.35);
    const [a2, b2] = P(sx * w / 2, 0);
    out.push(wire([a, 0, b], [a2, h, b2], 0.07, 'wood', 4));
  }
  const [p1, q1] = P(-w / 2, 0), [p2, q2] = P(w / 2, 0);
  out.push(wire([p1, h, q1], [p2, h, q2], 0.06, 'wood-dark', 4));
  for (let i = 0; i < bundles; i++) {
    const [bxp, bzp] = P(-w / 2 + ((i + 0.5) * w) / bundles, 0);
    out.push(cn(0.14, 0.7, bxp, h - 0.7, bzp, i % 2 ? SOUR : SOUR_DARK, 5, [180, 0, 0]));
  }
  return out;
}

const GARDEN_VIGNETTES: PrefabDef[] = [
  {
    id: 'gz3-grey-garden-vignettes-1', name: 'Burnt Sourgrass Ring', category: 'prop', uses: ['place'],
    tags: [...gvTags, 'burnt', 'bundle', 'ash'], emoji: [],
    about: 'GnomeZ 3 Grey Garden vignette 1 (3x3x2): a ring of burnt-out sourgrass bundles round an ash circle.',
    examine: [
      'A ring of charred sourgrass bundles around a patch of ash. Somebody lit it to keep the dark away, and it burned out before the dark did.',
      'Saying: a burnt bundle is a night that was survived. A fresh one is a night that has not happened yet.',
      'Tip: the ash can be sifted. Sometimes the fire eats the bundle and leaves the things that were tied to it.',
      'Joke: it has been a very short fire for a very long smell.',
    ],
    parts: [
      cy(1.2, 1.2, 0.08, 0, 0, 0, ASH, 10),
      ...Array.from({ length: 8 }, (_, i): Part => {
        const t = (i / 8) * Math.PI * 2;
        return cn(0.22, 1.5 + (i % 3) * 0.25, 1.25 * Math.sin(t), 0.06, 1.25 * Math.cos(t), i % 2 ? 0x2c2c28 : 0x3a3a34, 5, [Math.cos(t) * 22, 0, -Math.sin(t) * 22]);
      }),
    ],
  },
  {
    id: 'gz3-grey-garden-vignettes-2', name: 'Bedroll and Torch', category: 'prop', uses: ['place'],
    tags: [...gvTags, 'bedroll', 'torch', 'sleep'], emoji: [],
    about: 'GnomeZ 3 Grey Garden vignette 2 (3x3x2): an empty camp, a bedroll, a pack and a sourgrass torch in the ground.',
    examine: [
      'A tidy little camp: a bedroll with the blanket folded back, a pack beside it and a torch pushed into the dirt. The owner is not around.',
      'Saying: a camp left neat means a gnome who meant to come back. A camp left in a hurry means one who did not.',
      'Tip: the bedroll is still warm, or is it just the sun. Check the torch before you decide it is safe to rest.',
      'Joke: nobody here, no bones, no mess. The most polite mystery in the Fencelands.',
    ],
    parts: [
      { s: 'cyl', d: [0.45, 0.45, 2.2], at: [-0.2, 0.45, 0.1], rot: [90, 0, 0], scale: [1, 1, 0.9], c: 'cloth', seg: 8 },
      { s: 'ball', d: [0.4], at: [-0.2, 0.3, -1.05], scale: [1, 0.6, 1], c: 'chalk', seg: 7 },
      bx(0.6, 0.6, 0.35, 0.9, 0, 0.8, 'leather-dark'), bx(0.5, 0.15, 0.3, 0.9, 0.6, 0.8, 'leather'),
      cy(0.05, 0.06, 1.7, -1.2, 0, 1.0, 'wood', 5),
      cn(0.2, 0.4, -1.2, 1.5, 1.0, SOUR, 5, [180, 0, 0]), { s: 'ball', d: [0.15], at: [-1.2, 2.0, 1.0], scale: [1, 1.4, 1], c: 0xd8f5b8, glow: true, seg: 6 },
    ],
  },
  {
    id: 'gz3-grey-garden-vignettes-3', name: 'Sourgrass Drying Rack', category: 'prop', uses: ['place'],
    tags: [...gvTags, 'rack', 'drying', 'sourgrass'], emoji: [],
    about: 'GnomeZ 3 Grey Garden vignette 3 (3x3x2): a small drying rack with bundles of sourgrass hung to dry.',
    examine: [
      'A little wooden rack with bundles of sourgrass hung upside-down in a row, drying in the grey light like laundry for the dead.',
      'Saying: hang it high, hang it dry, and it will keep a hundred nights. Hang it low and it keeps the slugs.',
      'Tip: take only what is dry. Wet bundles will not light and they will tell everyone you tried.',
      'Joke: the rack leans, the bundles lean, even the smell leans. It is a very informal operation.',
    ],
    parts: [...rack(0, 0, 2.8, 2.0, 5), bx(2.8, 0.06, 2.6, 0, 0, 0.2, 'straw')],
  },
  {
    id: 'gz3-grey-garden-vignettes-4', name: 'Boot on a Stake', category: 'prop', uses: ['place'],
    tags: [...gvTags, 'boot', 'stake', 'marker'], emoji: [],
    about: 'GnomeZ 3 Grey Garden vignette 4 (3x3x2): a boot stuck on a stake with a ring of small stones.',
    examine: [
      'A single leather boot, pushed onto a stake in the ground. There is no foot in it, and nobody in sight to ask why.',
      'Saying: a boot on a stake is a marker. What it marks, nobody says, which is the point of markers.',
      'Tip: the boot is empty, so do not look in it. If it is not empty, look anyway, and then do not tell the others.',
      'Joke: the other boot is somewhere nearby, and, no doubt, equally unwilling to explain.',
    ],
    parts: [
      cy(0.08, 0.1, 2.0, 0, 0, 0, 'wood', 5),
      cy(0.3, 0.34, 0.6, 0, 1.4, 0, 'leather', 7), bx(0.42, 0.28, 0.75, 0, 1.3, 0.2, 'leather-dark'),
      ...Array.from({ length: 7 }, (_, i): Part => {
        const t = (i / 7) * Math.PI * 2;
        return { s: 'ball', d: [0.2], at: [1.35 * Math.sin(t), 0.13, 1.35 * Math.cos(t)], scale: [1.3, 0.6, 1], c: i % 2 ? 'stone' : MOSS_GREY, seg: 5 };
      }),
    ],
  },
];

const wingTags = [...SITE_TAGS, 'grey-garden', 'wing', 'yard'];

function greenhouseParts(): Part[] {
  const out: Part[] = [];
  for (const x of [-7, -3.5, 0, 3.5]) out.push(wire([x, 0, -5.6], [x + 0.4, 3.8, -5.3], 0.12, 'chalk', 4));
  for (const x of [-7, -3.5, 0]) out.push(wire([x, 0, 5.6], [x - 0.3, 3.4, 5.4], 0.12, 'chalk', 4));
  out.push(wire([-7, 3.7, -5.5], [3.9, 3.9, -5.3], 0.1, 'chalk', 4));
  out.push(wire([-7, 3.7, -5.5], [-7.2, 3.1, 5.3], 0.1, 'chalk', 4));
  // the fallen roof frame lying slanted on the ground
  out.push(bx(7.0, 0.12, 0.15, 5.0, 0.35, -1.5, 'chalk', [0, 10, -5]), bx(7.0, 0.12, 0.15, 5.0, 0.35, 1.5, 'chalk', [0, 10, -5]));
  out.push(bx(0.15, 0.12, 3.4, 2.0, 0.55, 0, 'chalk'), bx(0.15, 0.12, 3.4, 6.5, 0.15, 0, 'chalk'));
  for (const [x, z, ry] of [[4.8, -1.0, 12], [6.0, 1.1, -20], [-2.4, 1.8, 30], [-5.0, -0.5, 5], [2.4, 3.2, 40]] as const) {
    out.push({ s: 'box', d: [1.8, 0.06, 1.3], at: [x, 0.35, z], rot: [0, ry, 0], c: 'glass', alpha: 0.4 });
  }
  out.push({ s: 'box', d: [2.0, 0.06, 1.4], at: [-5.3, 1.6, 4.4], rot: [-30, 0, 8], c: 'glass', alpha: 0.4 });
  out.push(...tufts(8, 33, rect(14, 9), 0.06, 0.8, 1.4), bx(1.0, 0.7, 1.0, -6.4, 0, 3.0, 'clay-dark'));
  return out;
}

function boilingParts(): Part[] {
  const out: Part[] = [];
  for (const [x, z, s] of [[-4.5, -2.6, 1], [0.5, 2.4, 1.2], [5, -3.2, 0.9]] as const) {
    for (let i = 0; i < 6; i++) {
      const t = (i / 6) * Math.PI * 2;
      out.push({ s: 'ball', d: [0.45 * s], at: [x + 1.2 * s * Math.sin(t), 0.28 * s, z + 1.2 * s * Math.cos(t)], scale: [1, 0.6, 1], c: i % 2 ? 'stone' : 'stone-dark', seg: 5 });
    }
    out.push({ s: 'cyl', d: [1.0 * s, 1.0 * s, 0.15], at: [x, 0.1, z], c: SOUR_DARK, glow: true, seg: 8 });
    out.push(cy(1.1 * s, 0.9 * s, 1.5 * s, x, 0.3, z, 'iron-dark', 10));
    out.push({ s: 'cyl', d: [0.95 * s, 0.95 * s, 0.1], at: [x, 0.3 + 1.45 * s, z], c: SOUR, seg: 10 });
    out.push({ s: 'ring', d: [1.1 * s, 0.1], at: [x, 0.3 + 1.5 * s, z], rot: [90, 0, 0], c: 'iron', seg: 10 });
  }
  out.push(wire([2.2, 0.2, 4.4], [0.9, 3.9, 3.3], 0.07, 'wood'), cy(0.28, 0.28, 0.3, 0.8, 3.7, 3.3, 'copper', 6));
  for (let i = 0; i < 4; i++) out.push({ s: 'cyl', d: [0.22, 0.22, 3.2], at: [-6.0, 0.22 + (i % 2) * 0.4, 4.2 + i * 0.4], rot: [0, 0, 90], c: 'wood', seg: 6 });
  out.push(bx(1.2, 0.8, 1.2, 7.0, 0, 5.0, 'wood'), cy(0.6, 0.6, 1.0, 5.5, 0, 5.2, 'rust', 8));
  return out;
}

const GARDEN_WINGS: PrefabDef[] = [
  {
    id: 'gz3-grey-garden-wings-1', name: 'Outer Sourgrass Bed', category: 'prop', uses: ['place'],
    tags: [...wingTags, 'bed', 'sourgrass', 'outer'], emoji: [],
    about: 'GnomeZ 3 Grey Garden wing 1 (16x12x4): an outer bed of sourgrass with a low stone border and a rake.',
    examine: [
      'A smaller bed at the edge of the garden, grown a little wilder than its elders, with a border of stones to keep it from wandering.',
      'Saying: the outer bed gets the best of the sun and the worst of the visitors. It has opinions about both.',
      'Tip: harvest the outer bed first. The inner one is guarded by luck, and luck has a short memory.',
      'Joke: the grass in the outer bed is a bit scruffier, because nobody important is looking.',
    ],
    parts: [
      bx(15, 0.25, 11, 0, 0, 0, GREY_SOIL),
      ...tufts(48, 21, rect(14, 10), 0.25, 2.2, 4.0),
      ...[-7.5, 7.5].map((x) => bx(0.5, 0.5, 11.4, x, 0, 0, 'stone')),
      ...[-5.7, 5.7].map((z) => bx(15.4, 0.5, 0.5, 0, 0, z, 'stone-dark')),
      bx(2.6, 0.12, 0.12, 6.3, 0.15, 4.5, 'wood'), bx(0.12, 0.1, 0.7, 5.0, 0.15, 4.5, 'iron'),
    ],
  },
  {
    id: 'gz3-grey-garden-wings-2', name: 'Drying Yard', category: 'prop', uses: ['place'],
    tags: [...wingTags, 'drying', 'racks', 'sourgrass'], emoji: [],
    about: 'GnomeZ 3 Grey Garden wing 2 (16x12x4): a drying yard of three long racks hung with sourgrass and a tarp.',
    examine: [
      'Three long racks stand in rows, hung with sourgrass like green washing. The smell drifts over the whole yard and keeps the flies honest.',
      'Saying: the Garden dries what it cannot sell and sells what it cannot dry. Both ends of the business are a bit sour.',
      'Tip: the racks nearest the Ring dry slowest. Take from the far end, and leave the near ones to the owner.',
      'Joke: a very orderly yard. The most disciplined thing in the Fencelands is a row of drying weeds.',
    ],
    parts: [
      ...rack(0, -4.6, 13, 3.8, 12), ...rack(0, 0, 13, 3.8, 12), ...rack(0, 4.6, 13, 3.8, 12),
      bx(3.4, 0.08, 2.4, 6.0, 0, 2.3, 'burlap', [0, 15, 0]), bx(1.2, 0.8, 1.2, -6.5, 0, 5.6, 'wood'),
    ],
  },
  {
    id: 'gz3-grey-garden-wings-3', name: 'Fallen Greenhouse', category: 'prop', uses: ['place'],
    tags: [...wingTags, 'greenhouse', 'glass', 'collapsed', 'frame'], emoji: [],
    about: 'GnomeZ 3 Grey Garden wing 3 (16x12x4): a collapsed greenhouse frame with fallen glass panes.',
    examine: [
      'A greenhouse that gave up: the frame sags on one side and the glass lies in bright shards among the weeds, still faintly warm.',
      'Saying: the Tall Ones grew soft green things under glass. Everything that grows here now has teeth.',
      'Tip: glass cuts and moss grows over it. Watch your hands, and watch the grass, and watch what is watching you.',
      'Joke: the greenhouse is no longer green, no longer a house, and still smug about its glass.',
    ],
    parts: greenhouseParts(),
  },
  {
    id: 'gz3-grey-garden-wings-4', name: 'Boiling Yard', category: 'prop', uses: ['place'],
    tags: [...wingTags, 'boiling', 'pots', 'cauldron', 'fire'], emoji: [],
    about: 'GnomeZ 3 Grey Garden wing 4 (16x12x4): three pots boiling on stone fire rings, a woodpile and a ladle.',
    examine: [
      'Three fat pots stand on rings of stone, each with a sour green fire under it and a green froth on top. The yard smells like regret.',
      'Saying: the more it boils, the less it kills. The less it kills, the more gnomes queue. This is how a business is born.',
      'Tip: stir with the long ladle and breathe through your sleeve. The steam is half the draught and all of the headache.',
      'Joke: the pots are all labelled. The labels are all different. The contents are all the same.',
    ],
    parts: boilingParts(),
  },
];

export const GNOMEZ3_SITES_B: PrefabDef[] = [
  ...MAST, ...MAST_ANNEXES, ...FENCE_GATE, ...FENCE_STALLS, ...GARDEN, ...GARDEN_VIGNETTES, ...GARDEN_WINGS,
];
