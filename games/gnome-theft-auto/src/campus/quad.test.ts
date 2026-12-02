import { describe, expect, it } from 'vitest';
import { distToSegment, quadItems, QUAD_PATHS, QUAD_WALKS } from './quad';
import { CAMPUS, QUAD_SPOTS } from './types';

const Q = CAMPUS.quad;
const QC = CAMPUS.quadCentre;
const items = quadItems();
const near = (x: number, z: number, d: number): boolean => items.some((i) => Math.hypot(i.piece.x - x, i.piece.z - z) < d);

describe('the quad dressing (FX14 B2)', () => {
  it('plants at least 24 trees (avenues plus the two shade oaks)', () => {
    const trees = items.filter((i) => i.kind === 'tree');
    expect(trees.length).toBeGreaterThanOrEqual(24);
    expect(trees.filter((i) => i.piece.prefab === 'giant-oak')).toHaveLength(2);
  });

  it('keeps every item inside the quad', () => {
    for (const i of items) {
      const { x, z } = i.piece;
      expect(x > Q.minX && x < Q.maxX && z > Q.minZ && z < Q.maxZ, `${i.piece.prefab} at ${x},${z}`).toBe(true);
    }
  });

  it('keeps every item off the ring and the diagonal paths (3 m gravel)', () => {
    for (const i of items) {
      for (const s of QUAD_PATHS) {
        expect(distToSegment(i.piece.x, i.piece.z, s.a, s.b), `${i.piece.prefab} at ${i.piece.x},${i.piece.z}`).toBeGreaterThanOrEqual(1.5 + i.r);
      }
    }
  });

  it('keeps every item 1.5 m off the walkers routes', () => {
    for (const i of items) {
      for (const s of QUAD_WALKS) {
        expect(distToSegment(i.piece.x, i.piece.z, s.a, s.b), `${i.piece.prefab} at ${i.piece.x},${i.piece.z}`).toBeGreaterThanOrEqual(1.5);
      }
    }
  });

  it('keeps the mow strip and the plaza (8 m round the statue) empty', () => {
    const m = QUAD_SPOTS.mowStrip;
    for (const i of items) {
      const { x, z } = i.piece;
      expect(x >= m.minX && x <= m.maxX && z >= m.minZ && z <= m.maxZ, `${i.piece.prefab} in the mow strip`).toBe(false);
      expect(Math.hypot(x - QC.x, z - QC.z), `${i.piece.prefab} by the statue`).toBeGreaterThanOrEqual(8);
    }
  });

  it('dresses every spot', () => {
    const S = QUAD_SPOTS;
    expect(near(S.shadeWest.x, S.shadeWest.z, 5)).toBe(true);
    expect(near(S.shadeEast.x, S.shadeEast.z, 1)).toBe(true);
    expect(items.filter((i) => i.piece.prefab === 'rug' && Math.hypot(i.piece.x - S.reading.x, i.piece.z - S.reading.z) < 6)).toHaveLength(3);
    expect(items.filter((i) => i.piece.prefab === 'croquet-hoop')).toHaveLength(6);
    expect(items.filter((i) => i.piece.prefab === 'croquet-peg')).toHaveLength(1);
    expect(items.filter((i) => i.piece.prefab === 'croquet-mallet')).toHaveLength(2);
    expect(items.filter((i) => i.piece.prefab === 'croquet-ball')).toHaveLength(4);
    expect(items.filter((i) => i.piece.prefab === 'rolling-hoop')).toHaveLength(2);
    expect(items.filter((i) => i.piece.prefab === 'fallen-bicycle')).toHaveLength(1);
  });

  it('only the trees are solid (small trunks)', () => {
    for (const i of items) {
      expect(i.piece.solid).toBe(false);
      if (i.kind === 'tree') expect(i.trunk).toBeLessThanOrEqual(1);
    }
  });
});
