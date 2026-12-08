// Sprite baker: renders a prefab's colour and normal passes offscreen, runs the style post-pass, keeps the result in memory.
// STUB (foundation). Owned by the bake issue.
import type { PrefabDef } from '../types';
import type { SpriteOptions, SpriteSheet, SpriteSheetOptions } from './types';

/** The styled sprite as a canvas (cached; do not draw on it), or null without WebGL / unknown id. */
export function bakePrefabSprite(idOrDef: string | PrefabDef, opts: SpriteOptions = {}): HTMLCanvasElement | null {
  void idOrDef; void opts;
  return null;
}

/** The styled sprite as a data URL (cached), or null. */
export function prefabSprite(idOrDef: string | PrefabDef, opts: SpriteOptions = {}): string | null {
  void idOrDef; void opts;
  return null;
}

/** <img class="prefab-icon"> sized px CSS pixels (baked at 2x), or the emoji in a <span class="prefab-icon">. */
export function prefabSpriteElement(id: string | undefined, fallbackEmoji: string, px = 24, opts: Omit<SpriteOptions, 'size'> = {}): HTMLElement {
  void id; void px; void opts;
  const span = document.createElement('span');
  span.className = 'prefab-icon';
  span.textContent = fallbackEmoji;
  return span;
}

/** A turntable sprite sheet (cached), or null. */
export function prefabSpriteSheet(idOrDef: string | PrefabDef, opts: SpriteSheetOptions = {}): SpriteSheet | null {
  void idOrDef; void opts;
  return null;
}

/** Bakes sprites in idle-time chunks so a later prefabSprite() is a cache hit. Returns cancel. */
export function prewarmPrefabSprites(ids: readonly string[], opts: SpriteOptions & { chunkSize?: number } = {}): () => void {
  void ids; void opts;
  return () => {};
}

/** Drops every cached sprite (frees memory). */
export function clearPrefabSprites(): void {}
