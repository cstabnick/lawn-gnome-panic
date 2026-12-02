import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GNORMAN_LOOK, createGnomeModel } from '@lawn/gnome';
import { FOLLOW_S, STANCE_BACK, createSwingPose, nudgeOffMarkers, stanceSpot, swingAngles, teeMarkerSpots } from './swingPose';
import type { ClubKind } from './types';

describe('marker nudge', () => {
  it('moves a spot at least 0.7 m off a marker and leaves a far spot alone', () => {
    const marks = teeMarkerSpots({ tee: { x: 0, z: 0 }, path: [{ x: 0, z: 0 }, { x: 0, z: 10 }] });
    expect(marks.length).toBe(2);
    const n = nudgeOffMarkers(marks[0].x + 0.2, marks[0].z, marks);
    expect(Math.hypot(n.x - marks[0].x, n.z - marks[0].z)).toBeGreaterThanOrEqual(0.69);
    expect(nudgeOffMarkers(0, 0, marks)).toEqual({ x: 0, z: 0 });
  });
});

describe('stanceSpot', () => {
  it('faces aimYaw - PI/2 and stands 0.4-0.6 m from the ball on the right of the line', () => {
    for (const aim of [0, 0.7, 2, -1.3, 3]) {
      const s = stanceSpot(10, -4, aim);
      expect(s.yaw).toBeCloseTo(aim - Math.PI / 2, 9);
      expect(Math.hypot(s.x - 10, s.z + 4)).toBeGreaterThanOrEqual(0.4);
      expect(Math.hypot(s.x - 10, s.z + 4)).toBeLessThanOrEqual(0.6);
      // The ball is in front of the feet (along the facing) and the target is on the gnome's left.
      const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw);
      expect((10 - s.x) * fx + (-4 - s.z) * fz).toBeCloseTo(STANCE_BACK, 6);
      const lx = fz, lz = -fx;
      expect(lx * Math.sin(aim) + lz * Math.cos(aim)).toBeCloseTo(1, 6);
      // Right of the aim line: the stance spot is on the right-hand side looking down the line.
      const side = (s.x - 10) * Math.cos(aim) - (s.z + 4) * Math.sin(aim);
      expect(side).toBeGreaterThan(0.4);
    }
  });
});

const flat = (p: ReturnType<typeof swingAngles>): number[] =>
  [...p.armL, ...p.armR, ...p.body, ...p.legL, ...p.legR, ...p.hand, ...p.head, ...p.rigPos, p.reachL, p.reachR];
const finite = (p: ReturnType<typeof swingAngles>): boolean => flat(p).every(Number.isFinite);
const KINDS: ClubKind[] = ['driver', 'iron', 'wedge', 'putter'];

describe('swingAngles', () => {
  it('gives finite angles for every phase, charge and club', () => {
    for (const kind of KINDS) {
      for (const ph of ['walk', 'aim', 'swing', 'flight'] as const) {
        for (const c of [0, 0.3, 1, 2]) for (const r of [0, 0.5, 1]) expect(finite(swingAngles(ph, c, -1, kind, r))).toBe(true);
      }
    }
  });
  it('raises the hands with the charge', () => {
    for (const kind of ['driver', 'iron', 'wedge'] as const) {
      expect(swingAngles('swing', 1, -1, kind).hand[1]).toBeGreaterThan(swingAngles('swing', 0, -1, kind).hand[1] + 0.2);
    }
  });
  it('is continuous across address, top, impact, finish and back to address', () => {
    for (const kind of KINDS) {
      let prev = flat(swingAngles('swing', 0, -1, kind));
      const step = (p: ReturnType<typeof swingAngles>, tag: string): void => {
        const cur = flat(p);
        const worst = Math.max(...cur.map((v, i) => Math.abs(v - prev[i])));
        expect(worst, `${kind} ${tag}`).toBeLessThan(0.6);
        prev = cur;
      };
      for (let c = 0; c <= 1; c += 0.02) step(swingAngles('swing', c, -1, kind), `charge ${c}`);
      for (let t = 0; t <= FOLLOW_S; t += 0.01) step(swingAngles('flight', 1, t, kind), `follow ${t}`);
    }
  });
  it('puts the head back at address when the follow-through ends, and at the ball at impact', () => {
    for (const kind of KINDS) {
      const addr = swingAngles('aim', 0, -1, kind);
      const end = swingAngles('flight', 1, FOLLOW_S, kind);
      end.head.forEach((v, i) => expect(v).toBeCloseTo(addr.head[i], 5));
      const hit = swingAngles('flight', 1, 0.12, kind);
      expect(Math.abs(hit.head[2] - addr.head[2])).toBeLessThan(0.02);
      expect(hit.head[1]).toBeLessThan(0.08);
    }
  });
  it('the putter backswing is smaller than the driver\'s', () => {
    const reach = (kind: ClubKind): number => {
      const a = swingAngles('aim', 0, -1, kind).hand, b = swingAngles('swing', 1, -1, kind).hand;
      return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    };
    expect(reach('putter')).toBeLessThan(reach('driver') * 0.5);
    expect(swingAngles('swing', 1, -1, 'putter').body[1]).toBe(0);
  });
  it('never drops the head under the ground', () => {
    for (const kind of KINDS) {
      for (let t = 0; t <= FOLLOW_S; t += 0.01) expect(swingAngles('flight', 1, t, kind).head[1]).toBeGreaterThanOrEqual(0.029);
      for (let c = 0; c <= 1; c += 0.05) expect(swingAngles('swing', c, -1, kind).head[1]).toBeGreaterThanOrEqual(0.029);
    }
  });
});

describe('swing pose on a gnome', () => {
  const clubFor = { driver: 'DR', iron: '7I', wedge: 'SW', putter: 'PT' } as const;
  it('holds a different club per kind, and its lowest point stays above the ground at address and impact', () => {
    const names = new Set<string>();
    for (const kind of KINDS) {
      const model = createGnomeModel(GNORMAN_LOOK);
      const pose = createSwingPose();
      for (let i = 0; i < 30; i++) pose.apply(model, 'aim', 0, 1 / 30, clubFor[kind]);
      model.object.updateMatrixWorld(true);
      const held = model.rig.children.find((c) => c.name.endsWith(':held'));
      expect(held, kind).toBeTruthy();
      names.add(held!.name);
      expect(new THREE.Box3().setFromObject(held!, true).min.y, `${kind} address`).toBeGreaterThanOrEqual(0.02);
      pose.swing();
      for (let t = 0; t < 0.12; t += 1 / 60) pose.apply(model, 'flight', 0, 1 / 60, clubFor[kind]);
      model.object.updateMatrixWorld(true);
      expect(new THREE.Box3().setFromObject(held!, true).min.y, `${kind} impact`).toBeGreaterThanOrEqual(0.02);
    }
    expect(names.size).toBe(4);
  });
  it('swaps the held club when the club changes and removes it on clear', () => {
    const model = createGnomeModel(GNORMAN_LOOK);
    const pose = createSwingPose();
    pose.apply(model, 'aim', 0, 0.1, 'DR');
    pose.apply(model, 'aim', 0, 0.1, 'PT');
    expect(model.rig.children.filter((c) => c.name.endsWith(':held')).length).toBe(1);
    pose.clear(model);
    expect(model.rig.children.filter((c) => c.name.endsWith(':held')).length).toBe(0);
  });
});
