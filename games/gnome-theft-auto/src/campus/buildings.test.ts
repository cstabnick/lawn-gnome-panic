import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { homeOf } from '../homes/data';
import { installFakeDom } from '../testing/fakeDom';
import type { Box } from '../types';
import { buildCampusBuildings, buildingFootprint, campusDressing } from './buildings';
import { CAMPUS, CAMPUS_BUILDINGS } from './types';

const DRIVE = { minX: 946, maxX: 1080, minZ: -204, maxZ: -196 };
const overlaps = (a: Box, r: { minX: number; maxX: number; minZ: number; maxZ: number }): boolean =>
  a.minX < r.maxX && a.maxX > r.minX && a.minZ < r.maxZ && a.maxZ > r.minZ;
const contains = (b: Box, x: number, z: number, m = 0): boolean =>
  x >= b.minX - m && x <= b.maxX + m && z >= b.minZ - m && z <= b.maxZ + m;

describe('Rootwell buildings', () => {
  beforeAll(() => { installFakeDom(); });

  it('makes fourteen colliders (twelve buildings and the two grandstands), all on the campus', () => {
    const boxes: Box[] = [];
    buildCampusBuildings(new THREE.Scene(), boxes);
    expect(boxes).toHaveLength(14);
    for (const b of boxes) {
      expect(b.minX).toBeGreaterThanOrEqual(CAMPUS.site.minX);
      expect(b.maxX).toBeLessThanOrEqual(CAMPUS.site.maxX);
      expect(b.minZ).toBeGreaterThanOrEqual(CAMPUS.site.minZ);
      expect(b.maxZ).toBeLessThanOrEqual(CAMPUS.site.maxZ);
    }
  });

  it('keeps colliders off the quad, the drive and each other', () => {
    const boxes: Box[] = [];
    buildCampusBuildings(new THREE.Scene(), boxes);
    boxes.forEach((b, i) => {
      expect(overlaps(b, CAMPUS.quad), `collider ${i} on the quad`).toBe(false);
      expect(overlaps(b, DRIVE), `collider ${i} on the drive`).toBe(false);
      boxes.forEach((o, j) => {
        if (j > i) expect(overlaps(b, o), `colliders ${i} and ${j} overlap`).toBe(false);
      });
    });
  });

  it('leaves every front door outside the colliders', () => {
    const boxes: Box[] = [];
    buildCampusBuildings(new THREE.Scene(), boxes);
    for (const b of CAMPUS_BUILDINGS) {
      for (const box of boxes) {
        expect(contains(box, b.door.x, b.door.z, 0.6), `${b.id} door blocked`).toBe(false);
      }
    }
  });

  it('turns the footprint for a building facing east or west', () => {
    const trencher = CAMPUS_BUILDINGS.find((b) => b.id === 'trencher')!;
    expect(buildingFootprint(trencher)).toEqual({ minX: 1233, maxX: 1257, minZ: -230, maxZ: -200 });
  });

  it('registers the Dean\'s door at his lodge', () => {
    buildCampusBuildings(new THREE.Scene(), []);
    expect(homeOf('lovage')!.door).not.toBeNull();
  });

  it('gives the Clod a lettered fascia, a turnstile and posters instead of a signpost', () => {
    const scene = new THREE.Scene();
    buildCampusBuildings(scene, []);
    const dressing = campusDressing();
    expect(dressing.some((p) => p.prefab === 'signpost')).toBe(false);
    expect(dressing.some((p) => p.prefab === 'clod-turnstile')).toBe(true);
    const named = (name: string): THREE.Object3D[] => {
      const out: THREE.Object3D[] = [];
      scene.traverse((o) => { if (o.name === name) out.push(o); });
      return out;
    };
    const fascia = named('clod-fascia');
    expect(fascia).toHaveLength(1);
    expect(fascia[0].userData.text).toBe('THE CLOD');
    expect(named('clod-poster')).toHaveLength(4);
    expect(named('clod-poster').map((p) => p.userData.text as string).some((t) => t.includes('POSTPONED'))).toBe(true);
    expect(named('clod-hatch-plate')).toHaveLength(2);
  });

  it('stands every window row on its building\'s wall, inside none of the footprints', () => {
    const rows = campusDressing().filter((p) => p.prefab === 'rootwell-window-row');
    expect(rows.length).toBeGreaterThan(20);
    const rects = CAMPUS_BUILDINGS.filter((b) => b.id !== 'the-clod').map((b) => buildingFootprint(b));
    const dist = (r: { minX: number; maxX: number; minZ: number; maxZ: number }, x: number, z: number): number =>
      Math.hypot(Math.max(r.minX - x, 0, x - r.maxX), Math.max(r.minZ - z, 0, z - r.maxZ));
    for (const row of rows) {
      const c = Math.cos(row.yaw), s = Math.sin(row.yaw);
      // The centre and both ends of the 9 m row.
      for (const t of [-4.5, 0, 4.5]) {
        const x = row.x + c * t, z = row.z - s * t;
        const ds = rects.map((r) => dist(r, x, z));
        expect(Math.min(...ds), `row at ${row.x},${row.z} (t ${t}) stands off its wall`).toBeLessThanOrEqual(0.2);
        // Outside every footprint: a point inside a rectangle is at distance 0.
        expect(Math.min(...ds), `row at ${row.x},${row.z} (t ${t}) is inside a building`).toBeGreaterThan(0);
      }
      // The row's centre is on the wall of exactly one building.
      expect(rects.filter((r) => dist(r, row.x, row.z) <= 0.2)).toHaveLength(1);
    }
  });

  it('keeps the dressing off every door spot', () => {
    // (the Clod's turnstile is its door: it stands on the door spot on purpose, and is not solid)
    for (const p of campusDressing().filter((q) => q.prefab !== 'clod-turnstile')) {
      for (const b of CAMPUS_BUILDINGS) {
        expect(Math.hypot(p.x - b.door.x, p.z - b.door.z), `${p.prefab} on ${b.id}'s door`).toBeGreaterThan(1.5);
      }
    }
  });
});
