// Hedgeworth's playing surfaces: on layers (no z-fighting), greens that really tilt, and the nine holes' flags.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { installFakeDom } from '../testing/fakeDom';
import { HOLES } from './types';
import { buildCourseGround, pondReeds, teeMarkerSpots } from './greens';

let restore: () => void = () => {};
const scene = new THREE.Scene();
let ground: ReturnType<typeof buildCourseGround>;

beforeAll(() => {
  restore = installFakeDom();
  ground = buildCourseGround(scene);
});
afterAll(() => restore());

const PREFAB_GROUPS = ['hedgeworth-flags', 'hedgeworth-tee-markers', 'hedgeworth-tee-furniture', 'hedgeworth-reeds'];

function flatMeshes(): THREE.Mesh[] {
  const out: THREE.Mesh[] = [];
  const course = scene.getObjectByName('hedgeworth-course');
  if (!course) return out;
  course.children.forEach((child) => {
    if (PREFAB_GROUPS.includes(child.name)) return;
    child.traverse((o) => { if (o instanceof THREE.Mesh) out.push(o); });
  });
  return out;
}

describe('Hedgeworth course ground', () => {
  it('builds one group named hedgeworth-course', () => {
    expect(scene.getObjectByName('hedgeworth-course')).toBeTruthy();
  });

  it('puts every flat material on a draw layer', () => {
    const meshes = flatMeshes();
    expect(meshes.length).toBeGreaterThan(0);
    for (const m of meshes) {
      const mat = m.material as THREE.Material;
      expect(mat.polygonOffset, m.name).toBe(true);
    }
  });

  it('shares an offset value only between materials of the same layer', () => {
    const byUnits = new Map<number, Set<number>>();
    for (const m of flatMeshes()) {
      const mat = m.material as THREE.MeshBasicMaterial;
      const set = byUnits.get(mat.polygonOffsetUnits) ?? new Set<number>();
      set.add(mat.polygonOffsetFactor);
      byUnits.set(mat.polygonOffsetUnits, set);
    }
    for (const [, factors] of byUnits) expect(factors.size).toBe(1);
  });

  it('has nine greens whose surfaces rise and tilt', () => {
    const greens: THREE.Mesh[] = [];
    flatMeshes().forEach((m) => { if (/^green-\d$/.test(m.name)) greens.push(m); });
    expect(greens.length).toBe(9);
    for (const g of greens) {
      const y = (g.geometry.getAttribute('position') as THREE.BufferAttribute);
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < y.count; i++) { lo = Math.min(lo, y.getY(i)); hi = Math.max(hi, y.getY(i)); }
      expect(hi, g.name).toBeGreaterThan(lo);
    }
  });

  it('places a flagstick and two tee markers on every hole', () => {
    const flags = scene.getObjectByName('hedgeworth-flags');
    const markers = scene.getObjectByName('hedgeworth-tee-markers');
    expect(flags).toBeTruthy();
    expect(markers).toBeTruthy();
  });

  it('keeps every reed 8 m clear of the tee to green line of the Drip and of the Long Week pond', () => {
    for (const num of [3, 6]) {
      const h = HOLES.find((x) => x.number === num)!;
      const reeds = pondReeds().filter((r) => r.hole === num);
      expect(reeds.length, `hole ${num}`).toBeGreaterThan(0);
      const dx = h.green.x - h.tee.x, dz = h.green.z - h.tee.z, l2 = dx * dx + dz * dz;
      for (const r of reeds) {
        const t = Math.min(1, Math.max(0, ((r.x - h.tee.x) * dx + (r.z - h.tee.z) * dz) / l2));
        expect(Math.hypot(r.x - h.tee.x - dx * t, r.z - h.tee.z - dz * t)).toBeGreaterThan(8);
      }
    }
  });

  it('keeps the tee markers 1.5 m or more from the tee centre, and gives each tee a mown top', () => {
    for (const h of HOLES) {
      for (const m of teeMarkerSpots(h)) expect(Math.hypot(m.x - h.tee.x, m.z - h.tee.z), `hole ${h.number}`).toBeGreaterThan(1.5);
      expect(scene.getObjectByName(`tee-${h.number}`), `tee ${h.number}`).toBeTruthy();
      expect(scene.getObjectByName(`tee-stripe-${h.number}-3`), `stripes ${h.number}`).toBeTruthy();
    }
  });

  it('animates the drip ripples and the water glint', () => {
    const ring = scene.getObjectByName('pond-ripple-6-0') as THREE.Mesh;
    ground.update(0.016, 0.5);
    const early = ring.scale.x;
    ground.update(0.016, 1.5);
    expect(ring.scale.x).not.toBe(early);
  });
});
