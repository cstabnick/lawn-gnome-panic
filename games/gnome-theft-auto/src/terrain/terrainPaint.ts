// What the ground is made of: a paint grid with one cell per height-grid cell (TERRAIN.step metres), built once from the
// finished heights (lazily, like the height grid). The ground mesh takes each triangle's texture from it
// (terrainMesh.ts) and the vehicles their driving surface (surfaces.ts). Null everywhere while the terrain is flat, so
// the flat world is unchanged.
//
// The rule, in order (the first that applies wins; roads, the runway and the Basin ice are asphalt / ice before this):
//   1. a trail (road path `trail/...`, within half its width)            -> dirt
//   2. ground at least TERRAIN.rockSlope steep, inside a rock site only (ROCK_SITES, D58) -> rock; elsewhere rules 3-4
//   3. the region's own paint (src/landforms/<region>.ts paint())         -> whatever it says
//   4. within TERRAIN.mudReach of a river or canal bank (outside Turfton) -> mud
//   5. otherwise unpainted: the region's own ground texture and surface
//
// Then the JS paint rules run (src/paintRules: the east's seam and crest, the north's frost, the coast strand, the west),
// which may repaint cells and lay a weighted overlay (frost, thin snow), and the borders between kinds are feathered
// (finishPaint): border cells wobble up to one cell; trail cells never shrink. The ground shader then blends
// neighbouring cells softly (textures.ts groundBlendMaterial, R2-FX01), so no border shows the 2 m grid.
//
// Pure (no three.js): imports only types from textures.ts.
import { distToSeg } from '@lawn/level';
import { TERRAIN, WORLD_HALF } from '../config';
import { regionAt, trails, type RegionId } from '../worldBuild/levels';
import { blendedRegionAt, nearBorder } from './regionBlend';
import { PAINT_KINDS, regionPaintAt, riverDistAt, waterDistAt, type GroundFacts, type PaintKind } from '../landforms';
import type { SurfaceKind } from './surfaces';
import { GRID_N, heightGrid, terrainFlat, terrainOptions } from './terrain';
import type { GroundKind } from './textures';
import { LANDSCAPE } from '../landforms/macro';
import { distToPolyline, valueNoise } from '../landforms/noise';
import { OVERLAY_SOLID, PAINT_RULES, type PaintGrids } from '../paintRules';
import { wasmBuildPaintGrid } from '../wasm/gtaWasm';

/** How each paint kind drives. */
export const PAINT_SURFACE: Record<PaintKind, SurfaceKind> = {
  rock: 'rock', dirt: 'dirt', gravel: 'gravel', mud: 'mud', ice: 'ice', snow: 'snow', sand: 'sand', grass: 'grass',
  farm: 'farm', forest: 'grass', moss: 'grass', meadow: 'grass', straw: 'grass',
};

/** How each paint kind looks (ground texture). */
export const PAINT_GROUND: Record<PaintKind, GroundKind> = {
  rock: 'rock', dirt: 'dirt', gravel: 'gravel', mud: 'mud', ice: 'ice', snow: 'snow', sand: 'sand', grass: 'grass',
  farm: 'farm', forest: 'forest', moss: 'moss', meadow: 'meadow', straw: 'straw',
};

/**
 * The paint kinds that are a region's blanket fill (what a landform's paint() returns for most of its cells when it has
 * no feature there: Mossy Wood's forest/moss, Pardonlin's grass/meadow, the Unmown's straw, ...). Only these blend at a
 * region border; rock, dirt (trails), gravel, mud, ice, snow, sand, farm are the painting itself and stay.
 */
export const AMBIENT_PAINT: ReadonlySet<PaintKind> = new Set<PaintKind>(['grass', 'meadow', 'forest', 'moss', 'straw']);

/** Salt for the base-ground pick (shared with the unpainted cells in terrainMesh.ts). */
export const BASE_BLEND_SALT = 11;

