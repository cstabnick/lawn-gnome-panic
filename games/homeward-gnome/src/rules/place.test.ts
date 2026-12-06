import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../types';
import { defaultSpanEnd, validatePlacement, type PlaceQuery } from './place';
import { validateLine } from './placeLines';

function flat(over: Partial<PlaceQuery> = {}): PlaceQuery {
  return { heightAt: () => 0, slopeDeg: () => 0, depthAt: () => 0, inBounds: () => true, ...over };
}
const origin: Vec3 = [0, 0, 0];

describe('validatePlacement: snapping', () => {
  it('snaps a to the grid and y to the ground', () => {
    const r = validatePlacement('waypost', [1.2, 5, 0.9], undefined, 0, flat({ heightAt: () => 0.3 }));
    expect(r.ok).toBe(true);
    expect(r.a[0]).toBe(1);
    expect(r.a[2]).toBe(1);
    expect(r.a[1]).toBeCloseTo(0.3);
  });
});

describe('waypost', () => {
  it('passes on dry, gentle ground', () => {
    expect(validatePlacement('waypost', origin, undefined, 0, flat())).toEqual({ ok: true, reason: '', a: origin, b: undefined });
  });
  it('fails on water', () => {
    const r = validatePlacement('waypost', origin, undefined, 0, flat({ depthAt: () => 0.2 }));
    expect(r.ok).toBe(false);
    expect(r.reason).toBe('Not on water');
  });
  it('fails when too steep, with the rounded slope and the limit', () => {
    const r = validatePlacement('waypost', origin, undefined, 0, flat({ slopeDeg: () => 23.6 }));
    expect(r.reason).toBe('Too steep: 24 / 20°');
  });
  it('fails out of bounds', () => {
    expect(validatePlacement('waypost', origin, undefined, 0, flat({ inBounds: () => false })).reason).toBe('Out of bounds');
  });
});

describe('plank', () => {
  it('passes a short dry flat span', () => {
    const b: Vec3 = [0, 0, 2];
    const r = validatePlacement('plank', origin, b, 0, flat());
    expect(r.ok).toBe(true);
    expect(r.b).toEqual(b);
  });
  it('fails a span over 2.2 m', () => {
    const r = validatePlacement('plank', origin, [0, 0, 2.6], 0, flat());
    expect(r.reason).toBe('Span too long: 2.6 / 2.2 m');
  });
  it('fails when an end is in water', () => {
    const q = flat({ depthAt: (_x, z) => (z > 1 ? 0.2 : 0) });
    expect(validatePlacement('plank', origin, [0, 0, 2], 0, q).reason).toBe('Needs ground at both ends');
  });
  it('fails when the ends differ by more than 0.5 m', () => {
    const q = flat({ heightAt: (_x, z) => (z > 1 ? 0.7 : 0) });
    expect(validatePlacement('plank', origin, [0, 0, 2], 0, q).reason).toBe('Ends too uneven: 0.7 / 0.5 m');
  });
  it('defaults the far end to 1 m along the facing when that validates', () => {
    const r = validatePlacement('plank', origin, undefined, 0, flat());
    expect(r.ok).toBe(true);
    expect(r.b?.[2]).toBeCloseTo(1);
  });
  it('falls back to half the max span when no end validates', () => {
    const q = flat({ depthAt: () => 0.2 });
    expect(defaultSpanEnd('plank', origin, 0, q)?.[2]).toBeCloseTo(1.1);
  });
  it('faces along the rotation (yaw pi/2 points +x)', () => {
    const b = defaultSpanEnd('plank', origin, Math.PI / 2, flat());
    expect(b?.[0]).toBeCloseTo(1);
    expect(b?.[2]).toBeCloseTo(0);
  });
});

describe('plankBridge', () => {
  it('fails a span over 5 m', () => {
    expect(validatePlacement('plankBridge', origin, [0, 0, 5.4], 0, flat()).reason).toBe('Span too long: 5.4 / 5.0 m');
  });
  it('fails ends more than 1 m apart in height', () => {
    const q = flat({ heightAt: (_x, z) => (z > 1 ? 1.5 : 0) });
    expect(validatePlacement('plankBridge', origin, [0, 0, 4], 0, q).reason).toBe('Ends too uneven: 1.5 / 1.0 m');
  });
  it('passes a 4 m flat span', () => {
    expect(validatePlacement('plankBridge', origin, [0, 0, 4], 0, flat()).ok).toBe(true);
  });
});

