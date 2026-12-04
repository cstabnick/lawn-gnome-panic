// R2-FX03 (G9 N1): the big map's region edges wander like a hand-drawn line, the same line on both sides of a shared
// edge (no gap), and the world's rim stays put.
import { describe, expect, it } from 'vitest';
import { wobblyBorder } from './hud';

const H = 1400;

describe('wobblyBorder', () => {
  it('gives two regions that share an edge the same line', () => {
    const a: [number, number][] = [[0, 0], [600, 0], [600, 600]];
    const b: [number, number][] = [[600, 0], [0, 0], [0, -600]];
    const key = (p: [number, number]) => `${p[0].toFixed(3)},${p[1].toFixed(3)}`;
    const wa = new Set(wobblyBorder(a, H).map(key));
    const wb = new Set(wobblyBorder(b, H).map(key));
    // Every point of a's first edge (0,0)->(600,0) is also a point of b's edge (600,0)->(0,0).
    const n = Math.round(600 / 22);
    const shared = wobblyBorder(a, H).slice(0, n).map(key);
    for (const p of shared) expect(wb.has(p)).toBe(true);
    expect(wa.size).toBeGreaterThan(3);
  });

  it('moves interior points but not points on the world rim', () => {
    const rim: [number, number][] = [[H, H], [H, -H], [0, 0]];
    const out = wobblyBorder(rim, H);
    expect(out[0]).toEqual([H, H]);
    const moved = out.some(([x, z], i) => i > 0 && Math.abs(x) < H - 100 && Math.abs(z) < H - 100 && (x % 1 !== 0 || z % 1 !== 0));
    expect(moved).toBe(true);
  });
});
