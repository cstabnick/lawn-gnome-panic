import * as THREE from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { installFakeDom } from '../testing/fakeDom';
import type { Box } from '../types';
import { SIDE_GATES, buildCampusGrounds, driveDashes, railRuns } from './grounds';
import { CAMPUS, CAMPUS_BUILDINGS } from './types';

const inside = (b: Box, x: number, z: number, m = 0): boolean =>
  x >= b.minX - m && x <= b.maxX + m && z >= b.minZ - m && z <= b.maxZ + m;

describe('Rootwell grounds', () => {
  let boxes: Box[] = [];
  beforeAll(() => {
    installFakeDom();
    boxes = [];
    buildCampusGrounds(new THREE.Scene(), boxes);
  });

  it('places colliders', () => {
    expect(boxes.length).toBeGreaterThan(20);
  });

  it('keeps every door spot clear (1 m margin)', () => {
    for (const bd of CAMPUS_BUILDINGS) {
      for (const b of boxes) expect(inside(b, bd.door.x, bd.door.z, 1), `box on the door of ${bd.id}`).toBe(false);
    }
  });

  it('keeps the drive centre line clear', () => {
    const { from, to } = CAMPUS.drive;
    for (let x = from.x; x <= to.x; x += 4) {
      for (const b of boxes) expect(inside(b, x, from.z), `box on the drive at x ${x}`).toBe(false);
    }
  });

  it('keeps every collider inside the campus site', () => {
    const s = CAMPUS.site;
    for (const b of boxes) {
      expect(b.minX).toBeGreaterThanOrEqual(s.minX);
      expect(b.maxX).toBeLessThanOrEqual(s.maxX);
      expect(b.minZ).toBeGreaterThanOrEqual(s.minZ);
      expect(b.maxZ).toBeLessThanOrEqual(s.maxZ);
    }
  });

  it('keeps colliders off every building footprint', () => {
    for (const bd of CAMPUS_BUILDINGS) {
      const swap = Math.abs(Math.sin(bd.yaw)) > 0.5;
      const hx = (swap ? bd.d : bd.w) / 2, hz = (swap ? bd.w : bd.d) / 2;
      for (const b of boxes) {
        const overlap = b.minX < bd.x + hx && b.maxX > bd.x - hx && b.minZ < bd.z + hz && b.maxZ > bd.z - hz;
        expect(overlap, `box overlaps ${bd.id}`).toBe(false);
      }
    }
  });

  it('runs the railing round the site with an opening at the main gate and every side gate', () => {
    const runs = railRuns();
    const s = CAMPUS.site;
    const covers = (x: number, z: number, m = 0.3): boolean => runs.some((r) => {
      const [ax, az] = r.a, [bx, bz] = r.b;
      return x >= Math.min(ax, bx) - m && x <= Math.max(ax, bx) + m && z >= Math.min(az, bz) - m && z <= Math.max(az, bz) + m;
    });
    // Each edge is fenced somewhere...
    expect(covers(s.minX + 1, -300)).toBe(true);
    expect(covers(s.maxX - 1, -300)).toBe(true);
    expect(covers(1020, s.minZ + 1)).toBe(true);
    expect(covers(1100, s.maxZ - 1)).toBe(true);
    // ...with a way through at the main gate (the whole drive width) and at each side gate.
    for (let z = CAMPUS.gate.z - 4; z <= CAMPUS.gate.z + 4; z += 1) expect(covers(s.minX + 1, z), `main gate at z ${z}`).toBe(false);
    expect(SIDE_GATES.map((g) => g.id).sort()).toEqual(['east', 'north', 'south']);
    for (const g of SIDE_GATES) {
      for (let d = -2.5; d <= 2.5; d += 0.5) {
        const x = g.axis === 'x' ? g.x + d : g.x, z = g.axis === 'x' ? g.z : g.z + d;
        expect(covers(x, z, 0.05), `${g.id} gate at ${d}`).toBe(false);
      }
    }
  });

  it('keeps railing runs off the buildings, the door spots and the drive', () => {
    for (const r of railRuns()) {
      const [ax, az] = r.a, [bx, bz] = r.b;
      const box = { minX: Math.min(ax, bx) - 0.1, maxX: Math.max(ax, bx) + 0.1, minZ: Math.min(az, bz) - 0.1, maxZ: Math.max(az, bz) + 0.1 };
      for (const bd of CAMPUS_BUILDINGS) {
        const swap = Math.abs(Math.sin(bd.yaw)) > 0.5;
        const hx = (swap ? bd.d : bd.w) / 2, hz = (swap ? bd.w : bd.d) / 2;
        const overlap = box.minX < bd.x + hx && box.maxX > bd.x - hx && box.minZ < bd.z + hz && box.maxZ > bd.z - hz;
        expect(overlap, `railing through ${bd.id}`).toBe(false);
        const nearDoor = bd.door.x > box.minX - 2 && bd.door.x < box.maxX + 2 && bd.door.z > box.minZ - 2 && bd.door.z < box.maxZ + 2;
        expect(nearDoor, `railing at the door of ${bd.id}`).toBe(false);
      }
      const { from, to, width } = CAMPUS.drive;
      const onDrive = box.maxX > from.x && box.minX < to.x && box.maxZ > from.z - width / 2 && box.minZ < from.z + width / 2;
      expect(onDrive, 'railing across the drive').toBe(false);
    }
  });

  it('has no centre dashes inside the gate', () => {
    const xs = driveDashes();
    expect(xs.length).toBeGreaterThan(3);
    for (const x of xs) expect(x + 3).toBeLessThan(CAMPUS.gate.x);
  });

  it('leaves the quad open except the centrepiece and the hedge rows', () => {
    const q = CAMPUS.quad, c = CAMPUS.quadCentre;
    const hedgeRows = [q.minZ + 3.8, q.maxZ - 3.8];
    for (let x = q.minX; x <= q.maxX; x += 6) {
      for (let z = q.minZ; z <= q.maxZ; z += 6) {
        if (Math.hypot(x - c.x, z - c.z) < 5) continue;
        if (hedgeRows.some((hz) => Math.abs(z - hz) < 2)) continue;
        for (const b of boxes) expect(inside(b, x, z), `box in the quad at ${x},${z}`).toBe(false);
      }
    }
  });
});
