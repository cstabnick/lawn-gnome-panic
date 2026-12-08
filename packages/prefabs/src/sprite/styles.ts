// Style post-pass: one fullscreen ShaderMaterial that turns the baked colour + normal passes into the styled sprite.
// STUB (foundation). Owned by the styles issue.
import * as THREE from 'three';
import type { ResolvedSpriteStyle } from './types';

/** Integer for the uMode uniform: plain 0, toon 1, ink 2, pixel 3, mono 4. */
export const STYLE_MODE: Record<ResolvedSpriteStyle['name'], number> = { plain: 0, toon: 1, ink: 2, pixel: 3, mono: 4 };

/** The post-pass material. Create once and reuse. */
export function createStyleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial();
}

/** Points the material at this bake's passes and style. `size` is the output (and pass) size in pixels. */
export function applyStyleUniforms(
  mat: THREE.ShaderMaterial, style: ResolvedSpriteStyle, color: THREE.Texture, normal: THREE.Texture, size: number,
): void {
  void mat; void style; void color; void normal; void size;
}
