import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createSites } from './sites';
import type { PlacedSite } from '../game/types';

const site: PlacedSite = { id: 'water-butt', tileX: 1000, tileY: 1000, rot: 2, seed: 99, faction: -1 };

describe('createSites', () => {
  it('builds near, exposes colliders, drops far', () => {
    const scene = new THREE.Scene();
    const v = createSites(scene, [site], () => 0);
    expect(v.colliders()).toEqual([]);
    v.update({ x: 0, y: 0, z: 0 }, 1000, 1000);
    expect(scene.getObjectByName('site-water-butt')).toBeTruthy();
    const c = v.colliders();
    expect(c.length).toBeGreaterThan(0);
    for (const b of c) { expect(b.maxX).toBeGreaterThan(b.minX); expect(b.maxY).toBeGreaterThan(b.minY); }
    v.setLit('water-butt', true);
    v.update({ x: 5000, y: 0, z: 5000 }, 1000, 1000);
    expect(scene.getObjectByName('site-water-butt')).toBeFalsy();
    expect(v.colliders()).toEqual([]);
    v.dispose();
  });
});
