import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import type { KernelViews } from '../sim/kernelStream';
import { T } from '../world/tiles';
import { createNature, NATURE_FADE, OCCLUSION_FADE, occlusionFade } from './nature';
import { scatterCell, bandSig, WINDOW_TILES, CELL_TILES, AREA_NATURE, ALL_TREE_PREFABS, ROW_CROP_PREFABS, type Placement } from './natureScatter';
import { areaAt, AREA_KINDS, type AreaKind } from '../world/areas';
import { buildMacroWorld } from '../world/macro';
import { fieldAt, placeAt, FIELD_TILES, PLOT_TILES } from '../world/landuse';
import type { WorldSpec } from '../world/types';

function viewsWith(fill: (tile: Uint8Array) => void): KernelViews {
  const tile = new Uint8Array(WINDOW_TILES * WINDOW_TILES);
  fill(tile);
  return { tile } as unknown as KernelViews;
}

/** Forest in a 200-tile square, window-local tiles 100..299. */
const forestBlock = (tile: Uint8Array) => {
  for (let y = 100; y < 300; y++) for (let x = 100; x < 300; x++) tile[y * WINDOW_TILES + x] = T.FOREST;
};

/** Camera at window-local tile (200, 200): scene metres (400, 0, 400). */
const CENTER = { x: 400, y: 0, z: 400 };

function instanceMeshes(scene: THREE.Scene): THREE.InstancedMesh[] {
  const out: THREE.InstancedMesh[] = [];
  scene.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh) out.push(o as THREE.InstancedMesh); });
  return out;
}

function totalInstances(scene: THREE.Scene): number {
  return instanceMeshes(scene).reduce((n, m) => n + m.count, 0);
}

function runUpdates(nature: ReturnType<typeof createNature>, views: KernelViews, times: number): void {
  for (let i = 0; i < times; i++) nature.update(CENTER, views, 0, 0);
}

describe('nature near-camera fade', () => {
  it('fades out between a near and a far distance', () => {
    expect(NATURE_FADE.far).toBeGreaterThan(NATURE_FADE.near);
  });
});

describe('nature occlusion fade', () => {
  // Camera at the origin, target 20 m down +z: the segment runs along z from 0 to 20.
  const cam = { x: 0, y: 0, z: 0 };
  const tgt = { x: 0, y: 0, z: 20 };
  const vis = (x: number, y: number, z: number) => occlusionFade(x, y, z, cam, tgt);

  it('is fully visible far from the segment', () => {
    expect(vis(10, 0, 10)).toBe(1);
    expect(vis(0, 8, 10)).toBe(1);
  });

  it('fades to the minimum on the segment, mid-way', () => {
    expect(vis(0, 0, 10)).toBeCloseTo(OCCLUSION_FADE.minVis, 5);
    expect(vis(0, 0, 10)).toBeLessThan(0.2);
  });

  it('stays visible near the target end (last 2 m) and behind the target', () => {
    expect(vis(0, 0, 19.5)).toBe(1);
    expect(vis(0, 0, 21)).toBe(1);
    expect(vis(0, 0, 18.5)).toBe(1);
  });

  it('stays visible right in front of the camera lens (first 0.5 m)', () => {
    expect(vis(0, 0, 0.2)).toBe(1);
  });

  it('falls off smoothly over the falloff band outside the radius', () => {
    const r = OCCLUSION_FADE.radius;
    const f = OCCLUSION_FADE.falloff;
    expect(vis(r - 0.5, 0, 10)).toBeCloseTo(OCCLUSION_FADE.minVis, 5);
    expect(vis(r + f, 0, 10)).toBeCloseTo(1, 5);
    const samples = [0, 0.25, 0.5, 0.75, 1].map((k) => vis(r + k * f, 0, 10));
    for (let i = 1; i < samples.length; i++) expect(samples[i]).toBeGreaterThanOrEqual(samples[i - 1]);
    expect(samples[2]).toBeGreaterThan(OCCLUSION_FADE.minVis);
    expect(samples[2]).toBeLessThan(1);
  });

  it('a degenerate segment (camera on target) fades nothing', () => {
    expect(occlusionFade(0, 0, 0, cam, cam)).toBe(1);
  });

  it('setOcclusion accepts null on either end', () => {
    const scene = new THREE.Scene();
    const nature = createNature(scene);
    expect(() => nature.setOcclusion(cam, tgt)).not.toThrow();
    expect(() => nature.setOcclusion(null, tgt)).not.toThrow();
    expect(() => nature.setOcclusion(cam, null)).not.toThrow();
    nature.dispose();
  });
});

