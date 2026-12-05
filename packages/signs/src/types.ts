export const SHAPES = ['board', 'plaque', 'banner', 'hanging', 'neon', 'enamel', 'awning', 'poletop'] as const;
export type SignShape = (typeof SHAPES)[number];

export const BORDERS = ['none', 'thin', 'thick', 'double', 'dashed', 'rivets', 'scallop'] as const;
export type SignBorder = (typeof BORDERS)[number];

export const FONTS = ['serif', 'sans', 'slab', 'script', 'condensed', 'mono', 'display'] as const;
export type SignFont = (typeof FONTS)[number];

export interface SignPalette { name: string; bg: string; ink: string; accent: string; border: string }

/** Any part left out is chosen from the seed. `palette` is a palette name from `PALETTES`. */
export interface SignTheme { shape?: SignShape; palette?: string; border?: SignBorder; font?: SignFont }

export interface SignRequest {
  seed: number;
  text: string;
  theme?: SignTheme;
  /** Layout box, in the caller's units (e.g. metres). Origin top-left, y down. Defaults to the shape's own proportions at width 1. */
  width?: number;
  height?: number;
}

/** One line of text. (x, y) is the centre of the line, in box units; `size` is the font size in box units. */
export interface GlyphRun {
  text: string;
  x: number;
  y: number;
  size: number;
  /** Largest width the line may take, in box units (the game shrinks the size if its real font measures wider). */
  maxWidth: number;
  /** CSS font stack, weight and italic: ready for `ctx.font` once the size is put in. */
  family: string;
  weight: number;
  italic: boolean;
  colour: string;
  /** Neon: draw a soft glow of `colour` behind the text. */
  glow: boolean;
}

export type Outline = 'rect' | 'round' | 'swallow' | 'oval' | 'scallop';

/** Extra shapes, in box units, painted in order after the background. */
export type Decor =
  | { kind: 'stripes'; colour: string; count: number; y0: number; y1: number }
  | { kind: 'hanger'; x: number; y0: number; y1: number; colour: string }
  | { kind: 'rivet'; x: number; y: number; r: number; colour: string }
  | { kind: 'rect'; x: number; y: number; w: number; h: number; colour: string };

export interface SignFace {
  seed: number;
  shape: SignShape;
  border: SignBorder;
  font: SignFont;
  palette: SignPalette;
  width: number;
  height: number;
  outline: Outline;
  /** Border line width in box units (0 for `none`). */
  borderWidth: number;
  decor: Decor[];
  glyphs: GlyphRun[];
}