/**
 * The region whose own ground shows as the base at (x, z), for a cell with paint byte `pv` (0 = unpainted).
 * Unpainted and ambient-painted cells near a border take the hash-ragged blend of the two regions; any other paint
 * returns null (keep the paint). `own` is the cell's hard region (regionAt) when the caller already has it.
 * Display only: the discrete paint (surfaces, minimap, the Wasm paint kernel) is unchanged.
 */
export function blendedBaseRegion(pv: number, x: number, z: number, own: RegionId = regionAt(x, z)): RegionId | null {
  if (pv !== 0 && !AMBIENT_PAINT.has(PAINT_KINDS[pv - 1])) return null;
  if (!nearBorder(x, z)) return pv === 0 ? own : null;
  const id = blendedRegionAt(x, z, BASE_BLEND_SALT);
  if (pv === 0) return id;
  return id === own ? null : id;
}

let paint: Uint8Array | null = null;
let raw: Uint8Array | null = null;
let ruled: Uint8Array | null = null;
let shade: { base: Uint8Array; overlay: Uint8Array; weight: Uint8Array } | null = null;
let builtFor: Float32Array | null = null;

/** Where the lore says rock (D58): the Hatbrim, and the Highland Spine where the Spine Cut and the Keyhole are. */
export const ROCK_SITES: readonly { id: string; points: readonly (readonly [number, number])[]; r: number }[] = ([
  ['ridge/hatbrim', 15], ['ridge/highland-spine', 10],
] as const).flatMap(([id, pad]) => {
  const f = LANDSCAPE.features.find((q) => q.id === id);
  return f ? [{ id: id as string, points: f.points as readonly (readonly [number, number])[], r: f.r + pad }] : [];
});

export function inRockSite(x: number, z: number): boolean {
  for (const s of ROCK_SITES) if (distToPolyline(x, z, s.points) <= s.r) return true;
  return false;
}

/** Rasterise the trails (cells whose centre is within half the trail's width) into `out` as `value`. */
function rasterTrails(out: Uint8Array, value: number): void {
  const C = GRID_N - 1, S = TERRAIN.step, H = WORLD_HALF;
  for (const t of trails()) {
    const half = (t.width || TERRAIN.trailWidth) / 2;
    for (let k = 0; k + 1 < t.points.length; k++) {
      const [ax, az] = t.points[k], [bx, bz] = t.points[k + 1];
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - half + H) / S) - 1), i1 = Math.min(C - 1, Math.ceil((Math.max(ax, bx) + half + H) / S));
      const j0 = Math.max(0, Math.floor((Math.min(az, bz) - half + H) / S) - 1), j1 = Math.min(C - 1, Math.ceil((Math.max(az, bz) + half + H) / S));
      for (let j = j0; j <= j1; j++) {
        const z = -H + (j + 0.5) * S;
        for (let i = i0; i <= i1; i++) {
          if (distToSeg(-H + (i + 0.5) * S, z, ax, az, bx, bz) <= half) out[j * C + i] = value;
        }
      }
    }
  }
}

