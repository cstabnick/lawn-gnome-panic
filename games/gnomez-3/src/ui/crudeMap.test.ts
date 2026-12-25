import { describe, expect, it } from 'vitest';
import {
  arrowDir, canvasToWorld, hash01, inkChecksum, mapArea, paperRect, radiusToPx, siteDetail, wobblyRing, worldToCanvas,
} from './crudeMapDraw';

describe('crude map helpers', () => {
  it('paper is a centred square that fits portrait and landscape phones', () => {
    for (const [w, h] of [[390, 844], [844, 390]]) {
      const p = paperRect(w, h);
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.x + p.s).toBeLessThanOrEqual(w);
      expect(p.y + p.s).toBeLessThanOrEqual(h);
    }
  });

  it('world to canvas round-trips and hits the corners', () => {
    const a = mapArea(paperRect(390, 844));
    const size = 32768;
    expect(worldToCanvas(a, size, 0, 0)).toEqual({ x: a.x, y: a.y });
    const c = worldToCanvas(a, size, size, size);
    expect(c.x).toBeCloseTo(a.x + a.s);
    const back = canvasToWorld(a, size, ...(Object.values(worldToCanvas(a, size, 1234, 5678)) as [number, number]));
    expect(back.x).toBeCloseTo(1234);
    expect(back.y).toBeCloseTo(5678);
  });

  it('wobble is deterministic and seed dependent', () => {
    expect(hash01(3, 4, 5)).toBe(hash01(3, 4, 5));
    expect(wobblyRing(7, 10, 10, 20)).toEqual(wobblyRing(7, 10, 10, 20));
    expect(wobblyRing(7, 10, 10, 20)).not.toEqual(wobblyRing(8, 10, 10, 20));
  });

  it('circle radius to pixels scales with the map and has a floor', () => {
    const a = { x: 0, y: 0, s: 400 };
    expect(radiusToPx(a, 32768, 4096)).toBeCloseTo(50);
    expect(radiusToPx(a, 32768, 10)).toBe(7);
  });

  it('stage of detail follows the radius', () => {
    expect(siteDetail(900)).toBe('unknown');
    expect(siteDetail(401)).toBe('unknown');
    expect(siteDetail(300)).toBe('name');
    expect(siteDetail(149)).toBe('icon');
    expect(siteDetail(40)).toBe('icon');
  });

  it('arrow points along (sin yaw, cos yaw)', () => {
    expect(arrowDir(0).y).toBeCloseTo(1);
    expect(arrowDir(Math.PI / 2).x).toBeCloseTo(1);
  });

  it('ink checksum changes when ink changes', () => {
    const a = new Uint8Array(16);
    const b = new Uint8Array(16);
    b[3] = 200;
    expect(inkChecksum(a)).not.toBe(inkChecksum(b));
    expect(inkChecksum(a)).toBe(inkChecksum(new Uint8Array(16)));
  });
});
