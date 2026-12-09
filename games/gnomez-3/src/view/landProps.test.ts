import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import type { KernelViews } from '../sim/kernelStream';
import type { StaticPrefabPlacement } from '@lawn/prefabs';
import { buildMacroWorld } from '../world/macro';
import { golfCourse, placeAt } from '../world/landuse';
import { areaAt, type AreaInfo } from '../world/areas';
import { T } from '../world/tiles';
import type { MacroWorld, WorldSpec } from '../world/types';
import { CELL_TILES, WINDOW_TILES } from './natureScatter';
import { createLandProps, landPropsForCell } from './landProps';

const spec = { seed: 1337, regions: 16, regionSize: 2048, metersPerTile: 2, waterStyle: 0, shape: 'fenced-basin' } as WorldSpec;
const w: MacroWorld = buildMacroWorld(spec);
const SEED = spec.seed;

/** Scans the world coarsely for areas of the given land use (up to `max`). */
function findAreas(use: string, max: number): AreaInfo[] {
  const found = new Map<number, AreaInfo>();
  const size = 16 * 2048;
  for (let y = 400; y < size - 400 && found.size < max; y += 300) {
    for (let x = 400; x < size - 400 && found.size < max; x += 300) {
      const p = placeAt(w, x, y);
      if (p.use === use && !found.has(p.id)) found.set(p.id, p);
    }
  }
  return [...found.values()];
}

/** Window origin that puts area `a` in the middle of the 2048-tile window. */
function originFor(a: AreaInfo): { ox: number; oy: number } {
  return { ox: a.cx - 1024, oy: a.cy - 1024 };
}

/** A window-local tile plane: `fill(wx, wy)` inside `radius` tiles of (cx, cy), grass elsewhere. */
function plane(fill: (wx: number, wy: number) => number, ox: number, oy: number, cx: number, cy: number, radius: number): Uint8Array {
  const tile = new Uint8Array(WINDOW_TILES * WINDOW_TILES).fill(T.GRASS);
  for (let wy = cy - radius; wy <= cy + radius; wy++) {
    for (let wx = cx - radius; wx <= cx + radius; wx++) {
      tile[(wy - oy) * WINDOW_TILES + (wx - ox)] = fill(wx, wy);
    }
  }
  return tile;
}

/** Cell indices of the (2r+1)^2 block round a world tile. */
function cellsAround(wx: number, wy: number, r = 1): [number, number][] {
  const cx = Math.floor(wx / CELL_TILES);
  const cy = Math.floor(wy / CELL_TILES);
  const out: [number, number][] = [];
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) out.push([x, y]);
  return out;
}

/** Scene metres of a world tile centre. */
const sceneX = (wx: number, ox: number): number => (wx - ox) * 2 + 1;
const sceneZ = (wy: number, oy: number): number => (wy - oy) * 2 + 1;

const golf = findAreas('golf', 40).find((a) => golfCourse(SEED, a).holes.some((h) => placeAt(w, h.green.x, h.green.y).use === 'golf'));
const pasture = findAreas('pasture', 1)[0];

describe('land props', () => {
  it('puts a flagstick on a green of a golf area, on a ground tile', () => {
    expect(golf).toBeDefined();
    const area = golf!;
    const { ox, oy } = originFor(area);
    // Park on the golf area's own tiles, grass elsewhere.
    const tile = plane((wx, wy) => (areaAt(SEED, wx, wy).id === area.id ? T.PARK : T.GRASS), ox, oy, area.cx, area.cy, 200);
    const hole = golfCourse(SEED, area).holes.find((h) => placeAt(w, h.green.x, h.green.y).use === 'golf')!;
    const g = hole.green;
    const out: StaticPrefabPlacement[] = [];
    for (const [cx, cy] of cellsAround(g.x, g.y)) out.push(...landPropsForCell(w, cx, cy, ox, oy, tile));
    const flags = out.filter((p) => p.id === 'golf-flagstick');
    expect(flags.length).toBeGreaterThan(0);
    const near = flags.some((p) => Math.hypot(p.x - sceneX(g.x, ox), p.z - sceneZ(g.y, oy)) <= 2);
    expect(near).toBe(true);
    // No flagstick lands on a tile of the wrong kind or the wrong land use.
    for (const p of flags) {
      const wx = Math.floor(p.x / 2) + ox;
      const wy = Math.floor(p.z / 2) + oy;
      expect([T.GRASS, T.PARK]).toContain(tile[(wy - oy) * WINDOW_TILES + (wx - ox)]);
      expect(placeAt(w, wx, wy).use).toBe('golf');
    }
  });

  it('gives pasture cells dry-stone walls, deterministically', () => {
    expect(pasture).toBeDefined();
    const area = pasture!;
    const { ox, oy } = originFor(area);
    const tile = new Uint8Array(WINDOW_TILES * WINDOW_TILES).fill(T.GRASS);
    const cells = cellsAround(area.cx, area.cy, 3);
    const ids: string[] = [];
    for (const [cx, cy] of cells) ids.push(...landPropsForCell(w, cx, cy, ox, oy, tile).map((p) => p.id));
    expect(ids).toContain('dry-stone-wall');
    const [cx, cy] = cells[Math.floor(cells.length / 2)];
    const a = JSON.stringify(landPropsForCell(w, cx, cy, ox, oy, tile));
    const b = JSON.stringify(landPropsForCell(w, cx, cy, ox, oy, tile));
    expect(a).toBe(b);
  });

  it('builds props in a golf area and disposes them cleanly', () => {
    expect(golf).toBeDefined();
    const area = golf!;
    const { ox, oy } = originFor(area);
    const tile = new Uint8Array(WINDOW_TILES * WINDOW_TILES).fill(T.GRASS);
    const views = { tile } as unknown as KernelViews;
    const scene = new THREE.Scene();
    const lp = createLandProps(scene, w, () => 0);
    const center = { x: (area.cx - ox) * 2, y: 0, z: (area.cy - oy) * 2 };
    for (let i = 0; i < 40; i++) lp.update(center, views, ox, oy);
    expect(scene.children.length).toBeGreaterThan(0);
    lp.dispose();
    expect(scene.children.length).toBe(0);
  });
});

describe('land props per field', () => {
  it('farmland gets at most one scarecrow per field, not one per tile', () => {
    const farm = findAreas('farmland', 1)[0];
    expect(farm).toBeTruthy();
    const { ox, oy } = originFor(farm);
    const tile = plane(() => T.FARM, ox, oy, farm.cx, farm.cy, 60);
    let scare = 0;
    const cells = cellsAround(farm.cx, farm.cy, 1);
    for (const [cx, cy] of cells) {
      for (const p of landPropsForCell(w, cx, cy, ox, oy, tile)) if (p.id.includes('scarecrow')) scare++;
    }
    // 9 cells of 32 tiles hold a few 44-tile fields: a handful of scarecrows at most.
    expect(scare).toBeLessThanOrEqual(6);
  });
});
