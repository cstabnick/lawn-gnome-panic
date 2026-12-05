// Gnome Theft Auto (FX08, D8): Saucer Court's garden-object parts (saucer-rim roof edge, watering-can water tank).
import type { PrefabDef } from '../types';

const POT = 0xd08a5c;      // terracotta
const POT_DARK = 0x8f4524; // the shadow under the lip
const GLAZE = 0xe8d6b0;    // pale glaze stripes
const STEEL = 0x6b7378;    // legs, rim, ladder
const GREEN = 0x5f9e6e;    // the tank's paint

export const GTA_SAUCER_COURT_KIT: readonly PrefabDef[] = [
  {
    id: 'saucer-rim-roof-edge', name: 'Saucer-Rim Roof Edge', category: 'prop', uses: ['place'],
    tags: ['gta', 'saucer', 'court', 'rim', 'parapet', 'roofline', 'terracotta', 'glaze', 'building'], emoji: [],
    tint: POT,
    footprint: { r: 1.25, h: 0.3 },
    about: 'Gnome Theft Auto: a stretch of plant-saucer rim used as a roof parapet. 2.5 long along x (lay several end to end), 0.3 deep, about 0.26 tall: a shallow dished lip (tint) on a dark shadow band with pale glaze dashes. Front on +z, base on y 0.',
    examine: [
      'A flat plant-saucer rim, laid along the top of the wall as a parapet. It has been catching rain for years and has never once been asked to hold any.',
      'Saucer Court takes its roofline from the saucer under a flower pot: shallow, wide, and meant to be overlooked.',
      'The glaze dashes are where the last tenant put his mug down.',
      'Tip: it is a lip, not a railing. The council says so on a plate. The plate fell off.',
    ],
    parts: [
      { s: 'box', d: [2.5, 0.08, 0.26], at: [0, 0.04, 0], c: POT_DARK, name: 'band' },
      { s: 'box', d: [2.5, 0.09, 0.3], at: [0, 0.125, 0], c: 'tint', name: 'dish' },
      { s: 'cyl', d: [0.085, 0.085, 2.5], at: [0, 0.2, 0.1], rot: [0, 0, 90], c: 'tint', seg: 8, name: 'lip' },
      { s: 'cyl', d: [0.09, 0.09, 0.07], at: [-0.8, 0.2, 0.1], rot: [0, 0, 90], c: GLAZE, seg: 8 },
      { s: 'cyl', d: [0.09, 0.09, 0.07], at: [0, 0.2, 0.1], rot: [0, 0, 90], c: GLAZE, seg: 8 },
      { s: 'cyl', d: [0.09, 0.09, 0.07], at: [0.8, 0.2, 0.1], rot: [0, 0, 90], c: GLAZE, seg: 8 },
    ],
  },
  {
    id: 'watering-can-water-tank', name: 'Watering-Can Water Tank', category: 'prop', uses: ['place'],
    tags: ['gta', 'saucer', 'court', 'tank', 'water', 'watering', 'can', 'rooftop', 'spout', 'rose', 'ladder', 'building'], emoji: [],
    tint: GREEN,
    footprint: { r: 1.4, h: 4 },
    about: 'Gnome Theft Auto: a giant green watering can on four steel legs, the building\'s water tank. About 4 tall and 2.2 across the body; the spout and its rose point +z (toward the courtyard); a ladder runs up one side to the handle. Base on y 0.',
    examine: [
      'A watering can the size of a garden shed, on four legs, with a rose on the spout and a ladder up the side.',
      'It is the water tank for the flats. Nobody has ever climbed up to see whether it is full, which is the usual way of knowing.',
      'The spout points at the courtyard. The courtyard saucer has been waiting for it since the day they built it.',
      'Tip: it has never watered anything. It is thinking about it.',
    ],
    parts: [
      { s: 'cyl', d: [0.08, 0.08, 1.7], at: [-0.8, 0.85, -0.6], c: STEEL, seg: 6, name: 'leg' },
      { s: 'cyl', d: [0.08, 0.08, 1.7], at: [0.8, 0.85, -0.6], c: STEEL, seg: 6 },
      { s: 'cyl', d: [0.08, 0.08, 1.7], at: [-0.8, 0.85, 0.6], c: STEEL, seg: 6 },
      { s: 'cyl', d: [0.08, 0.08, 1.7], at: [0.8, 0.85, 0.6], c: STEEL, seg: 6 },
      { s: 'box', d: [1.7, 0.08, 0.08], at: [0, 0.6, 0.6], c: STEEL, name: 'brace' },
      { s: 'box', d: [1.7, 0.08, 0.08], at: [0, 0.6, -0.6], c: STEEL },
      { s: 'box', d: [0.08, 0.08, 1.3], at: [-0.8, 1.0, 0], c: STEEL },
      { s: 'box', d: [0.08, 0.08, 1.3], at: [0.8, 1.0, 0], c: STEEL },
      { s: 'cyl', d: [1.1, 1.1, 1.6], at: [0, 2.5, 0], c: 'tint', seg: 12, name: 'body' },
      { s: 'ring', d: [1.1, 0.06], at: [0, 3.3, 0], rot: [90, 0, 0], c: STEEL, seg: 12, name: 'rim-band' },
      { s: 'ring', d: [1.1, 0.06], at: [0, 1.75, 0], rot: [90, 0, 0], c: STEEL, seg: 12 },
      { s: 'cyl', d: [0.9, 0.9, 0.08], at: [0, 3.3, 0], c: 0x4f7f5a, seg: 12, name: 'lid' },
      { s: 'ring', d: [0.8, 0.07, 180], at: [0, 3.3, 0], rot: [0, 90, 0], c: STEEL, seg: 8, name: 'handle' },
      { s: 'cyl', d: [0.1, 0.22, 1.6], at: [0, 2.4, 1.6], rot: [50, 0, 0], c: 'tint', seg: 8, name: 'spout' },
      { s: 'cyl', d: [0.34, 0.34, 0.1], at: [0, 2.92, 2.22], rot: [50, 0, 0], c: STEEL, seg: 10, name: 'rose' },
      { s: 'ball', d: [0.07], at: [0, 2.96, 2.28], c: 0x20262a, seg: 6, name: 'hole' },
      { s: 'box', d: [0.07, 3.2, 0.07], at: [-1.3, 1.6, -0.3], c: STEEL, name: 'rail' },
      { s: 'box', d: [0.07, 3.2, 0.07], at: [-1.3, 1.6, 0.3], c: STEEL },
      { s: 'box', d: [0.05, 0.05, 0.6], at: [-1.3, 0.5, 0], c: STEEL, name: 'rung' },
      { s: 'box', d: [0.05, 0.05, 0.6], at: [-1.3, 1.0, 0], c: STEEL },
      { s: 'box', d: [0.05, 0.05, 0.6], at: [-1.3, 1.5, 0], c: STEEL },
      { s: 'box', d: [0.05, 0.05, 0.6], at: [-1.3, 2.0, 0], c: STEEL },
      { s: 'box', d: [0.05, 0.05, 0.6], at: [-1.3, 2.5, 0], c: STEEL },
      { s: 'box', d: [0.05, 0.05, 0.6], at: [-1.3, 3.0, 0], c: STEEL },
    ],
  },
];
