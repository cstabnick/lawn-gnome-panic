import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';

const batched: { prefab: string }[] = [];
vi.mock('../homes/pieces', async (orig) => {
  const m = await orig<typeof import('../homes/pieces')>();
  return { ...m, buildPieces: (s: THREE.Scene, p: readonly { prefab: string }[], n: string) => { batched.push(...p); return m.buildPieces(s, p as never, n); } };
});
import { homeOf } from '../homes/data';
import { installFakeDom } from '../testing/fakeDom';
import type { Box } from '../types';
import { buildObservatory, installObservatory, setObservatoryRent } from './observatory';
import { OBSERVATORY } from './types';

const inside = (b: Box, x: number, z: number, m = 0): boolean =>
  x > b.minX - m && x < b.maxX + m && z > b.minZ - m && z < b.maxZ + m;

describe('observatory', () => {
  const restore = installFakeDom();
  const boxes: Box[] = [];
  buildObservatory(new THREE.Scene(), boxes);
  restore();

  it('has the dome and keeps the run-up and landing area clear', () => {
    expect(boxes.length).toBeGreaterThan(0);
    const c = OBSERVATORY.leapClear;
    for (const b of boxes) {
      expect(b.maxX < 1234 || b.minX > 1242 || b.maxZ < 117 || b.minZ > 182).toBe(true);
      expect(b.maxX < c.minX || b.minX > c.maxX || b.maxZ < c.minZ || b.minZ > c.maxZ).toBe(true);
    }
  });

  it('leaves the door, the road end and the north ant door open', () => {
    const n = OBSERVATORY.antDoors[0];
    const ox = n.x + Math.sin(n.yaw) * 2.5, oz = n.z + Math.cos(n.yaw) * 2.5;
    for (const b of boxes) {
      expect(inside(b, OBSERVATORY.door.x, OBSERVATORY.door.z, 1)).toBe(false);
      expect(inside(b, OBSERVATORY.roadEnd.x, OBSERVATORY.roadEnd.z, 1)).toBe(false);
      if (Math.hypot((b.minX + b.maxX) / 2 - n.x, (b.minZ + b.maxZ) / 2 - n.z) < 1.5) continue; // the door itself
      // No other collider reaches into the 3 m circle round the spot outside the door.
      const cx = Math.max(b.minX, Math.min(ox, b.maxX)), cz = Math.max(b.minZ, Math.min(oz, b.maxZ));
      expect(Math.hypot(cx - ox, cz - oz)).toBeGreaterThan(3);
    }
  });

  it('stands signs on boards, not signposts', () => {
    expect(batched.length).toBeGreaterThan(0);
    expect(batched.some((p) => p.prefab === 'signpost')).toBe(false);
    expect(batched.some((p) => p.prefab === 'garden-sign')).toBe(true);
    const scene = new THREE.Scene();
    const restore3 = installFakeDom();
    buildObservatory(scene, []);
    restore3();
    expect(scene.getObjectByName('anthill-dome-details')).toBeTruthy();
  });

  it('swaps the north door when the rent is paid', () => {
    const scene = new THREE.Scene();
    const restore3 = installFakeDom();
    buildObservatory(scene, []);
    restore3();
    const unpaid = scene.getObjectByName('anthill-north-unpaid')!;
    const paid = scene.getObjectByName('anthill-north-paid')!;
    setObservatoryRent(false);
    expect(unpaid.visible).toBe(true);
    expect(paid.visible).toBe(false);
    expect(unpaid.getObjectByName('ant-door')).toBeTruthy();
    setObservatoryRent(true);
    expect(unpaid.visible).toBe(false);
    expect(paid.visible).toBe(true);
    expect(paid.getObjectByName('ant-door-open')).toBeTruthy();
    expect(paid.getObjectByName('ant-door')).toBeFalsy();
  });

  it("sets Sextant's door and runs", () => {
    expect(homeOf('betony')!.door).toBeTruthy();
    const restore2 = installFakeDom();
    const deps = { player: { x: 1240, z: 150 }, scene: new THREE.Scene(), timeLabel: () => null } as never;
    expect(() => installObservatory(deps).update!(0.1, 1)).not.toThrow();
    restore2();
  });
});
