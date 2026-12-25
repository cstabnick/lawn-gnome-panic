import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createGnomeLod, GNOME_LOD_HEIGHT } from './lod';
import { GNORMAN_LOOK } from './types';

function meshes(root: THREE.Object3D): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) out.push(o);
  });
  return out;
}

function colours(m: THREE.Mesh): Set<string> {
  const c = m.geometry.getAttribute('color');
  const s = new Set<string>();
  for (let i = 0; i < c.count; i++) s.add(`${c.getX(i).toFixed(3)},${c.getY(i).toFixed(3)},${c.getZ(i).toFixed(3)}`);
  return s;
}

describe('createGnomeLod', () => {
  it('is about 1.7 m tall with feet at the ground', () => {
    const lod = createGnomeLod(GNORMAN_LOOK);
    const box = new THREE.Box3().setFromObject(lod.object);
    expect(box.max.y - box.min.y).toBeCloseTo(GNOME_LOD_HEIGHT, 1);
    expect(Math.abs(box.min.y)).toBeLessThan(0.05);
  });

  it('is one mesh under 250 triangles', () => {
    const lod = createGnomeLod({ ...GNORMAN_LOOK, beard: 0xeeeeee });
    const ms = meshes(lod.object);
    expect(ms).toHaveLength(1);
    expect(ms[0]!.geometry.getAttribute('position').count / 3).toBeLessThan(250);
    expect(ms[0]!.geometry.getAttribute('position').count / 3).toBeGreaterThan(80);
  });

  it('hatless has no hat and a different tint', () => {
    const hat = createGnomeLod(GNORMAN_LOOK);
    const bare = createGnomeLod(GNORMAN_LOOK, { hatless: true });
    const hatBox = new THREE.Box3().setFromObject(hat.object);
    const bareBox = new THREE.Box3().setFromObject(bare.object);
    expect(bareBox.max.y).toBeLessThan(hatBox.max.y - 0.1);
    expect(colours(meshes(bare.object)[0]!)).not.toEqual(colours(meshes(hat.object)[0]!));
  });

  it('shares one material, updates and disposes without throwing', () => {
    const a = createGnomeLod(GNORMAN_LOOK);
    const b = createGnomeLod({ ...GNORMAN_LOOK, hat: 0x00ff00 });
    expect(meshes(a.object)[0]!.material).toBe(meshes(b.object)[0]!.material);
    for (let i = 0; i < 20; i++) a.update(4, 0.05);
    expect(a.object.position.y).toBeLessThanOrEqual(0.031);
    expect(() => a.dispose()).not.toThrow();
    expect(() => b.dispose()).not.toThrow();
  });
});
