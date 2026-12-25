import type { SignFont, SignPalette, SignShape } from './types';

export const PALETTES: readonly SignPalette[] = [
  { name: 'chalk', bg: '#262b27', ink: '#f2f0e6', accent: '#d9c36a', border: '#8a6a3e' },
  { name: 'parchment', bg: '#f3ead2', ink: '#2a2420', accent: '#b3322c', border: '#b3322c' },
  { name: 'municipal', bg: '#1f4f8f', ink: '#ffffff', accent: '#e9eef5', border: '#e9eef5' },
  { name: 'brass', bg: '#cbb489', ink: '#3a2c18', accent: '#6e5532', border: '#6e5532' },
  { name: 'claret', bg: '#7a1f2b', ink: '#f6e7b0', accent: '#f6e7b0', border: '#f6e7b0' },
  { name: 'forest', bg: '#1f4a34', ink: '#f1ead0', accent: '#c9a24a', border: '#c9a24a' },
  { name: 'mustard', bg: '#d8a62a', ink: '#2b2110', accent: '#7a4a12', border: '#2b2110' },
  { name: 'enamel-white', bg: '#f4f4ef', ink: '#17335c', accent: '#c4302b', border: '#17335c' },
  { name: 'slate', bg: '#3b4650', ink: '#e6edf2', accent: '#e8a33d', border: '#e6edf2' },
  { name: 'tomato', bg: '#c4382b', ink: '#fff6e3', accent: '#ffd36b', border: '#fff6e3' },
  { name: 'mint', bg: '#bfe3d0', ink: '#14392c', accent: '#2f7d5b', border: '#14392c' },
  { name: 'plum', bg: '#4a2a4f', ink: '#f7e9ff', accent: '#ff9bd1', border: '#ff9bd1' },
];

/** `advance` is the average glyph width as a fraction of the font size, used to wrap without a canvas. */
export const FONT_STACKS: Readonly<Record<SignFont, { family: string; weight: number; italic: boolean; advance: number }>> = {
  serif: { family: 'Georgia, "Times New Roman", serif', weight: 700, italic: false, advance: 0.56 },
  sans: { family: '"Trebuchet MS", Arial, sans-serif', weight: 700, italic: false, advance: 0.56 },
  slab: { family: '"Rockwell", "Courier New", serif', weight: 800, italic: false, advance: 0.6 },
  script: { family: '"Segoe Print", "Comic Sans MS", cursive', weight: 600, italic: true, advance: 0.55 },
  condensed: { family: '"Arial Narrow", Impact, sans-serif', weight: 700, italic: false, advance: 0.44 },
  mono: { family: '"Courier New", monospace', weight: 700, italic: false, advance: 0.6 },
  display: { family: 'Impact, "Arial Black", sans-serif', weight: 900, italic: false, advance: 0.52 },
};

/** Proportions (height / width) a shape takes when the caller gives no box. */
export const SHAPE_ASPECT: Readonly<Record<SignShape, number>> = {
  board: 0.6, plaque: 0.5, banner: 1.3, hanging: 0.55, neon: 0.4, enamel: 0.5, awning: 0.3, poletop: 1,
};