describe('nature view', () => {
  it('a forest block yields instanced trees after enough update() calls', () => {
    const scene = new THREE.Scene();
    const nature = createNature(scene);
    const views = viewsWith(forestBlock);
    runUpdates(nature, views, 1);
    expect(scene.children.length).toBeGreaterThan(0);
    runUpdates(nature, views, 80);
    expect(instanceMeshes(scene).length).toBeGreaterThan(0);
    expect(totalInstances(scene)).toBeGreaterThan(100);
    nature.dispose();
  });

  it('a water-only area yields no instanced meshes', () => {
    const scene = new THREE.Scene();
    const nature = createNature(scene);
    const views = viewsWith((tile) => tile.fill(T.WATER));
    runUpdates(nature, views, 80);
    expect(instanceMeshes(scene).length).toBe(0);
    nature.dispose();
  });

  it('the same inputs give the same placements', () => {
    const tile = new Uint8Array(WINDOW_TILES * WINDOW_TILES);
    forestBlock(tile);
    const a = scatterCell(6, 6, 0, 0, tile, 0);
    const b = scatterCell(6, 6, 0, 0, tile, 0);
    expect(a.length).toBeGreaterThan(0);
    expect(b).toEqual(a);
    // Same placements from a full update run on two fresh scenes.
    const s1 = new THREE.Scene();
    const s2 = new THREE.Scene();
    const n1 = createNature(s1);
    const n2 = createNature(s2);
    const views = viewsWith(forestBlock);
    runUpdates(n1, views, 80);
    runUpdates(n2, views, 80);
    expect(totalInstances(s1)).toBe(totalInstances(s2));
    const m1 = instanceMeshes(s1).map((m) => Array.from(m.instanceMatrix.array));
    const m2 = instanceMeshes(s2).map((m) => Array.from(m.instanceMatrix.array));
    expect(m1).toEqual(m2);
    n1.dispose();
    n2.dispose();
  });

  it('dispose empties the scene', () => {
    const scene = new THREE.Scene();
    const nature = createNature(scene);
    runUpdates(nature, viewsWith(forestBlock), 80);
    expect(scene.children.length).toBeGreaterThan(0);
    nature.dispose();
    expect(scene.children.length).toBe(0);
    expect(instanceMeshes(scene).length).toBe(0);
  });

  it('thins trees with distance: the near band keeps more than the far band', () => {
    const tile = new Uint8Array(WINDOW_TILES * WINDOW_TILES).fill(T.FOREST);
    const near = scatterCell(6, 6, 0, 0, tile, bandSig(50)).length;
    const far = scatterCell(6, 6, 0, 0, tile, bandSig(500)).length;
    expect(near).toBeGreaterThan(far);
    expect(far).toBeGreaterThan(0);
  });
});

describe('wild areas in the nature view', () => {
  const SEED = 1337;

  it('a T.TREE tile always yields a tree in band 0', () => {
    const tile = new Uint8Array(WINDOW_TILES * WINDOW_TILES).fill(T.TREE);
    const out = scatterCell(6, 6, 0, 0, tile, 0, SEED);
    expect(out.length).toBe(CELL_TILES * CELL_TILES);
    expect(out.every((p) => p.tree)).toBe(true);
  });

  it('cells in areas of different kinds use different tree species', () => {
    const uniformKind = (cx: number, cy: number): AreaKind | null => {
      const pts: Array<[number, number]> = [[0, 0], [31, 0], [0, 31], [31, 31], [16, 16]];
      const kinds = new Set(pts.map(([dx, dy]) => areaAt(SEED, cx * CELL_TILES + dx, cy * CELL_TILES + dy).kind));
      return kinds.size === 1 ? [...kinds][0] : null;
    };
    const firstCell = (want: AreaKind): [number, number] => {
      for (let cy = 0; cy < 80; cy++) for (let cx = 0; cx < 80; cx++) if (uniformKind(cx, cy) === want) return [cx, cy];
      throw new Error(`no ${want} cell`);
    };
    const tile = new Uint8Array(WINDOW_TILES * WINDOW_TILES).fill(T.FOREST);
    const treesIn = (kind: AreaKind) => {
      const [cx, cy] = firstCell(kind);
      const ids = new Set(scatterCell(cx, cy, 0, 0, tile, 0, SEED).filter((p) => p.tree).map((p) => p.prefab));
      for (const id of ids) expect(AREA_NATURE[kind].trees).toContain(id);
      return ids;
    };
    const pine = treesIn('pinewood');
    const birch = treesIn('birch-grove');
    expect(pine.size).toBeGreaterThan(0);
    expect(birch.size).toBeGreaterThan(0);
    expect([...birch].some((id) => !pine.has(id))).toBe(true);
  });

  it('the tree scale table covers every area tree, so each one is sized to the same height', () => {
    for (const kind of AREA_KINDS) for (const id of AREA_NATURE[kind].trees) expect(ALL_TREE_PREFABS.has(id)).toBe(true);
  });
});

