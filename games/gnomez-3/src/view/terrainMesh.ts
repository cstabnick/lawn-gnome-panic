// Chunked heightfield terrain from the kernel's ELEVATION plane (E4.1).
//
// Scene space is window-local metres: X = localTileX * 2, Z = localTileY * 2, Y up. Chunks are 64x64 tiles
// (128 m) on the world tile grid, so a chunk keeps its key while the window slides. Three LOD rings around the
// camera: ring 0 one vertex per tile (2 m) within 150 m, ring 1 every 2 tiles (4 m) to 300 m, ring 2 every
// 4 tiles (8 m) to the draw distance. Each chunk edge gets a short downward skirt so LOD seams have no cracks.
//
// Heights: bilinear sampling of the kernel elevation, then a 3x3 blur over the 1-tile grid. Water tiles sink to a
// bed below the shore. heightAt() reads the same function, so the ring-0 mesh and heightAt agree.
import * as THREE from 'three';
import type { KernelViews } from '../sim/kernelStream';
import type { Vec3 } from '../game/types';
import { WORLD3D } from '../config';
import { REGION_SIZE, T } from '../world/tiles';
import { CLAIM_MIX, TILE_RGB, claimRgb } from '../view3d/terrain3d';
import { LAYER, flatLayer } from '@lawn/depth';

/** Tiles per chunk side (128 m). */
const CHUNK = 64;
/** Metres per tile (the kernel's tile size). */
const TILE_M = 2;
/** Depth of the seam skirts, metres. */
const SKIRT_M = 5;
/** Water bed sits this far below the lowest neighbouring land. */
const BED_DROP_M = 1.5;
/** Water surface sits this far above its tile's level. */
const WATER_LIFT_M = 0.05;
/** Per-vertex colour noise, +- this share. */
const NOISE = 0.04;
/** Chunk centre distance (m) below which each LOD ring applies. */
const RING_M = [150, 300] as const;
/** Tiles between vertices per ring. */
const RING_STEP = [1, 2, 4] as const;
/** Updates before a built chunk is rebuilt from fresh tile data, if budget is spare. */
const STALE_UPDATES = 180;
/** Chunks built per update() call. */
const BUILD_BUDGET = 2;
/** Shared grid margin: one tile of border on each side of the chunk. */
const GRID = CHUNK + 3;

const WATER_RAW_TILE = T.WATER;

/**
 * 3x3 blur of the kernel elevation at tile point (x, y), in metres. Reads outside the window clamp to its edge.
 * Pure and exported for the tests.
 */
export function smoothedAt(elevation: Uint8Array, x: number, y: number, width = REGION_SIZE): number {
  const height = Math.floor(elevation.length / width);
  let sum = 0;
  for (let dy = -1; dy <= 1; dy++) {
    const cy = Math.min(Math.max(y + dy, 0), height - 1);
    for (let dx = -1; dx <= 1; dx++) {
      const cx = Math.min(Math.max(x + dx, 0), width - 1);
      sum += elevation[cy * width + cx];
    }
  }
  return (sum / 9 / 255) * WORLD3D.elevationM;
}

/**
 * Smoothed heights (metres) for a `size` x `size` block of tile points starting at (x0, y0), row-major into
 * `out`. Each point is the 3x3 blur of the elevation around it, so the block reads one tile of border from its
 * neighbours (clamped at the window edge).
 */
export function smoothedHeights(
  elevation: Uint8Array,
  x0: number,
  y0: number,
  size: number,
  out: Float32Array,
  width = REGION_SIZE,
): void {
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) out[j * size + i] = smoothedAt(elevation, x0 + i, y0 + j, width);
  }
}

/** Cheap deterministic hash of two integers to [0, 1). Used for per-vertex colour noise. */
function hash01(a: number, b: number): number {
  let h = Math.imul(a, 0x27d4eb2d) ^ Math.imul(b, 0x165667b1);
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

function clampIdx(v: number): number {
  return Math.min(Math.max(v, 0), REGION_SIZE - 1);
}

/** Height (metres) of tile point (x, y): smoothed elevation, or the water bed for a water tile. */
function pointHeight(views: KernelViews, x: number, y: number): number {
  const cx = clampIdx(x);
  const cy = clampIdx(y);
  const smooth = smoothedAt(views.elevation, cx, cy);
  if (views.tile[cy * REGION_SIZE + cx] !== WATER_RAW_TILE) return smooth;
  // Bed: below the lowest land around the water tile, and never above its own raw height.
  let shore = Infinity;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = clampIdx(cx + dx);
      const ny = clampIdx(cy + dy);
      if (views.tile[ny * REGION_SIZE + nx] === WATER_RAW_TILE) continue;
      shore = Math.min(shore, smoothedAt(views.elevation, nx, ny));
    }
  }
  if (shore === Infinity) shore = smooth;
  const raw = (views.elevation[cy * REGION_SIZE + cx] / 255) * WORLD3D.elevationM;
  return Math.min(shore - BED_DROP_M, raw);
}

