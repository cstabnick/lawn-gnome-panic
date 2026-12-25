import { describe, expect, it } from 'vitest';
import level from '../data/far-beds-1.level.json';
import type { FarBedsLevel } from './index';
import { createHeights } from './terrain';

const lv = level as unknown as FarBedsLevel;
const t0 = performance.now();
const h = createHeights(lv);
const buildMs = performance.now() - t0;
const bedY = (z: number): number => 0.5 - 0.5 * (z + 90) / 200;
const between = (v: number, a: number, b: number): void => { expect(v).toBeGreaterThanOrEqual(a); expect(v).toBeLessThanOrEqual(b); };

describe('terrain heights', () => {
  it('builds fast', () => {
    console.log(`createHeights: ${buildMs.toFixed(0)} ms`);
    expect(buildMs).toBeLessThan(300);
  });

  it('the Soaks plateau and the Pothouse', () => {
    between(h.heightAt(-70, 20), 3.6, 4.4);
    between(h.heightAt(-75, -70), 3.6, 4.4);
    between(h.heightAt(-110, 70), 3.8, 4.2);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      expect(h.slopeDeg(-110 + 6 * Math.cos(a), 70 + 6 * Math.sin(a))).toBeLessThan(5);
    }
    expect(Math.abs(h.heightAt(-107, 52) - 3.4)).toBeLessThan(0.15);
  });

  it('the Soaks bank is steep in the middle', () => {
    let max = 0;
    for (let x = -28; x <= -18; x += 0.25) max = Math.max(max, h.slopeDeg(x, 0));
    between(max, 28, 36);
    let soft = 0;
    for (let x = -45; x <= -5; x += 0.25) soft = Math.max(soft, h.slopeDeg(x, 60));
    console.log(`soft bank max ${soft.toFixed(1)} deg at z 60`);
  });

  it('the creek follows the bed line', () => {
    for (const [x, z] of lv.data.creek) expect(Math.abs(h.heightAt(x, z) - bedY(z))).toBeLessThan(0.06);
  });

  it('meadow, foot camp, scree', () => {
    between(h.heightAt(30, 5), 1.3, 1.8);
    between(h.heightAt(45, 10), 1.3, 1.8);
    between(h.heightAt(70, -5), 1.8, 2.6);
    between(h.slopeDeg(70, -21), 22, 27);
    between(h.heightAt(55, -40), 2.2, 2.8);
  });

  it('the five shelves, faces, Saddle and Cobble Top', () => {
    const mids: [number, number, number][] = [[-31, 8, -36], [-38.5, 9.5, -41], [-43.5, 11, -46], [-48.5, 12, -51], [-55.8, 13, -57]];
    for (const [z, y] of mids) expect(Math.abs(h.heightAt(83, z) - y)).toBeLessThan(0.3);
    for (const [, , zf] of mids) {
      let max = 0;
      for (let x = 76; x <= 88; x += 0.5) for (let z = zf - 1; z <= zf + 1; z += 0.25) max = Math.max(max, h.slopeDeg(x, z));
      expect(max).toBeGreaterThan(32);
    }
    expect(h.heightAt(85, -62)).toBeGreaterThanOrEqual(14);
    between(h.heightAt(95, -70), 15.7, 16.3);
    for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1.4, 1.4], [-1.4, -1.4]]) expect(h.slopeDeg(95 + dx, -70 + dz)).toBeLessThan(5);
    between(h.heightAt(90, -55), 12.7, 13.3);
  });

  it('the zip line clears the ground', () => {
    const a = [90, 14.5, -55], b = [55, 4, -40];
    for (let i = 0; i < 24; i++) {
      const t = (1 + i * (37.5 - 2) / 23) / 37.5 * 0.96 + 0.02;
      const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t;
      expect(y - h.heightAt(x, z)).toBeGreaterThanOrEqual(0.8);
    }
  });

  it('every value is finite', () => {
    for (let x = -150; x <= 150; x += 1.7) {
      for (let z = -110; z <= 110; z += 1.3) {
        expect(Number.isFinite(h.heightAt(x, z))).toBe(true);
        expect(Number.isFinite(h.slopeDeg(x, z))).toBe(true);
      }
    }
  });

  it('slopeAt: uphill ahead is positive along', () => {
    const [along] = h.slopeAt(70, -21, Math.atan2(4, -13));
    expect(along).toBeGreaterThan(0.3);
    const n = h.normalAt(-100, 0);
    expect(n[1]).toBeGreaterThan(0.95);
  });
});