/** Rules 1-4 as the kernel computes them (the Wasm kernel or the JS mirror). */
function rawPaint(g: Float32Array): Uint8Array {
  const fromWasm = wasmBuildPaintGrid(g);
  if (fromWasm) return fromWasm;
  const N = GRID_N;
  const C = N - 1;
  const S = TERRAIN.step;
  const H = WORLD_HALF;
  const out = new Uint8Array(C * C);
  const DIRT = PAINT_KINDS.indexOf('dirt') + 1;
  const ROCK = PAINT_KINDS.indexOf('rock') + 1;
  const MUD = PAINT_KINDS.indexOf('mud') + 1;
  rasterTrails(out, DIRT);
  const facts: GroundFacts = { height: 0, slope: 0, riverDist: 0, waterDist: 0, region: 'turfton' };
  for (let j = 0; j < C; j++) {
    const z = -H + (j + 0.5) * S;
    for (let i = 0; i < C; i++) {
      const idx = j * C + i;
      if (out[idx] !== 0) continue;
      const x = -H + (i + 0.5) * S;
      const region = regionAt(x, z);
      if (region === 'turfton') continue;
      const h00 = g[j * N + i], h10 = g[j * N + i + 1], h01 = g[(j + 1) * N + i], h11 = g[(j + 1) * N + i + 1];
      const dx = (h10 - h00 + h11 - h01) / (2 * S), dz = (h01 - h00 + h11 - h10) / (2 * S);
      const slope = Math.hypot(dx, dz);
      if (slope >= TERRAIN.rockSlope) { out[idx] = ROCK; continue; }
      facts.height = (h00 + h10 + h01 + h11) / 4;
      facts.slope = slope;
      facts.riverDist = riverDistAt(x, z);
      facts.waterDist = waterDistAt(x, z);
      facts.region = region;
      const own = regionPaintAt(x, z, facts);
      if (own) out[idx] = PAINT_KINDS.indexOf(own) + 1;
      else if (facts.riverDist < TERRAIN.mudReach) out[idx] = MUD;
    }
  }
  return out;
}

export { DUST_SEAM_X, WIND_SITE } from '../paintRules/east';

/** Pass 1: rock outside the rock sites takes the region's own paint (rules 3-4). Pass 2: feather the borders. */
function finishPaint(rawGrid: Uint8Array, g: Float32Array): Uint8Array {
  const N = GRID_N, C = N - 1, S = TERRAIN.step, H = WORLD_HALF;
  const ROCK = PAINT_KINDS.indexOf('rock') + 1;
  const MUD = PAINT_KINDS.indexOf('mud') + 1;
  const base = rawGrid.slice();
  const facts: GroundFacts = { height: 0, slope: 0, riverDist: 0, waterDist: 0, region: 'turfton' };
  for (let j = 0; j < C; j++) {
    const z = -H + (j + 0.5) * S;
    for (let i = 0; i < C; i++) {
      const idx = j * C + i;
      if (base[idx] !== ROCK) continue;
      const x = -H + (i + 0.5) * S;
      if (inRockSite(x, z)) continue;
      const h00 = g[j * N + i], h10 = g[j * N + i + 1], h01 = g[(j + 1) * N + i], h11 = g[(j + 1) * N + i + 1];
      const dx = (h10 - h00 + h11 - h01) / (2 * S), dz = (h01 - h00 + h11 - h10) / (2 * S);
      facts.height = (h00 + h10 + h01 + h11) / 4;
      facts.slope = Math.hypot(dx, dz);
      facts.riverDist = riverDistAt(x, z);
      facts.waterDist = waterDistAt(x, z);
      facts.region = regionAt(x, z);
      const own = regionPaintAt(x, z, facts);
      base[idx] = own ? PAINT_KINDS.indexOf(own) + 1 : facts.riverDist < TERRAIN.mudReach ? MUD : 0;
    }
  }
  const trailMask = new Uint8Array(C * C);
  rasterTrails(trailMask, 1);
  // R2-FX01: the JS paint rules (src/paintRules/*), which may also lay a weighted overlay.
  const overlay = new Uint8Array(C * C), weight = new Uint8Array(C * C);
  const grids: PaintGrids = { C, base, overlay, weight, trail: trailMask, raw: rawGrid, heights: g };
  for (const rule of PAINT_RULES) rule(grids);
  ruled = base.slice();
  // Pass 2: border cells read from a noise-warped neighbour, so a border wobbles by up to a cell. Trail cells stay put.
  const out = base.slice();
  const jitter = (a: number, b: number): number => ((Math.imul(a, 73856093) ^ Math.imul(b, 19349663)) >>> 0) / 4294967296 - 0.5;
  for (let j = 0; j < C; j++) {
    for (let i = 0; i < C; i++) {
      const idx = j * C + i;
      const v = base[idx];
      if (trailMask[idx]) continue;
      if (!((i > 0 && base[idx - 1] !== v) || (i < C - 1 && base[idx + 1] !== v) || (j > 0 && base[idx - C] !== v) || (j < C - 1 && base[idx + C] !== v))) continue;
      const x = -H + (i + 0.5) * S, z = -H + (j + 0.5) * S;
      const di = Math.round(valueNoise(x / 9, z / 9, 5821) * 1.1 + jitter(i, j) * 0.5);
      const dj = Math.round(valueNoise(x / 9, z / 9, 9137) * 1.1 + jitter(j + 7919, i + 104729) * 0.5);
      const ni = Math.min(C - 1, Math.max(0, i + Math.max(-1, Math.min(1, di))));
      const nj = Math.min(C - 1, Math.max(0, j + Math.max(-1, Math.min(1, dj))));
      out[idx] = base[nj * C + ni];
    }
  }
  shade = { base: out, overlay, weight };
  // The discrete paint (surfaces, minimap, paintAt): the overlay where it is at least half on.
  const fin = out.slice();
  for (let k = 0; k < fin.length; k++) if (overlay[k] !== 0 && weight[k] >= OVERLAY_SOLID) fin[k] = overlay[k];
  return fin;
}

