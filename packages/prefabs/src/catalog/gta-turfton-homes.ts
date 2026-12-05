// Gnome Theft Auto (FX08, D8): Turfton home parts for Kerb Row and Patio Heights (pot-rim cornice, drainage-hole window).
import type { PrefabDef } from '../types';

const POT = 0xc4673f;      // terracotta
const POT_DARK = 0x8f4524; // the recessed band under the lip
const GLAZE = 0xe8d6b0;    // pale glaze stripes
const DEEP = 0x1f2a30;     // the drainage hole's dark glass

export const GTA_TURFTON_HOMES: readonly PrefabDef[] = [
  {
    id: 'pot-rim-cornice', name: 'Pot-Rim Cornice', category: 'prop', uses: ['place'],
    tags: ['gta', 'turfton', 'cornice', 'rim', 'pot', 'terracotta', 'roofline', 'building', 'glaze'], emoji: [],
    tint: POT,
    footprint: { r: 0.5, h: 0.14 },
    about: 'Gnome Theft Auto: a rolled flower-pot rim, used as a roof cornice. 1 unit long along x (scale it to the house width), 0.14 tall, 0.1 deep; a fat rounded lip with pale glaze stripes over a recessed dark band. The lip takes the tint, so a house can glaze it; the front is +z.',
    examine: [
      'A fat terracotta lip, rolled like the rim of a flower pot, laid along the top of a wall as a cornice.',
      'Turfton builds its roofline the way it builds everything else: upside down from a pot, and then stood up again.',
      'The pale stripes are glaze. The council says they are decorative. The pot says they are the water line.',
      'Tip: the Continental hat on top is the roof. The pot underneath is Turfton, and it would like that noted.',
    ],
    parts: [
      { s: 'box', d: [0.96, 0.07, 0.06], at: [0, 0.035, 0], c: POT_DARK, name: 'band' },
      { s: 'cyl', d: [0.045, 0.045, 1.0], at: [0, 0.1, 0.01], rot: [0, 0, 90], c: 'tint', seg: 8, name: 'lip' },
      { s: 'cyl', d: [0.049, 0.049, 0.05], at: [-0.3, 0.1, 0.01], rot: [0, 0, 90], c: GLAZE, seg: 8 },
      { s: 'cyl', d: [0.049, 0.049, 0.05], at: [0, 0.1, 0.01], rot: [0, 0, 90], c: GLAZE, seg: 8 },
      { s: 'cyl', d: [0.049, 0.049, 0.05], at: [0.3, 0.1, 0.01], rot: [0, 0, 90], c: GLAZE, seg: 8 },
    ],
  },
  {
    id: 'drainage-hole-window', name: 'Drainage-Hole Window', category: 'prop', uses: ['place'],
    tags: ['gta', 'turfton', 'window', 'round', 'porthole', 'pot', 'terracotta', 'drainage', 'building'], emoji: [],
    tint: POT,
    footprint: { r: 0.46, h: 0.92 },
    about: 'Gnome Theft Auto: a round window in a terracotta frame, a flower pot\'s drainage hole set into a wall. About 0.9 wide: a thick ring frame (tint), a dark glass disc slightly recessed, a thin glaze line. Front on +z, its centre 0.45 up (the base stands on y 0); mount it 0.03 proud of the wall.',
    examine: [
      'A round window in a thick terracotta ring: the hole in the bottom of a flower pot, with a wall built around it.',
      'It lets in light and, when it rains, very little else. That was the point of the hole.',
      'Saying: every Turfton house has a hole in it somewhere, and the good ones put glass in.',
      'Tip: do not look out of it at the neighbours. They are looking in through theirs.',
    ],
    parts: [
      { s: 'ring', d: [0.38, 0.07], at: [0, 0.45, 0.04], c: 'tint', seg: 16, name: 'frame' },
      { s: 'ring', d: [0.3, 0.012], at: [0, 0.45, 0.085], c: GLAZE, seg: 16, name: 'glaze-line' },
      { s: 'cyl', d: [0.33, 0.33, 0.04], at: [0, 0.45, 0], rot: [90, 0, 0], c: DEEP, seg: 16, name: 'glass' },
    ],
  },
  {
    id: 'kerb-paintbrush', name: 'Kerb Paintbrush', category: 'tool', uses: ['place'],
    tags: ['gta', 'turfton', 'brush', 'paint', 'kerb', 'white', 'council'], emoji: [],
    tint: 0xf5f0e1,
    footprint: { r: 0.3, h: 0.1 },
    about: 'Gnome Theft Auto: a wide flat paintbrush for repainting kerbs, lying on its side: a short wooden handle, a tin ferrule and a fat bristle block wet with tint-coloured paint. About 0.5 long.',
    examine: [
      'A wide flat brush, the width of a kerb stone and about as patient.',
      'Wet with white paint. The kerb it is working on has been white three times this year and has not yet been consulted.',
      'Saying: a kerb is a line you can step over, until somebody paints it.',
      'Tip: it is a brush, not a roller. The council ordered a roller. The roller is in committee.',
    ],
    parts: [
      { s: 'box', d: [0.3, 0.025, 0.03], at: [0.15, 0.02, 0], c: 'wood', name: 'handle' },
      { s: 'box', d: [0.07, 0.04, 0.09], at: [0.33, 0.025, 0], c: 'iron', name: 'ferrule' },
      { s: 'box', d: [0.1, 0.05, 0.12], at: [0.42, 0.027, 0], c: 'tint', name: 'bristles' },
    ],
  },
];
