import { describe, expect, it } from 'vitest';
import { cellFromPoint, stepSelection, worldToMap } from './worldMap';

describe('cellFromPoint', () => {
  it('maps the corners of the square to the first and last region', () => {
    expect(cellFromPoint(0, 0, 480, 16)).toEqual({ rx: 0, ry: 0 });
    expect(cellFromPoint(479.9, 479.9, 480, 16)).toEqual({ rx: 15, ry: 15 });
  });

  it('rounds down at region boundaries', () => {
    expect(cellFromPoint(29.99, 0, 480, 16)).toEqual({ rx: 0, ry: 0 });
    expect(cellFromPoint(30, 30, 480, 16)).toEqual({ rx: 1, ry: 1 });
    expect(cellFromPoint(89, 61, 480, 16)).toEqual({ rx: 2, ry: 2 });
  });

  it('returns null outside the square', () => {
    expect(cellFromPoint(480, 0, 480, 16)).toBeNull();
    expect(cellFromPoint(0, 480, 480, 16)).toBeNull();
    expect(cellFromPoint(-1, 5, 480, 16)).toBeNull();
    expect(cellFromPoint(5, -0.5, 480, 16)).toBeNull();
    expect(cellFromPoint(Number.NaN, 5, 480, 16)).toBeNull();
  });
});

describe('stepSelection', () => {
  it('N moves ry - 1', () => {
    expect(stepSelection({ rx: 3, ry: 5 }, 'N', 16)).toEqual({ rx: 3, ry: 4 });
  });

  it('S moves ry + 1, E rx + 1, W rx - 1', () => {
    expect(stepSelection({ rx: 3, ry: 3 }, 'S', 16)).toEqual({ rx: 3, ry: 4 });
    expect(stepSelection({ rx: 3, ry: 3 }, 'E', 16)).toEqual({ rx: 4, ry: 3 });
    expect(stepSelection({ rx: 3, ry: 3 }, 'W', 16)).toEqual({ rx: 2, ry: 3 });
  });

  it('clamps to the world edges', () => {
    expect(stepSelection({ rx: 0, ry: 0 }, 'N', 16)).toEqual({ rx: 0, ry: 0 });
    expect(stepSelection({ rx: 0, ry: 0 }, 'W', 16)).toEqual({ rx: 0, ry: 0 });
    expect(stepSelection({ rx: 15, ry: 15 }, 'S', 16)).toEqual({ rx: 15, ry: 15 });
    expect(stepSelection({ rx: 15, ry: 15 }, 'E', 16)).toEqual({ rx: 15, ry: 15 });
    expect(stepSelection({ rx: 0, ry: 0 }, 'E', 4)).toEqual({ rx: 1, ry: 0 });
    expect(stepSelection({ rx: 3, ry: 3 }, 'S', 4)).toEqual({ rx: 3, ry: 3 });
  });
});

describe('worldToMap', () => {
  it('maps world tile corners to canvas corners', () => {
    expect(worldToMap(0, 0, 480, 16)).toEqual({ x: 0, y: 0 });
    expect(worldToMap(16 * 1024, 16 * 1024, 480, 16)).toEqual({ x: 480, y: 480 });
  });

  it('scales world tiles linearly by canvasSize / (regions * 1024)', () => {
    const p = worldToMap(1024, 512, 480, 16);
    expect(p.x).toBeCloseTo(30, 9);
    expect(p.y).toBeCloseTo(15, 9);
  });

  it('keeps region origins on the grid cell edges', () => {
    const p = worldToMap(2 * 1024, 3 * 1024, 480, 16);
    expect(p.x).toBeCloseTo(2 * 30, 9);
    expect(p.y).toBeCloseTo(3 * 30, 9);
  });
});