/** Vertex colour (linear 0..1 floats) of tile (x, y), with claim tint and deterministic noise. */
function tileColour(views: KernelViews, x: number, y: number, worldX: number, worldY: number, out: number[], at: number): void {
  const i = clampIdx(y) * REGION_SIZE + clampIdx(x);
  const rgb = TILE_RGB[views.tile[i]] ?? [128, 128, 128];
  let r = rgb[0] / 255;
  let g = rgb[1] / 255;
  let b = rgb[2] / 255;
  const claim = views.claim[i];
  if (claim !== 0) {
    const [or, og, ob] = claimRgb(claim - 1);
    r = r * (1 - CLAIM_MIX) + (or / 255) * CLAIM_MIX;
    g = g * (1 - CLAIM_MIX) + (og / 255) * CLAIM_MIX;
    b = b * (1 - CLAIM_MIX) + (ob / 255) * CLAIM_MIX;
  }
  const n = (hash01(worldX, worldY) * 2 - 1) * NOISE;
  out[at] = Math.min(1, Math.max(0, r * (1 + n)));
  out[at + 1] = Math.min(1, Math.max(0, g * (1 + n)));
  out[at + 2] = Math.min(1, Math.max(0, b * (1 + n)));
}

/** Sample positions along [a, b]: every `step` tiles, always ending on b. */
function samples(a: number, b: number, step: number): number[] {
  const out: number[] = [];
  for (let t = a; t < b; t += step) out.push(t);
  out.push(b);
  return out;
}


interface ChunkGeo {
  geometry: THREE.BufferGeometry;
  water: THREE.BufferGeometry | null;
  /** Local origin of the chunk in tiles (window-local). */
  loX: number;
  loZ: number;
}

