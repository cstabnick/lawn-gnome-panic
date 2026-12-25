import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { KernelViews } from '../sim/kernelStream';
import { WORLD3D } from '../config';
import { REGION_SIZE, T } from '../world/tiles';
import { TILE_RGB } from '../view3d/terrain3d';
import { buildMacroWorld } from '../world/macro';
import { fieldAt, placeAt } from '../world/landuse';
import type { MacroWorld, WorldSpec } from '../world/types';
import { createLandColour, createTerrain, smoothedHeights } from './terrainMesh';

const N = REGION_SIZE;
const toM = (e: number) => (e / 255) * WORLD3D.elevationM;

/** Synthetic window with only the fields the terrain reads. */
function views(fill: (x: number, y: number) => number, tileOf: (x: number, y: number) => number = () => T.GRASS): KernelViews {
  const elevation = new Uint8Array(N * N);
  const tile = new Uint8Array(N * N);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      elevation[y * N + x] = fill(x, y);
      tile[y * N + x] = tileOf(x, y);
    }
  }
  return { elevation, tile, claim: new Uint8Array(N * N) } as unknown as KernelViews;
}

describe('smoothedHeights', () => {
  it('keeps a constant field constant', () => {
    const w = 8;
    const elev = new Uint8Array(w * w).fill(100);
    const out = new Float32Array(w * w);
    smoothedHeights(elev, 0, 0, w, out, w);
    for (const v of out) expect(v).toBeCloseTo(toM(100), 5);
  });

  it('turns a step edge into a ramp', () => {
    const w = 8;
    const elev = new Uint8Array(w * w);
    for (let y = 0; y < w; y++) for (let x = 4; x < w; x++) elev[y * w + x] = 255;
    const out = new Float32Array(w * w);
    smoothedHeights(elev, 0, 0, w, out, w);
    const row = [0, 1, 2, 3, 4, 5, 6, 7].map((x) => out[4 * w + x]);
    expect(row[0]).toBeCloseTo(0, 5);
    expect(row[7]).toBeCloseTo(toM(255), 5);
    for (let x = 1; x < w; x++) expect(row[x]).toBeGreaterThanOrEqual(row[x - 1]);
    // Two interior points sit strictly between the two plateaus.
    expect(row[3]).toBeGreaterThan(0.5);
    expect(row[3]).toBeLessThan(toM(255) - 0.5);
    expect(row[4]).toBeGreaterThan(row[3]);
  });

  it('reads one tile of border from neighbours', () => {
    const w = 8;
    const elev = new Uint8Array(w * w);
    for (let y = 0; y < w; y++) elev[y * w + 0] = 255; // only column 0 is high
    const out = new Float32Array(1);
    // Point (1, 4) blurs columns 0..2: one high column of three.
    smoothedHeights(elev, 1, 4, 1, out, w);
    expect(out[0]).toBeCloseTo(toM(255) / 3, 5);
    // Point (0, 4) clamps its left neighbour to column 0: columns 0,0,1 -> two high of three.
    smoothedHeights(elev, 0, 4, 1, out, w);
    expect(out[0]).toBeCloseTo((toM(255) * 2) / 3, 5);
  });
});

describe('heightAt', () => {
  it('is zero outside the window', () => {
    const scene = new THREE.Scene();
    const t = createTerrain(scene);
    t.update({ x: 0, y: 0, z: 0 }, views(() => 128), 0, 0);
    expect(t.heightAt(-1, 10)).toBe(0);
    expect(t.heightAt(10, -1)).toBe(0);
    expect(t.heightAt(N * 2 + 2, 10)).toBe(0);
    t.dispose();
  });

  it('is flat on a constant field and bilinear on a slope', () => {
    const scene = new THREE.Scene();
    const t = createTerrain(scene);
    // Elevation rises by one unit per tile in x: tile x has raw value x.
    t.update({ x: 0, y: 0, z: 0 }, views((x) => Math.min(255, x)), 0, 0);
    // Tile 5.5 (scene x 11) lies between tile 5 (value 5) and tile 6 (value 6).
    expect(t.heightAt(11, 20)).toBeCloseTo(toM(5.5), 3);
    // Tile 10 is exact.
    expect(t.heightAt(20, 20)).toBeCloseTo(toM(10), 3);
    t.dispose();

    const flat = createTerrain(new THREE.Scene());
    flat.update({ x: 0, y: 0, z: 0 }, views(() => 128), 0, 0);
    expect(flat.heightAt(100, 300)).toBeCloseTo(toM(128), 3);
    flat.dispose();
  });

  it('sinks a water tile below the shore', () => {
    const scene = new THREE.Scene();
    const t = createTerrain(scene);
    const v = views(
      (x, y) => (x === 100 && y === 100 ? 40 : 200),
      (x, y) => (x === 100 && y === 100 ? T.WATER : T.GRASS),
    );
    t.update({ x: 0, y: 0, z: 0 }, v, 0, 0);
    const bed = t.heightAt(200, 200); // tile (100, 100)
    expect(bed).toBeLessThan(toM(200) - 1.5);
    t.dispose();
  });
});