function buildPaint(g: Float32Array): Uint8Array {
  raw = rawPaint(g);
  return finishPaint(raw, g);
}

function ensure(): Uint8Array | null {
  if (terrainFlat() || !terrainOptions().landforms) return null;
  const g = heightGrid();
  if (!g) return null;
  if (!paint || builtFor !== g) { paint = buildPaint(g); builtFor = g; }
  return paint;
}

/**
 * What the ground shader draws (R2-FX01), or null: the feathered base paint, and the overlay kind and its 0..255 weight
 * per cell (same coding as paintGridBytes). The shader blends neighbouring cells softly; paintGridBytes is the
 * discrete answer (overlay where weight >= OVERLAY_SOLID).
 */
export function paintShadeBytes(): { base: Uint8Array; overlay: Uint8Array; weight: Uint8Array } | null {
  return ensure() ? shade : null;
}

/** For tests: the base grid after the JS paint rules and before the feather, or null. */
export function paintRuledBytes(): Uint8Array | null {
  return ensure() ? ruled : null;
}

/** Finished (GRID_N - 1)^2 surface paint byte raster (0 = unpainted, 1..12 = PAINT_KINDS[v - 1] -> PAINT_GROUND), or null. */
export function paintGridBytes(): Uint8Array | null {
  return ensure();
}

/** The raw grid before the rock rule and the feathering (the kernel's contract), or null. */
export function paintRawBytes(): Uint8Array | null {
  return ensure() ? raw : null;
}

/** The paint at world (x, z), or null where it is unpainted (and everywhere while flat or without landforms). */
export function paintAt(x: number, z: number): PaintKind | null {
  const p = ensure();
  if (!p) return null;
  const C = GRID_N - 1;
  const i = Math.floor((x + WORLD_HALF) / TERRAIN.step), j = Math.floor((z + WORLD_HALF) / TERRAIN.step);
  if (i < 0 || j < 0 || i >= C || j >= C) return null;
  const v = p[j * C + i];
  return v === 0 ? null : PAINT_KINDS[v - 1];
}

/** The driving surface the paint gives at (x, z), or null (unpainted / flat). */
export function paintedSurfaceAt(x: number, z: number): SurfaceKind | null {
  const p = paintAt(x, z);
  return p ? PAINT_SURFACE[p] : null;
}

/** The ground texture the paint gives at (x, z), or null (unpainted / flat). */
export function paintedGroundAt(x: number, z: number): GroundKind | null {
  const p = paintAt(x, z);
  return p ? PAINT_GROUND[p] : null;
}
