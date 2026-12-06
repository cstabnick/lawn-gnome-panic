import { describe, expect, it } from 'vitest';
import {
  cellFromPoint,
  cellFromView,
  clampView,
  panBy,
  stepSelection,
  windowRectOnMap,
  worldToMap,
  zoomAround,
  type MapView,
} from './worldMap';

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
    expect(worldToMap(16 * 2048, 16 * 2048, 480, 16)).toEqual({ x: 480, y: 480 });
  });

  it('scales world tiles linearly by canvasSize / (regions * 2048)', () => {
    const p = worldToMap(2048, 1024, 480, 16);
    expect(p.x).toBeCloseTo(30, 9);
    expect(p.y).toBeCloseTo(15, 9);
  });

  it('keeps region origins on the grid cell edges', () => {
    const p = worldToMap(2 * 2048, 3 * 2048, 480, 16);
    expect(p.x).toBeCloseTo(2 * 30, 9);
    expect(p.y).toBeCloseTo(3 * 30, 9);
  });
});

describe('clampView', () => {
  it('clamps zoom to 1..16', () => {
    expect(clampView({ zoom: 100, panX: 0, panY: 0 }, 480).zoom).toBe(16);
    expect(clampView({ zoom: 0.1, panX: 0, panY: 0 }, 480).zoom).toBe(1);
  });

  it('keeps the zoomed square covering the canvas', () => {
    const v = clampView({ zoom: 2, panX: 50, panY: -900 }, 480);
    expect(v.panX).toBe(0);
    expect(v.panY).toBe(-480);
    const far = clampView({ zoom: 4, panX: -5000, panY: 5000 }, 480);
    expect(far.panX).toBe(480 - 1920);
    expect(far.panY).toBe(0);
  });
});

describe('zoomAround', () => {
  it('keeps the point under the cursor fixed', () => {
    const v: MapView = { zoom: 2, panX: -100, panY: -50 };
    const px = 200;
    const py = 150;
    const before = { x: (px - v.panX) / v.zoom, y: (py - v.panY) / v.zoom };
    const z = zoomAround(v, 480, px, py, 1.5);
    expect(z.zoom).toBeCloseTo(3, 9);
    expect((px - z.panX) / z.zoom).toBeCloseTo(before.x, 6);
    expect((py - z.panY) / z.zoom).toBeCloseTo(before.y, 6);
  });
});

describe('panBy', () => {
  it('pans and clamps to the canvas', () => {
    expect(panBy({ zoom: 2, panX: 0, panY: 0 }, 480, -30, -20)).toEqual({ zoom: 2, panX: -30, panY: -20 });
    expect(panBy({ zoom: 2, panX: -900, panY: 0 }, 480, -100, 0).panX).toBe(-480);
  });
});

describe('cellFromView', () => {
  it('equals cellFromPoint at zoom 1', () => {
    const v: MapView = { zoom: 1, panX: 0, panY: 0 };
    for (const [x, y] of [[0, 0], [29.99, 0], [30, 30], [479.9, 479.9], [480, 0], [-1, 5]]) {
      expect(cellFromView(x, y, 480, 16, v)).toEqual(cellFromPoint(x, y, 480, 16));
    }
  });

  it('maps through the zoom and pan', () => {
    // zoom 2, square offset by (-480, -480): the canvas centre is the centre of the world.
    expect(cellFromView(240, 240, 480, 16, { zoom: 2, panX: -240, panY: -240 })).toEqual({ rx: 8, ry: 8 });
  });

  it('keeps every cell index in range at 64 regions', () => {
    const views: MapView[] = [
      { zoom: 1, panX: 0, panY: 0 },
      { zoom: 16, panX: -7000, panY: -7000 },
      { zoom: 16, panX: 0, panY: 0 },
      { zoom: 5.5, panX: -123, panY: -456 },
    ];
    for (const v of views) {
      for (let y = 0; y < 480; y += 7) {
        for (let x = 0; x < 480; x += 7) {
          const c = cellFromView(x, y, 480, 64, v);
          if (c) {
            expect(c.rx).toBeGreaterThanOrEqual(0);
            expect(c.rx).toBeLessThan(64);
            expect(c.ry).toBeGreaterThanOrEqual(0);
            expect(c.ry).toBeLessThan(64);
          }
        }
      }
    }
  });
});

describe('windowRectOnMap', () => {
  it('places the window at its world position on a 16-region map', () => {
    expect(windowRectOnMap({ originX: 2048, originY: 4096 }, 480, 16, { zoom: 1, panX: 0, panY: 0 })).toEqual({
      x: 30,
      y: 60,
      w: 30,
      h: 30,
    });
  });

  it('follows the view', () => {
    const r = windowRectOnMap({ originX: 2048, originY: 4096 }, 480, 16, { zoom: 2, panX: -30, panY: -60 });
    expect(r.x).toBeCloseTo(30, 9);
    expect(r.y).toBeCloseTo(60, 9);
    expect(r.w).toBeCloseTo(60, 9);
    expect(r.h).toBeCloseTo(60, 9);
  });
});
