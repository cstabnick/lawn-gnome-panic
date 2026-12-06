import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { materialKey } from './materialKey';

function base(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color: 0x44aa44, roughness: 0.8, metalness: 0.1 });
}

describe('materialKey', () => {
  it('gives equal materials the same key', () => {
    expect(materialKey(base())).toBe(materialKey(base()));
  });

  it('ignores uuid, name and userData', () => {
    const a = base();
    const b = base();
    b.name = 'something';
    b.userData = { x: 1 };
    expect(materialKey(a)).toBe(materialKey(b));
  });

  it('gives a clone with the same parameters the same key', () => {
    const tex = new THREE.Texture();
    const a = base();
    a.map = tex;
    a.emissive.set(0x112233);
    a.emissiveIntensity = 0.5;
    const c = a.clone();
    expect(c.uuid).not.toBe(a.uuid);
    expect(materialKey(c)).toBe(materialKey(a));
  });

  it('changes the key when each listed field changes', () => {
    const k0 = materialKey(base());
    const variants: [string, THREE.Material][] = [
      ['type', new THREE.MeshBasicMaterial({ color: 0x44aa44 })],
      ['side', (() => { const m = base(); m.side = THREE.DoubleSide; return m; })()],
      ['transparent', (() => { const m = base(); m.transparent = true; return m; })()],
      ['opacity', (() => { const m = base(); m.opacity = 0.5; return m; })()],
      ['depthWrite', (() => { const m = base(); m.depthWrite = false; return m; })()],
      ['vertexColors', (() => { const m = base(); m.vertexColors = true; return m; })()],
      ['color', new THREE.MeshStandardMaterial({ color: 0xaa4444, roughness: 0.8, metalness: 0.1 })],
      ['emissive', (() => { const m = base(); m.emissive.set(0x0000ff); return m; })()],
      ['emissiveIntensity', (() => { const m = base(); m.emissiveIntensity = 2; return m; })()],
      ['roughness', (() => { const m = base(); m.roughness = 0.2; return m; })()],
      ['metalness', (() => { const m = base(); m.metalness = 0.9; return m; })()],
      ['map', (() => { const m = base(); m.map = new THREE.Texture(); return m; })()],
      ['normalMap', (() => { const m = base(); m.normalMap = new THREE.Texture(); return m; })()],
      ['aoMap', (() => { const m = base(); m.aoMap = new THREE.Texture(); return m; })()],
      ['roughnessMap', (() => { const m = base(); m.roughnessMap = new THREE.Texture(); return m; })()],
      ['metalnessMap', (() => { const m = base(); m.metalnessMap = new THREE.Texture(); return m; })()],
      ['emissiveMap', (() => { const m = base(); m.emissiveMap = new THREE.Texture(); return m; })()],
      ['flatShading', (() => { const m = base(); m.flatShading = true; return m; })()],
      ['toneMapped', (() => { const m = base(); m.toneMapped = false; return m; })()],
      ['fog', (() => { const m = base(); m.fog = false; return m; })()],
    ];
    for (const [field, m] of variants) {
      expect(materialKey(m), field).not.toBe(k0);
    }
  });

  it('changes the key when a texture is a different object', () => {
    const tex = new THREE.Texture();
    const a = base();
    a.map = tex;
    const b = base();
    b.map = new THREE.Texture();
    expect(materialKey(a)).not.toBe(materialKey(b));
  });

  it('shares the key when the same texture object is used', () => {
    const tex = new THREE.Texture();
    const a = base();
    a.map = tex;
    const b = base();
    b.map = tex;
    expect(materialKey(a)).toBe(materialKey(b));
  });
});
