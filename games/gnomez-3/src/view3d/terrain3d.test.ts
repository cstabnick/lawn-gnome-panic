import { describe, expect, it } from 'vitest';
import { baseBoxes, buildHeightfield, claimRgb, terrainStats, TILE_RGB } from './terrain3d';

function grid(w: number, h: number, fill = 0) {
  return {
    tiles: new Uint8Array(w * h).fill(fill),
    elevation: new Uint8Array(w * h),
    claim: new Uint8Array(w * h),
  };
}

describe('buildHeightfield', () => {
  it('makes 128x128 vertices for a 2048 grid sampled every 16 tiles', () => {
    const g = grid(2048, 2048);
    const hf = buildHeightfield(g.tiles, g.elevation, g.claim, 2048, 2048, 16);
    expect(hf.cells).toBe(128);
    expect(hf.positions.length / 3).toBe(128 * 128);
    expect(hf.colors.length / 3).toBe(128 * 128);
    expect(hf.indices.length).toBe(127 * 127 * 6);
  });

  it('colours a claimed cell differently from an unclaimed one', () => {
    const g = grid(64, 64, 3); // grassland everywhere
    g.claim[0] = 2; // claim the cell at vertex (0,0)
    const hf = buildHeightfield(g.tiles, g.elevation, g.claim, 64, 64, 16);
    const claimed = [hf.colors[0], hf.colors[1], hf.colors[2]];
    const free = [hf.colors[3], hf.colors[4], hf.colors[5]];
    expect(claimed).not.toEqual(free);
  });

  it('mixes claims by 30 percent toward the owner colour', () => {
    const g = grid(16, 16, 3);
    g.claim[0] = 5;
    const hf = buildHeightfield(g.tiles, g.elevation, g.claim, 16, 16, 16);
    const base = TILE_RGB[3];
    const owner = claimRgb(5);
    for (let c = 0; c < 3; c++) {
      const expected = (base[c] / 255) * 0.7 + (owner[c] / 255) * 0.3;
      expect(hf.colors[c]).toBeCloseTo(expected, 5);
    }
  });

  it('keeps every index inside the vertex range', () => {
    const g = grid(100, 70, 1);
    const hf = buildHeightfield(g.tiles, g.elevation, g.claim, 100, 70, 16);
    const vertexCount = hf.positions.length / 3;
    expect(hf.indices.length % 3).toBe(0);
    for (const i of hf.indices) expect(i).toBeLessThan(vertexCount);
  });

  it('scales elevation into the 0..8 height range', () => {
    const g = grid(16, 16, 3);
    g.elevation[0] = 255;
    const hf = buildHeightfield(g.tiles, g.elevation, g.claim, 16, 16, 16);
    expect(hf.positions[1]).toBeCloseTo(8, 5);
    expect(hf.positions[4]).toBeCloseTo(0, 5);
  });
});

describe('claimRgb', () => {
  it('gives neighbouring slots different colours', () => {
    expect(claimRgb(1)).not.toEqual(claimRgb(2));
    expect(claimRgb(3)).not.toEqual(claimRgb(4));
  });
});

describe('baseBoxes', () => {
  it('returns one box per non-zero base within count', () => {
    const kind = new Uint8Array([0, 1, 0, 3, 2]);
    const x = new Uint16Array([9, 10, 11, 12, 13]);
    const y = new Uint16Array([1, 2, 3, 4, 5]);
    const boxes = baseBoxes(kind, x, y, 4);
    expect(boxes.map((b) => [b.x, b.y])).toEqual([
      [10, 2],
      [12, 4],
    ]);
    for (const b of boxes) expect(b.h).toBeGreaterThan(0);
  });
});

describe('terrainStats', () => {
  it('matches the built arrays', () => {
    const s = terrainStats(2048, 2048, 16);
    expect(s.vertices).toBe(128 * 128);
    expect(s.indices).toBe(127 * 127 * 6);
    expect(s.cells).toBe(128);
  });
});
