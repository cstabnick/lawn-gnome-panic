// Gnome Theft Auto: Hedgeworth Links dressing (batch 3 review FX16): the golf umbrella, the tee kit, rough grass.
import type { Part, PrefabDef, Vec3 } from '../types';

const DEG = Math.PI / 180;

/** Rotation (degrees) that tips a part's local +y axis outward at azimuth `yaw` by `tilt` (Ry(yaw) * Rx(tilt)),
 * so a blade or stalk can lean without its base lifting off the ground. Same solve as gta-golf-plants.ts. */
function leanRot(yaw: number, tilt: number): Vec3 {
  const sa = Math.sin(yaw * DEG), ca = Math.cos(yaw * DEG);
  const st = Math.sin(tilt * DEG), ct = Math.cos(tilt * DEG);
  const x = Math.atan2(st, ca * ct);
  const y = Math.asin(sa * ct);
  const z = Math.atan2(-sa * st, ca);
  return [x / DEG, y / DEG, z / DEG];
}

// A golf umbrella lying on its side, canopy open toward -x. The canopy is a squashed cone turned so its axis runs
// along x; its widest rim (radius 0.45) is the lowest edge and touches y = 0. Total length about 1.0 (x).
const umbrellaParts: Part[] = [
  { s: 'cyl', d: [0.45, 0.08, 0.3], at: [-0.36, 0.45, 0], rot: [0, 0, 90], c: 'tint', seg: 8 },
  { s: 'ring', d: [0.45, 0.025], at: [-0.51, 0.45, 0], rot: [0, 90, 0], c: 'white' },   // white rim
  { s: 'ring', d: [0.34, 0.018], at: [-0.42, 0.45, 0], rot: [0, 90, 0], c: 'white' },   // white panel seam
  { s: 'cyl', d: [0.02, 0.02, 0.7], at: [0.09, 0.45, 0], rot: [0, 0, 90], c: 'iron-dark', seg: 6 },  // shaft
  { s: 'ring', d: [0.07, 0.02], at: [0.44, 0.38, 0], c: 'leather' },                    // J hook handle
];

// A tee marker that is a thimble standing open end down: a tapered steel body, a rounded top, four dimple rings.
const thimbleParts: Part[] = [
  { s: 'cyl', d: [0.11, 0.13, 0.24], at: [0, 0.12, 0], c: 'steel', seg: 10 },
  { s: 'ball', d: [0.11], at: [0, 0.24, 0], scale: [1, 0.55, 1], c: 'steel', seg: 10 },
];
for (const y of [0.05, 0.1, 0.15, 0.2]) {
  const r = 0.13 - 0.02 * (y / 0.24);
  thimbleParts.push({ s: 'ring', d: [r, 0.006], at: [0, y, 0], rot: [90, 0, 0], c: 'iron-dark' });
}

// Rough grass: eight thin blades rising from y = 0 with no soil base, leaning outward. Three carry an oat-like head.
const grassParts: Part[] = [];
for (let i = 0; i < 8; i++) {
  const a = i * 45 + 10;
  const lean = 12 + (i % 4) * 5;
  const h = 0.9 + (i % 3) * 0.1;
  const sa = Math.sin(a * DEG), ca = Math.cos(a * DEG);
  const sl = Math.sin(lean * DEG), cl = Math.cos(lean * DEG);
  // The blade's axis: straight up, tipped outward at azimuth a. Base sits on the ground at radius 0.03.
  const base: Vec3 = [0.03 * sa, 0, 0.03 * ca];
  const up: Vec3 = [sa * sl, cl, ca * sl];
  const at = (t: number): Vec3 => [base[0] + up[0] * t, base[1] + up[1] * t, base[2] + up[2] * t];
  const colour = i % 3 === 2 ? 'straw' : i % 2 ? 'moss' : 'leaf';
  grassParts.push({ s: 'cone', d: [0.025, h], at: at(h / 2), rot: leanRot(a, lean), c: colour, seg: 5 });
  if (i % 3 === 0) {
    grassParts.push({ s: 'ball', d: [0.035], at: at(h * 0.9), scale: [1, 1.5, 1], c: 'straw', seg: 6 });
  }
}

export const GTA_GOLF_DRESSING: PrefabDef[] = [
  {
    id: 'golf-umbrella-drying', name: 'Golf Umbrella (Drying)', category: 'prop', uses: ['place'],
    tags: ['umbrella', 'brolly', 'golf', 'parasol', 'canopy', 'blue', 'drying'], emoji: ['🌂'],
    tint: 0x2e4a7a,
    about: 'A golf umbrella half open and lying on its side, drying on the course. Canopy in club blue (tint), white seams, dark iron shaft, leather J hook. Pass tint to recolour the canopy.',
    examine: [
      'A blue dome of cloth on a dark stick, lying on its side with its mouth open to the sky.',
      'The Planting says a dry gnome is a happy gnome. Nobody recalls who taught it, or whether it was raining.',
      'The hook at the end is good for hanging a gnome by the collar. That is not what it is for, but it has been tried.',
      'White seams run round the canopy like the rings on a very old tree, and they count the years of use.',
      'Half open and drying on the grass, it has the air of a mushroom that gave up halfway through growing.',
      'Blue cloth, white seams, and a great deal of string tangled underneath. Gnomes call it a brolly and are wrong about the rain.',
    ],
    parts: umbrellaParts,
  },
  {
    id: 'thimble-tee-marker', name: 'Thimble Tee Marker', category: 'prop', uses: ['place'],
    tags: ['tee', 'marker', 'golf', 'helm', 'silver', 'thimble', 'start'], emoji: [],
    about: 'A silver helm standing open end down on the tee, with four dimple rings. Stands on y = 0, about 0.3 tall. No tint: the body is steel.',
    examine: [
      'A silver helm standing upside down on the grass, its open end down, with tiny dents round its middle.',
      'Gnome law says a helm set on the grass marks where the first swing begins. Gnomes do not swing at helms.',
      'It is hollow underneath, so it makes a fine place to hide a seed for later, if no one is looking.',
      'Cold to the touch, with a ring of little dimples that catch the light like the scales on a fish.',
      'Too small to wear and too heavy to lose, which is why the tee is marked with one.',
      'Gnome rhyme: put your helm down, put it right, stand behind it, out of sight.',
    ],
    parts: thimbleParts,
  },
  {
    id: 'seed-head-grass', name: 'Seed-Head Grass', category: 'prop', uses: ['place'],
    tags: ['grass', 'rough', 'wild', 'seed', 'oat', 'tuft', 'long'], emoji: ['🌾'],
    about: 'A tuft of tall wild rough grass with no soil base: eight blades in two greens and straw, three topped with oat seed heads. Blades start at y = 0. Scale 0.8 to 1.6.',
    examine: [
      'A tuft of tall wild grass rising straight out of the ground, with no roots or soil under it. It simply grows there.',
      'Oats on top, pale gold and nodding, which the Planting says are for the birds. The birds say the same.',
      'Walk through rough like this and you will come out with seeds in your beard. Every gnome learns this once.',
      'Wild grass has no owner. The rough does not care who takes its seed, provided they take it somewhere else.',
      'Two greens and a straw, leaning out in every direction as if all of them are listening for something.',
      'Lost balls are often found in the rough. Lost gnomes are found in the grass just beside it.',
    ],
    parts: grassParts,
  },
];
