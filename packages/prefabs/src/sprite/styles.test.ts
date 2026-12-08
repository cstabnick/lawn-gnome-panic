import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { applyStyleUniforms, createStyleMaterial, STYLE_MODE } from './styles';
import { resolveSpriteStyle, spriteKey, SPRITE_STYLES } from './types';

describe('createStyleMaterial', () => {
  it('has every style uniform', () => {
    const mat = createStyleMaterial();
    for (const name of ['uColor', 'uNormal', 'uSize', 'uMode', 'uOutline', 'uOutlineColor', 'uPixelSize', 'uBands', 'uSaturation', 'uCreases']) {
      expect(mat.uniforms).toHaveProperty(name);
    }
    expect(mat.uniforms.uSize.value).toBe(64);
    expect(mat.uniforms.uMode.value).toBe(0);
    expect(mat.uniforms.uPixelSize.value).toBe(1);
    expect(mat.uniforms.uSaturation.value).toBe(1);
    expect(mat.depthTest).toBe(false);
    expect(mat.depthWrite).toBe(false);
  });

  it('fragment shader ends with the sRGB encode include', () => {
    expect(createStyleMaterial().fragmentShader).toContain('colorspace_fragment');
  });
});

describe('applyStyleUniforms', () => {
  it('writes the ink style into the uniforms', () => {
    const mat = createStyleMaterial();
    applyStyleUniforms(mat, resolveSpriteStyle('ink'), new THREE.Texture(), new THREE.Texture(), 128);
    expect(mat.uniforms.uMode.value).toBe(2);
    expect(mat.uniforms.uSize.value).toBe(128);
    expect(mat.uniforms.uOutline.value).toBe(2);
    expect(mat.uniforms.uBands.value).toBe(3);
    expect(mat.uniforms.uSaturation.value).toBe(0);
    expect((mat.uniforms.uOutlineColor.value as THREE.Color).getHex()).toBe(SPRITE_STYLES.ink.outlineColor);
  });

  it('sets the pixel size for the pixel style', () => {
    const mat = createStyleMaterial();
    applyStyleUniforms(mat, resolveSpriteStyle('pixel'), new THREE.Texture(), new THREE.Texture(), 64);
    expect(mat.uniforms.uPixelSize.value).toBe(4);
    expect(mat.uniforms.uMode.value).toBe(STYLE_MODE.pixel);
  });

  it('maps every style name to its mode', () => {
    const mat = createStyleMaterial();
    for (const name of Object.keys(STYLE_MODE) as (keyof typeof STYLE_MODE)[]) {
      applyStyleUniforms(mat, resolveSpriteStyle(name), new THREE.Texture(), new THREE.Texture(), 64);
      expect(mat.uniforms.uMode.value).toBe(STYLE_MODE[name]);
    }
  });
});

describe('style keys', () => {
  it('keeps toon bands when outline is overridden to 0', () => {
    const s = resolveSpriteStyle({ name: 'toon', outline: 0 });
    expect(s.outline).toBe(0);
    expect(s.bands).toBe(SPRITE_STYLES.toon.bands);
  });

  it('gives different sprite keys for different styles', () => {
    expect(spriteKey('x', { style: 'ink' })).not.toBe(spriteKey('x', { style: 'toon' }));
  });
});
