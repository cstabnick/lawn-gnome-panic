// Contract for the prefab sprite baker: style presets and pure helpers (no WebGL, no DOM).
// A sprite is a 2D picture of a prefab baked once from its 3D model and kept in memory, run through a style shader.
import type { Swatch } from '../palette';

/** Base looks. plain: lit model as-is. toon: flat colour bands + outline. ink: black-and-white cel shading + outline.
 *  pixel: low-res pixel art with a reduced palette + 1-art-pixel outline. mono: greyscale, no outline. */
export type SpriteStyleName = 'plain' | 'toon' | 'ink' | 'pixel' | 'mono';

export const SPRITE_STYLE_NAMES: readonly SpriteStyleName[] = ['plain', 'toon', 'ink', 'pixel', 'mono'];

export interface SpriteStyle {
  name: SpriteStyleName;
  /** Outline width in output pixels (for 'pixel': in art pixels). 0 = none. */
  outline?: number;
  /** Outline colour 0xRRGGBB. */
  outlineColor?: number;
  /** 'pixel' only: output pixels per art pixel (>= 1). */
  pixelSize?: number;
  /** Colour/shade bands per channel ('toon', 'ink', 'pixel'). 0 = no quantising. */
  bands?: number;
  /** 0 = greyscale, 1 = unchanged, > 1 = punchier. */
  saturation?: number;
  /** Draw inner crease lines where the surface normal turns sharply (toon, ink). 0..1 threshold strength, 0 = off. */
  creases?: number;
}

export type ResolvedSpriteStyle = Required<SpriteStyle>;

export const SPRITE_STYLES: Record<SpriteStyleName, ResolvedSpriteStyle> = {
  plain: { name: 'plain', outline: 0, outlineColor: 0x1a1410, pixelSize: 1, bands: 0, saturation: 1, creases: 0 },
  toon: { name: 'toon', outline: 2, outlineColor: 0x1a1410, pixelSize: 1, bands: 4, saturation: 1.25, creases: 0.5 },
  ink: { name: 'ink', outline: 2, outlineColor: 0x000000, pixelSize: 1, bands: 3, saturation: 0, creases: 0.6 },
  pixel: { name: 'pixel', outline: 1, outlineColor: 0x14100c, pixelSize: 4, bands: 5, saturation: 1.15, creases: 0 },
  mono: { name: 'mono', outline: 0, outlineColor: 0x000000, pixelSize: 1, bands: 0, saturation: 0, creases: 0 },
};

/** A preset name or a partial style (missing fields come from the preset of its `name`). Undefined = 'plain'. */
export function resolveSpriteStyle(style?: SpriteStyleName | SpriteStyle): ResolvedSpriteStyle {
  if (!style) return { ...SPRITE_STYLES.plain };
  if (typeof style === 'string') return { ...(SPRITE_STYLES[style] ?? SPRITE_STYLES.plain) };
  const base = SPRITE_STYLES[style.name] ?? SPRITE_STYLES.plain;
  const out: ResolvedSpriteStyle = { ...base };
  for (const k of Object.keys(style) as (keyof SpriteStyle)[]) {
    const v = style[k];
    if (v !== undefined) (out as unknown as Record<string, unknown>)[k] = v;
  }
  out.outline = Math.max(0, out.outline);
  out.pixelSize = Math.max(1, Math.round(out.pixelSize));
  out.bands = Math.max(0, Math.round(out.bands));
  out.creases = Math.min(1, Math.max(0, out.creases));
  return out;
}

export function spriteStyleKey(s: ResolvedSpriteStyle): string {
  return [s.name, s.outline, s.outlineColor.toString(16), s.pixelSize, s.bands, s.saturation, s.creases].join(',');
}

export interface SpriteOptions {
  /** Pixel size of the square picture. Default 64. Draw it at half that on screen for crisp hi-DPI. */
  size?: number;
  /** Look. Default 'plain'. */
  style?: SpriteStyleName | SpriteStyle;
  tint?: Swatch | number;
  /** View yaw in degrees. Default 35. */
  yaw?: number;
  /** Tells apart pictures of one id that differ otherwise (a damage level). */
  variant?: string;
}

export interface SpriteSheetOptions extends SpriteOptions {
  /** Number of turntable frames, evenly spaced over 360 degrees starting at `yaw`. Default 8. */
  frames?: number;
}

export interface SpriteSheet {
  /** One row of `frames` cells, each `frameSize` x `frameSize`. */
  canvas: HTMLCanvasElement;
  frames: number;
  frameSize: number;
}

/** Cache key of one baked sprite. */
export function spriteKey(id: string, opts: SpriteOptions = {}): string {
  const s = resolveSpriteStyle(opts.style);
  return `${id}|${opts.size ?? 64}|${opts.tint ?? ''}|${opts.yaw ?? 35}|${opts.variant ?? ''}|${spriteStyleKey(s)}`;
}