describe('land use in the nature view', () => {
  const spec = { seed: 1337, regions: 16, regionSize: 2048, metersPerTile: 2, waterStyle: 0, shape: 'fenced-basin' } as WorldSpec;
  const world = buildMacroWorld(spec);
  const seed = spec.seed;

  /** First WORLD tile on a coarse grid that satisfies `pred`. */
  function findTile(pred: (x: number, y: number) => boolean): [number, number] {
    for (let y = 400; y < 16 * 2048; y += 13) for (let x = 400; x < 16 * 2048; x += 13) if (pred(x, y)) return [x, y];
    throw new Error('no matching tile');
  }

  /** A window whose origin is 1000 tiles before (x, y), so (x, y) sits at window-local (1000, 1000). */
  function windowAround(x: number, y: number, fill: (tile: Uint8Array) => void): { tile: Uint8Array; ox: number; oy: number } {
    const tile = new Uint8Array(WINDOW_TILES * WINDOW_TILES);
    fill(tile);
    return { tile, ox: x - 1000, oy: y - 1000 };
  }

  /** Placements of the 5 x 5 cells round (x, y), in a window whose origin is ox, oy. */
  function scatterAround(x: number, y: number, ox: number, oy: number, tile: Uint8Array): Placement[] {
    const c0x = Math.floor(x / CELL_TILES) - 2;
    const c0y = Math.floor(y / CELL_TILES) - 2;
    const out: Placement[] = [];
    for (let cy = c0y; cy < c0y + 5; cy++) for (let cx = c0x; cx < c0x + 5; cx++) {
      out.push(...scatterCell(cx, cy, ox, oy, tile, 0, seed, world));
    }
    return out;
  }

  /** World tile of a placement (scene metres to window tile, plus the window origin). */
  const worldTile = (p: Placement, ox: number, oy: number): [number, number] => [
    Math.floor(p.x / 2) + ox, Math.floor(p.z / 2) + oy,
  ];

  const sizeFor = (wx: number, wy: number): number => (placeAt(world, wx, wy).use === 'allotments' ? PLOT_TILES : FIELD_TILES);

  it('a farmland plane yields crops from the crop table, one crop family per field, in rows', () => {
    const [fx, fy] = findTile((x, y) => placeAt(world, x, y).use === 'farmland' && fieldAt(seed, x, y, FIELD_TILES).edge === 0);
    const { tile, ox, oy } = windowAround(fx, fy, (t) => t.fill(T.FARM));
    const placed = scatterAround(fx, fy, ox, oy, tile);
    expect(placed.length).toBeGreaterThan(20);
    const cropIds = new Set<string>(['giant-sunflower', 'hay-bale', 'haystack', ...Object.values(ROW_CROP_PREFABS).flat()]);
    const rowIds = new Set<string>(Object.values(ROW_CROP_PREFABS).flat());
    for (const p of placed) {
      expect(cropIds.has(p.prefab), p.prefab).toBe(true);
      expect(p.tree).toBe(false);
    }
    // Every tile's prefab belongs to its own field's crop, and rows sit on even row coordinates.
    const families = new Map<number, Set<string>>();
    for (const p of placed) {
      const [wx, wy] = worldTile(p, ox, oy);
      const f = fieldAt(seed, wx, wy, sizeFor(wx, wy));
      const set = families.get(f.id) ?? new Set<string>();
      set.add(f.crop);
      families.set(f.id, set);
      if (f.crop in ROW_CROP_PREFABS) {
        expect(ROW_CROP_PREFABS[f.crop]).toContain(p.prefab);
        expect((f.rowsAlongX ? wy : wx) % 2).toBe(0);
      } else if (f.crop === 'sunflower') {
        expect(p.prefab).toBe('giant-sunflower');
      } else {
        expect(f.crop).toBe('hay');
        expect(['hay-bale', 'haystack']).toContain(p.prefab);
      }
    }
    // Some field grows a row crop and rows are present at all.
    expect(placed.some((p) => rowIds.has(p.prefab))).toBe(true);
  });

  it('a hedgerow tile on a field edge yields a hedge-wall, never a tree', () => {
    const [hx, hy] = findTile((x, y) => placeAt(world, x, y).use === 'farmland' && fieldAt(seed, x, y, FIELD_TILES).edge === 1);
    const { tile, ox, oy } = windowAround(hx, hy, (t) => t.fill(T.TREE));
    const placed = scatterAround(hx, hy, ox, oy, tile);
    const hedges = placed.filter((p) => p.prefab === 'hedge-wall');
    expect(hedges.length).toBeGreaterThan(0);
    for (const h of hedges) {
      expect(h.tree).toBe(false);
      expect(h.scale).toBeGreaterThan(0.45);
      expect(h.scale).toBeLessThan(0.6);
      const [wx, wy] = worldTile(h, ox, oy);
      expect(fieldAt(seed, wx, wy, sizeFor(wx, wy)).edge).toBe(1);
      expect(Math.min(Math.abs(h.yaw), Math.abs(h.yaw - Math.PI / 2))).toBeLessThan(1e-9);
    }
    // Tiles off the hedge keep their trees (the plane is all TREE tiles).
    expect(placed.some((p) => p.tree)).toBe(true);
  });
});