describe('update', () => {
  it('builds at most two chunks per call and disposes them on dispose', () => {
    const scene = new THREE.Scene();
    const t = createTerrain(scene);
    const v = views(() => 128);
    t.update({ x: 0, y: 0, z: 0 }, v, 0, 0);
    const first = scene.children.length;
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThanOrEqual(2);
    t.update({ x: 0, y: 0, z: 0 }, v, 0, 0);
    expect(scene.children.length).toBeLessThanOrEqual(4);
    t.dispose();
    expect(scene.children.length).toBe(0);
  });

  it('uses frustum culling and fixed matrices on chunk meshes', () => {
    const scene = new THREE.Scene();
    const t = createTerrain(scene);
    t.update({ x: 0, y: 0, z: 0 }, views(() => 128), 0, 0);
    for (const child of scene.children) {
      expect(child.frustumCulled).toBe(true);
      expect(child.matrixAutoUpdate).toBe(false);
    }
    t.dispose();
  });
});

describe('land-use colours', () => {
  const spec = { seed: 1337, regions: 16, regionSize: 2048, metersPerTile: 2, waterStyle: 0, shape: 'fenced-basin' } as WorldSpec;
  const w: MacroWorld = buildMacroWorld(spec);
  const cols = (hex: number): [number, number, number] => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

  // A farmland tile in the first region whose field grows the given crop.
  function findFarmTile(crop: string): [number, number] {
    for (let y = 300; y < 1800; y += 7) {
      for (let x = 300; x < 1800; x += 7) {
        if (placeAt(w, x, y).use !== 'farmland') continue;
        if (fieldAt(spec.seed, x, y).crop === crop) return [x, y];
      }
    }
    throw new Error(`no farmland tile growing ${crop}`);
  }

  it('colours farm tiles by crop: golden wheat, and not the fallow colour', () => {
    const land = createLandColour(w);
    const [wx, wy] = findFarmTile('wheat');
    const [fx, fy] = findFarmTile('fallow');
    const wheat = land(T.FARM, wx, wy, 0);
    const fallow = land(T.FARM, fx, fy, 0);
    expect(wheat).toBeDefined();
    expect(fallow).toBeDefined();
    const [r, g, b] = cols(wheat!);
    expect(r).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(b);
    expect(fallow).not.toBe(wheat);
  });

  it('leaves water and trees to the plain tile colour', () => {
    const land = createLandColour(w);
    expect(land(T.WATER, 5, 5, 0)).toBeUndefined();
    expect(land(T.TREE, 5, 5, 0)).toBeUndefined();
  });

  it('without a world, a farm tile keeps the plain TILE_RGB colour', () => {
    const scene = new THREE.Scene();
    const t = createTerrain(scene);
    t.update({ x: 0, y: 0, z: 0 }, views(() => 128, () => T.FARM), 0, 0);
    const col = (scene.children[0] as THREE.Mesh).geometry.getAttribute('color');
    // Vertex 0 is tile (0, 0): the plain colour, with at most +-NOISE applied.
    const base = TILE_RGB[T.FARM];
    [col.getX(0), col.getY(0), col.getZ(0)].forEach((got, c) => {
      const want = base[c] / 255;
      expect(Math.abs(got - want)).toBeLessThanOrEqual(0.05 * want + 0.005);
    });
    t.dispose();
  });

  it('with a world, a built chunk takes its farm colour from the land use', () => {
    const scene = new THREE.Scene();
    const t = createTerrain(scene, w);
    t.update({ x: 0, y: 0, z: 0 }, views(() => 128, () => T.FARM), 0, 0);
    const col = (scene.children[0] as THREE.Mesh).geometry.getAttribute('color');
    const want = cols(createLandColour(w)(T.FARM, 0, 0, 0)!).map((v) => v / 255);
    [col.getX(0), col.getY(0), col.getZ(0)].forEach((got, c) => {
      expect(Math.abs(got - want[c])).toBeLessThanOrEqual(0.05 * want[c] + 0.005);
    });
    t.dispose();
  });
});
