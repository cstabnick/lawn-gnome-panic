// Campus life (E13 A18): residents never walk through a building or the statue, and sleep when the player is far.
import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { installFakeDom } from '../testing/fakeDom';
import { campusWalkerPositions, campusWalkerStates, IDLERS, installCampusLife, MOW_ROUTE, ringCampusBellForTest } from './life';
import { CAMPUS, CAMPUS_BUILDINGS, QUAD_SPOTS } from './types';

const angleDiff = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

function footprints(): { minX: number; maxX: number; minZ: number; maxZ: number }[] {
  return CAMPUS_BUILDINGS.map((b) => {
    const swap = Math.abs(Math.sin(b.yaw)) > 0.5;
    const hw = (swap ? b.d : b.w) / 2, hd = (swap ? b.w : b.d) / 2;
    return { minX: b.x - hw, maxX: b.x + hw, minZ: b.z - hd, maxZ: b.z + hd };
  });
}

describe('campus life', () => {
  beforeAll(() => { installFakeDom(); });

  it('keeps every walker off buildings and the statue', () => {
    const player = { x: 1145, z: -202 };
    const part = installCampusLife({ scene: new THREE.Scene(), player } as never);
    const fp = footprints();
    for (let n = 0; n < 600; n++) {
      part.update?.(0.1, n * 0.1);
      for (const p of campusWalkerPositions()) {
        for (const f of fp) {
          const inside = p.x > f.minX - 0.5 && p.x < f.maxX + 0.5 && p.z > f.minZ - 0.5 && p.z < f.maxZ + 0.5;
          expect(inside, `${p.x},${p.z}`).toBe(false);
        }
        expect(Math.hypot(p.x - CAMPUS.quadCentre.x, p.z - CAMPUS.quadCentre.z)).toBeGreaterThan(4);
      }
    }
  });

  it('the bell stops every walker for 2 s, turns it to the statue and resumes the same route', () => {
    const player = { x: 1145, z: -202 };
    const part = installCampusLife({ scene: new THREE.Scene(), player } as never);
    for (let n = 0; n < 50; n++) part.update?.(0.1, n * 0.1);
    ringCampusBellForTest();
    const atRing = campusWalkerStates();
    for (const s of atRing) {
      expect(angleDiff(s.yaw, Math.atan2(CAMPUS.quadCentre.x - s.x, CAMPUS.quadCentre.z - s.z))).toBeLessThan(0.05);
    }
    for (let n = 0; n < 19; n++) part.update?.(0.1, 0);
    const at19 = campusWalkerStates();
    atRing.forEach((s, k) => {
      expect(at19[k].x).toBeCloseTo(s.x, 6);
      expect(at19[k].z).toBeCloseTo(s.z, 6);
      expect(angleDiff(at19[k].yaw, Math.atan2(CAMPUS.quadCentre.x - s.x, CAMPUS.quadCentre.z - s.z))).toBeLessThan(0.05);
    });
    for (let n = 0; n < 6; n++) part.update?.(0.1, 0);
    const at25 = campusWalkerStates();
    let moved = 0;
    atRing.forEach((s, k) => {
      const dx = at25[k].x - s.x, dz = at25[k].z - s.z;
      if (Math.hypot(dx, dz) < 0.05) return;
      moved++;
      // Walking on towards the same next waypoint it had when the bell rang.
      expect(dx * (s.next.x - s.x) + dz * (s.next.z - s.z)).toBeGreaterThan(0);
    });
    expect(moved).toBeGreaterThan(0);
  });

  it('every groundsman stripe stays in the mow strip', () => {
    const s = QUAD_SPOTS.mowStrip;
    for (const p of MOW_ROUTE) {
      expect(p.x).toBeGreaterThanOrEqual(s.minX);
      expect(p.x).toBeLessThanOrEqual(s.maxX);
      expect(p.z).toBeGreaterThanOrEqual(s.minZ);
      expect(p.z).toBeLessThanOrEqual(s.maxZ);
    }
  });

  it('the new lawn idlers stand on the quad, away from the statue', () => {
    const fresh = IDLERS.filter((d) => /^rw-(shade|read|croquet|hoop)-/.test(d.id));
    expect(fresh.length).toBe(11);
    const q = CAMPUS.quad;
    for (const d of fresh) {
      expect(d.x, d.id).toBeGreaterThan(q.minX);
      expect(d.x, d.id).toBeLessThan(q.maxX);
      expect(d.z, d.id).toBeGreaterThan(q.minZ);
      expect(d.z, d.id).toBeLessThan(q.maxZ);
      expect(Math.hypot(d.x - CAMPUS.quadCentre.x, d.z - CAMPUS.quadCentre.z), d.id).toBeGreaterThanOrEqual(6);
    }
  });

  it('does nothing when the player is far away', () => {
    const player = { x: 0, z: 0 };
    const part = installCampusLife({ scene: new THREE.Scene(), player } as never);
    const before = JSON.stringify(campusWalkerPositions());
    for (let n = 0; n < 100; n++) part.update?.(0.1, n * 0.1);
    expect(JSON.stringify(campusWalkerPositions())).toBe(before);
  });
});