describe('stones', () => {
  const pool = (depth: number) => flat({ depthAt: (_x, z) => (z > 0.5 && z < 1.5 ? depth : 0) });
  it('passes in shallow water and sits 0.08 above the surface', () => {
    const q = flat({ heightAt: () => 0.1, depthAt: (_x, z) => (z > 0.5 ? 0.2 : 0) });
    const r = validatePlacement('stones', origin, [0, 0, 2], 0, q);
    expect(r.ok).toBe(true);
    expect(r.a[1]).toBeCloseTo(0.1 + 0.08);
    expect(r.b?.[1]).toBeCloseTo(0.1 + 0.2 + 0.08);
  });
  it('fails longer than 4 m', () => {
    expect(validatePlacement('stones', origin, [0, 0, 4.6], 0, pool(0.2)).reason).toBe('Too long: 4.6 / 4.0 m');
  });
  it('fails when the water is too deep', () => {
    expect(validatePlacement('stones', origin, [0, 0, 2], 0, pool(0.42)).reason).toBe('Water too deep: 0.42 / 0.3 m');
  });
  it('fails with no water under them', () => {
    expect(validatePlacement('stones', origin, [0, 0, 2], 0, flat()).reason).toBe('Stepping stones go in water');
  });
  it('defaults to the first end that validates', () => {
    const b = defaultSpanEnd('stones', origin, 0, pool(0.2));
    expect(b?.[2]).toBeCloseTo(1);
  });
});

describe('path', () => {
  it('runs 2 m along the facing and ignores a given end', () => {
    const r = validatePlacement('path', origin, [9, 0, 9], 0, flat());
    expect(r.ok).toBe(true);
    expect(r.b?.[0]).toBeCloseTo(0);
    expect(r.b?.[2]).toBeCloseTo(2);
  });
  it('fails when the slope is too steep, with the degrees', () => {
    const q = flat({ heightAt: (_x, z) => (z > 1 ? 1.2 : 0) });
    expect(validatePlacement('path', origin, undefined, 0, q).reason).toBe('Too steep for a path: 31 / 20°');
  });
  it('passes a gentle slope', () => {
    const q = flat({ heightAt: (_x, z) => (z > 1 ? 0.3 : 0) });
    expect(validatePlacement('path', origin, undefined, 0, q).ok).toBe(true);
  });
  it('fails with water on the path', () => {
    const q = flat({ depthAt: (_x, z) => (z > 1 ? 0.2 : 0) });
    expect(validatePlacement('path', origin, undefined, 0, q).reason).toBe('Path needs dry ground');
  });
  it('defaults to 2 m along the facing', () => {
    expect(defaultSpanEnd('path', origin, 0, flat())?.[2]).toBeCloseTo(2);
  });
});

describe('shelter', () => {
  it('passes on flat dry ground', () => {
    expect(validatePlacement('shelter', origin, undefined, 0, flat()).ok).toBe(true);
  });
  it('fails when the 3 x 3 m square spreads more than 0.3 m', () => {
    const q = flat({ heightAt: (x) => (x > 0.5 ? 0.5 : 0) });
    expect(validatePlacement('shelter', origin, undefined, 0, q).reason).toBe('Needs 3 x 3 m flat ground');
  });
  it('passes a 0.2 m spread', () => {
    const q = flat({ heightAt: (x) => (x > 0.5 ? 0.2 : 0) });
    expect(validatePlacement('shelter', origin, undefined, 0, q).ok).toBe(true);
  });
  it('fails when any sample is in water', () => {
    expect(validatePlacement('shelter', origin, undefined, 0, flat({ depthAt: () => 0.1 })).reason).toBe('Needs 3 x 3 m flat ground');
  });
  it('has no default far end', () => {
    expect(defaultSpanEnd('shelter', origin, 0, flat())).toBeUndefined();
    expect(defaultSpanEnd('waypost', origin, 0, flat())).toBeUndefined();
  });
});

describe('line kinds delegate to placeLines', () => {
  it('rope uses its default far end (4 m along the facing) and validateLine', () => {
    const q = flat();
    expect(defaultSpanEnd('rope', origin, 0, q)?.[2]).toBeCloseTo(4);
    expect(validatePlacement('rope', origin, [0, 0, 4], 0, q)).toEqual(validateLine('rope', origin, [0, 0, 4], q));
  });
  it('ladder default is 1 m, zip default is 20 m', () => {
    expect(defaultSpanEnd('ladder', origin, 0, flat())?.[2]).toBeCloseTo(1);
    expect(defaultSpanEnd('zip', origin, 0, flat())?.[2]).toBeCloseTo(20);
  });
});
