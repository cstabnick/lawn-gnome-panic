import { describe, expect, it } from 'vitest';
import { bodySpheres, collideBoxes, resolveContacts, skinned, type BodySizes, type Box, type Vec3 } from './index';

const box: Box = { min: [0, 0, 0], max: [2, 2, 2] };
const sizes: BodySizes = { hipsHeight: 1, chestLen: 0.4, headLen: 0.35, radii: [0.2, 0.2, 0.12] };

describe('body kit', () => {
  it('builds three spheres stacked up for a rest pose, lift raises all', () => {
    const s = bodySpheres({}, sizes);
    expect(s.map((x) => x.c[1])).toEqual([1, 1.4, 1.75]);
    expect(bodySpheres({ lift: 0.5 }, sizes)[2].c[1]).toBeCloseTo(2.25);
  });
  it('pitches the chest forward and applies yaw and origin', () => {
    const s = bodySpheres({ chest: [Math.PI / 2, 0, 0] }, sizes);
    expect(s[1].c[2]).toBeCloseTo(0.4);
    expect(s[1].c[1]).toBeCloseTo(1);
    const y = bodySpheres({ chest: [Math.PI / 2, 0, 0] }, { ...sizes, yaw: Math.PI / 2, at: [5, 0, 0] });
    expect(y[1].c[0]).toBeCloseTo(5.4);
  });
  it('a far sphere has no contact', () => {
    expect(collideBoxes([{ c: [10, 10, 10], r: 0.3 }], [box])).toEqual([]);
  });
  it('a sphere with its centre inside reports depth and normal', () => {
    const [k] = collideBoxes([{ c: [1, 1, 1.9], r: 0.3 }], [box]);
    expect(k.depth).toBeCloseTo(0.4);
    expect(k.normal).toEqual([0, 0, 1]);
  });
  it('a partly overlapping sphere reports depth along the outward normal', () => {
    const [k] = collideBoxes([{ c: [-0.2, 1, 1], r: 0.3 }], [box]);
    expect(k.depth).toBeCloseTo(0.1);
    expect(k.normal).toEqual([-1, 0, 0]);
  });
  it('a grazing sphere is not contact; the skin only counts when asked for', () => {
    const s = { c: [-0.32, 1, 1] as Vec3, r: 0.3 };
    expect(collideBoxes([s], [box])).toEqual([]);
    expect(skinned(s).r).toBeCloseTo(0.35);
    // brushing at 0.29 m is contact for the bare sphere; a sphere shrunk by the skin ignores it
    const brush = { c: [-0.29, 1, 1] as Vec3, r: 0.3 };
    expect(collideBoxes([brush], [box])).toHaveLength(1);
    expect(collideBoxes([{ c: brush.c, r: brush.r - 0.05 }], [box])).toEqual([]);
  });
  it('resolveContacts moves a blocked target to the nearest free spot and leaves a free one', () => {
    const contacts = collideBoxes([{ c: [1, 1, 1], r: 0.2 }, { c: [9, 9, 9], r: 0.2 }], [box]);
    const targets: Vec3[] = [[1, 1, 1], [9, 9, 9]];
    const out = resolveContacts(targets, contacts, [[4, 1, 1], [-1, 1, 1.2], [0, 5, 0]]);
    expect(out[0]).toEqual([-1, 1, 1.2]);
    expect(out[1]).toEqual([9, 9, 9]);
    expect(targets[0]).toEqual([1, 1, 1]);
  });
  it('keeps a blocked target when there are no free spots', () => {
    const contacts = collideBoxes([{ c: [1, 1, 1], r: 0.2 }], [box]);
    expect(resolveContacts([[1, 1, 1]], contacts, [])).toEqual([[1, 1, 1]]);
  });
});

describe('a fake rig using the kit', () => {
  it('a crate-bound body re-solves its blocked targets out of the crate', () => {
    const crate: Box = { min: [-0.5, 0, 0.3], max: [0.5, 1.6, 1.2] };
    const spheres = bodySpheres({ chest: [1.2, 0, 0], head: [0.4, 0, 0] }, sizes).map((s) => skinned(s));
    const contacts = collideBoxes(spheres, [crate]);
    expect(contacts.length).toBeGreaterThan(0);
    const free: Vec3[] = [[0, 1.9, 0], [0, 1.0, -0.8]];
    const out = resolveContacts(spheres.map((s) => s.c), contacts, free);
    for (const i of new Set(contacts.map((k) => k.sphere))) expect(free).toContainEqual(out[i]);
  });
});