/** Builds one chunk's terrain (and water rectangle) for window-local tile range [lo, lo+CHUNK) x [mo, mo+CHUNK). */
function buildChunk(views: KernelViews, ox: number, oy: number, lo: number, mo: number, step: number): ChunkGeo {
  const loX = Math.max(0, lo);
  const loZ = Math.max(0, mo);
  const hiX = Math.min(REGION_SIZE, lo + CHUNK);
  const hiZ = Math.min(REGION_SIZE, mo + CHUNK);

  // 1-tile grid of heights over the nominal chunk plus a one-tile border: grid (gx, gy) = tile (lo - 1 + gx, mo - 1 + gy).
  const H = new Float32Array(GRID * GRID);
  for (let gy = 0; gy < GRID; gy++) {
    for (let gx = 0; gx < GRID; gx++) H[gy * GRID + gx] = pointHeight(views, lo - 1 + gx, mo - 1 + gy);
  }

  const xs = samples(loX, hiX, step);
  const zs = samples(loZ, hiZ, step);
  const nx = xs.length;
  const nz = zs.length;
  const topCount = nx * nz;

  // Top surface.
  const pos: number[] = new Array(topCount * 3);
  const nrm: number[] = new Array(topCount * 3);
  const col: number[] = new Array(topCount * 3);
  const rgb = [0, 0, 0];
  for (let j = 0; j < nz; j++) {
    const m = zs[j];
    const gy = m - mo + 1;
    for (let i = 0; i < nx; i++) {
      const t = xs[i];
      const gx = t - lo + 1;
      const v = j * nx + i;
      const h = H[gy * GRID + gx];
      pos[v * 3] = (t - loX) * TILE_M;
      pos[v * 3 + 1] = h;
      pos[v * 3 + 2] = (m - loZ) * TILE_M;

      const dhdx = (H[gy * GRID + gx + 1] - H[gy * GRID + gx - 1]) / (2 * TILE_M);
      const dhdz = (H[(gy + 1) * GRID + gx] - H[(gy - 1) * GRID + gx]) / (2 * TILE_M);
      const len = Math.hypot(dhdx, 1, dhdz);
      nrm[v * 3] = -dhdx / len;
      nrm[v * 3 + 1] = 1 / len;
      nrm[v * 3 + 2] = -dhdz / len;

      tileColour(views, t, m, ox + t, oy + m, rgb, 0);
      col[v * 3] = rgb[0];
      col[v * 3 + 1] = rgb[1];
      col[v * 3 + 2] = rgb[2];
    }
  }

  const index: number[] = [];
  for (let j = 0; j < nz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      const b = a + 1;
      const c = a + nx;
      const d = c + 1;
      index.push(a, c, b, b, c, d);
    }
  }

  // Skirts: one downward strip per edge, wound so each faces outward.
  const edges: { tops: number[]; nX: number; nZ: number; flip: boolean }[] = [
    { tops: range(0, nx), nX: 0, nZ: -1, flip: false }, // north (z min)
    { tops: range(0, nx).map((i) => (nz - 1) * nx + i), nX: 0, nZ: 1, flip: true }, // south
    { tops: range(0, nz).map((j) => j * nx), nX: -1, nZ: 0, flip: true }, // west
    { tops: range(0, nz).map((j) => j * nx + nx - 1), nX: 1, nZ: 0, flip: false }, // east
  ];
  for (const e of edges) {
    const bottoms: number[] = [];
    for (const top of e.tops) {
      const v = pos.length / 3;
      pos.push(pos[top * 3], pos[top * 3 + 1] - SKIRT_M, pos[top * 3 + 2]);
      nrm.push(e.nX, 0, e.nZ);
      col.push(col[top * 3], col[top * 3 + 1], col[top * 3 + 2]);
      bottoms.push(v);
    }
    for (let k = 0; k < e.tops.length - 1; k++) {
      const p0 = e.tops[k];
      const p1 = e.tops[k + 1];
      const q0 = bottoms[k];
      const q1 = bottoms[k + 1];
      if (e.flip) index.push(p0, q0, p1, p1, q0, q1);
      else index.push(p0, p1, q0, p1, q1, q0);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geometry.setIndex(index);

  // Water: row runs of water tiles, each run at its own tile level (E5: one plane per chunk flooded low-lying land).
  const wp: number[] = [];
  const quad = (t0: number, t1: number, m: number, lvl: number): void => {
    const x0 = (t0 - loX) * TILE_M, x1 = (t1 - loX) * TILE_M, z0 = (m - loZ) * TILE_M, z1 = z0 + TILE_M, y = lvl + WATER_LIFT_M;
    wp.push(x0, y, z0, x0, y, z1, x1, y, z0, x1, y, z0, x0, y, z1, x1, y, z1);
  };
  for (let m = loZ; m < hiZ; m++) {
    let runStart = -1;
    let runLevel = 0;
    for (let t = loX; t <= hiX; t++) {
      const i = m * REGION_SIZE + t;
      const isW = t < hiX && views.tile[i] === WATER_RAW_TILE;
      const lvl = isW ? (views.elevation[i] / 255) * WORLD3D.elevationM : 0;
      if (runStart >= 0 && (!isW || lvl !== runLevel)) { quad(runStart, t, m, runLevel); runStart = -1; }
      if (isW && runStart < 0) { runStart = t; runLevel = lvl; }
    }
  }
  let water: THREE.BufferGeometry | null = null;
  if (wp.length > 0) {
    water = new THREE.BufferGeometry();
    water.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
    const up: number[] = [];
    for (let k = 0; k < wp.length; k += 3) up.push(0, 1, 0);
    water.setAttribute('normal', new THREE.Float32BufferAttribute(up, 3));
  }
  return { geometry, water, loX, loZ };
}

function range(a: number, b: number): number[] {
  const out: number[] = [];
  for (let i = a; i < b; i++) out.push(i);
  return out;
}

interface Entry {
  cw: number;
  cz: number;
  lod: number;
  mesh: THREE.Mesh;
  water: THREE.Mesh | null;
  builtAt: number;
}

export function createTerrain(scene: THREE.Scene): {
  update(center: Vec3, views: KernelViews, originX: number, originY: number): void;
  heightAt(x: number, z: number): number;
  dispose(): void;
} {
  const terrainMat = new THREE.MeshLambertMaterial({ vertexColors: true });
  const waterMat = flatLayer(
    new THREE.MeshLambertMaterial({ color: 0x2f6f9a, transparent: true, opacity: 0.78, depthWrite: false }),
    LAYER.area,
  );

  const entries = new Map<string, Entry>();
  let views0: KernelViews | null = null;
  let curOx = Number.NaN;
  let curOy = Number.NaN;
  let updates = 0;

  const keyOf = (cw: number, cz: number, lod: number) => `${cw},${cz},${lod}`;

  function removeEntry(key: string): void {
    const e = entries.get(key);
    if (!e) return;
    scene.remove(e.mesh);
    e.mesh.geometry.dispose();
    if (e.water) {
      scene.remove(e.water);
      e.water.geometry.dispose();
    }
    entries.delete(key);
  }

  function buildEntry(views: KernelViews, ox: number, oy: number, cw: number, cz: number, lod: number): void {
    // World chunk cw starts at world tile cw*CHUNK; the window origin shifts it to a local tile.
    const lo = cw * CHUNK - ox;
    const mo = cz * CHUNK - oy;
    const built = buildChunk(views, ox, oy, lo, mo, RING_STEP[lod]);
    const mesh = new THREE.Mesh(built.geometry, terrainMat);
    mesh.position.set(built.loX * TILE_M, 0, built.loZ * TILE_M);
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = true;
    scene.add(mesh);

    let water: THREE.Mesh | null = null;
    if (built.water) {
      water = new THREE.Mesh(built.water, waterMat);
      water.position.set(built.loX * TILE_M, 0, built.loZ * TILE_M);
      water.updateMatrix();
      water.matrixAutoUpdate = false;
      water.frustumCulled = true;
      scene.add(water);
    }

    const key = keyOf(cw, cz, lod);
    removeEntry(key);
    entries.set(key, { cw, cz, lod, mesh, water, builtAt: updates });
  }

  function disposeAll(): void {
    for (const key of [...entries.keys()]) removeEntry(key);
  }

  return {
    update(center, views, originX, originY) {
      updates++;
      if (originX !== curOx || originY !== curOy) {
        // Chunk geometry is in window-local tiles: a moved window means every chunk is rebuilt.
        disposeAll();
        curOx = originX;
        curOy = originY;
      }
      views0 = views;

      // Chunks in view: centre distance (metres) picks the ring. Only world chunks the window covers.
      const cwLo = Math.floor(originX / CHUNK);
      const cwHi = Math.floor((originX + REGION_SIZE - 1) / CHUNK);
      const czLo = Math.floor(originY / CHUNK);
      const czHi = Math.floor((originY + REGION_SIZE - 1) / CHUNK);
      const maxD = WORLD3D.viewM + CHUNK * TILE_M;
      const wanted = new Map<string, { cw: number; cz: number; lod: number; d: number }>();
      for (let cz = czLo; cz <= czHi; cz++) {
        for (let cw = cwLo; cw <= cwHi; cw++) {
          const cxM = (cw * CHUNK - originX + CHUNK / 2) * TILE_M;
          const czM = (cz * CHUNK - originY + CHUNK / 2) * TILE_M;
          const d = Math.hypot(cxM - center.x, czM - center.z);
          if (d > maxD) continue;
          const lod = d < RING_M[0] ? 0 : d < RING_M[1] ? 1 : 2;
          wanted.set(`${cw},${cz}`, { cw, cz, lod, d });
        }
      }

      // Drop chunks that left range.
      for (const e of [...entries.values()]) {
        if (!wanted.has(`${e.cw},${e.cz}`)) removeEntry(keyOf(e.cw, e.cz, e.lod));
      }

      // Build missing chunks, nearest first, within budget. A chunk whose LOD changed keeps its old mesh until
      // the new one is built (no hole in between); the old one is then removed.
      const todo = [...wanted.values()].sort((a, b) => a.d - b.d);
      let budget = BUILD_BUDGET;
      for (const w of todo) {
        if (entries.has(keyOf(w.cw, w.cz, w.lod))) continue;
        if (budget <= 0) break;
        buildEntry(views, originX, originY, w.cw, w.cz, w.lod);
        budget--;
        for (const other of [0, 1, 2]) {
          if (other !== w.lod) removeEntry(keyOf(w.cw, w.cz, other));
        }
      }

      // Spare budget: refresh one stale chunk (tile types change as the world burns and builds).
      if (budget > 0) {
        for (const e of entries.values()) {
          const w = wanted.get(`${e.cw},${e.cz}`);
          if (!w || w.lod !== e.lod || updates - e.builtAt < STALE_UPDATES) continue;
          buildEntry(views, originX, originY, e.cw, e.cz, e.lod);
          break;
        }
      }
    },

    heightAt(x, z) {
      const v = views0;
      if (!v) return 0;
      const tx = x / TILE_M;
      const tz = z / TILE_M;
      if (!(tx >= 0 && tz >= 0 && tx <= REGION_SIZE && tz <= REGION_SIZE)) return 0;
      const x0 = Math.floor(tx);
      const z0 = Math.floor(tz);
      const fx = tx - x0;
      const fz = tz - z0;
      const h00 = pointHeight(v, x0, z0);
      const h10 = pointHeight(v, x0 + 1, z0);
      const h01 = pointHeight(v, x0, z0 + 1);
      const h11 = pointHeight(v, x0 + 1, z0 + 1);
      const top = h00 + (h10 - h00) * fx;
      const bot = h01 + (h11 - h01) * fx;
      return top + (bot - top) * fz;
    },

    dispose() {
      disposeAll();
      terrainMat.dispose();
      waterMat.dispose();
      views0 = null;
    },
  };
}
