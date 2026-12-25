// Gnome Theft Auto HUD map layers: hillshade, painted ground and the wobbly region borders. Moved verbatim from hud.ts.
import { TERRAIN, WORLD_HALF } from '../config';
import { REGIONS, regionAt } from '../worldBuild/levels';
import { GRID_N, normalAt } from '../terrain/terrain';
import { paintGridBytes } from '../terrain/terrainPaint';
import { groundMapColour } from '../map/palette';
import { GROUND_KIND } from '../terrain/terrainMesh';
import { PAINT_KINDS, type PaintKind } from '../landforms';
import { clamp01 } from './hudText';

/** Hillshade sample spacing, world units. */
const SHADE_CELL = 4;

/**
 * Shade the terrain on the map canvas `g` (W x W pixels, mirrored like buildBackground). Light comes from the north-west
 * and above. Darker than flat ground is black, lighter is white; level ground stays fully transparent.
 */
let shadeCache: { half: number; img: HTMLCanvasElement } | null = null;
function hillshadeImage(H: number, W: number): HTMLCanvasElement | null {
  if (shadeCache && shadeCache.half === H) return shadeCache.img;
  const n = Math.ceil(W / SHADE_CELL);
  const off = document.createElement('canvas');
  off.width = n;
  off.height = n;
  const og = off.getContext('2d');
  if (!og) return null;
  const img = og.createImageData(n, n);
  const d = img.data;
  const len = Math.hypot(-0.5, 0.75, -0.5);
  const Lx = -0.5 / len;
  const Ly = 0.75 / len;
  const Lz = -0.5 / len;
  const shade0 = Ly; // flat ground: normal (0, 1, 0)
  const nrm = { x: 0, y: 1, z: 0 };
  for (let py = 0; py < n; py++) {
    for (let px = 0; px < n; px++) {
      const x = H - (px + 0.5) * SHADE_CELL;
      const z = H - (py + 0.5) * SHADE_CELL;
      normalAt(x, z, nrm);
      const shade = nrm.x * Lx + nrm.y * Ly + nrm.z * Lz;
      const i = (py * n + px) * 4;
      if (shade < shade0) {
        d[i] = 0;
        d[i + 1] = 0;
        d[i + 2] = 0;
        d[i + 3] = clamp01((shade0 - shade) * 1.6) * 0.45 * 255;
      } else {
        d[i] = 255;
        d[i + 1] = 255;
        d[i + 2] = 255;
        d[i + 3] = clamp01((shade - shade0) * 1.2) * 0.3 * 255;
      }
    }
  }
  og.putImageData(img, 0, 0);
  shadeCache = { half: H, img: off };
  return off;
}

/** The part of the hillshade inside the mirrored world rectangle `r` (world units), drawn in the current world-unit transform. */
export function drawHillshade(g: CanvasRenderingContext2D, H: number, W: number, r: MapRect): void {
  const img = hillshadeImage(H, W);
  if (!img) return;
  const per = img.width / W; // picture px per world unit
  const x0 = Math.max(0, Math.floor(r.u0 * per));
  const y0 = Math.max(0, Math.floor(r.v0 * per));
  const x1 = Math.min(img.width, Math.ceil(r.u1 * per));
  const y1 = Math.min(img.height, Math.ceil(r.v1 * per));
  if (x1 <= x0 || y1 <= y0) return;
  g.imageSmoothingEnabled = true;
  g.drawImage(img, x0, y0, x1 - x0, y1 - y0, x0 / per, y0 / per, (x1 - x0) / per, (y1 - y0) / per);
}

/** Map colour per painted ground kind. Thin kinds (trail dirt, shingle, bank mud) are left out: at a map cell they are noise. */
const PAINT_MAP: Partial<Record<PaintKind, number>> = {
  snow: groundMapColour('snow'), ice: groundMapColour('ice'), sand: groundMapColour('sand'), rock: groundMapColour('rock'),
  grass: groundMapColour('grass'), meadow: groundMapColour('meadow'), forest: groundMapColour('forest'),
  moss: groundMapColour('moss'), farm: groundMapColour('farm'),
};
/** Painted-ground picture cell, world units (a multiple of TERRAIN.step). */
export const PAINT_CELL = 8;

/**
 * The painted ground as a picture (mirrored like buildBackground, transparent where unpainted or where the paint matches
 * the region's own ground), or null on flat terrain. Built once per world size: one paint-grid sample per PAINT_CELL.
 */
let paintedCache: { half: number; img: HTMLCanvasElement | null } | null = null;
export function paintedGroundImage(H: number): HTMLCanvasElement | null {
  if (paintedCache && paintedCache.half === H) return paintedCache.img;
  paintedCache = { half: H, img: null };
  const bytes = paintGridBytes();
  if (!bytes || typeof document === 'undefined') return null;
  const C = GRID_N - 1;
  const n = Math.ceil((2 * H) / PAINT_CELL);
  const off = document.createElement('canvas');
  off.width = n;
  off.height = n;
  const og = off.getContext('2d');
  if (!og) return null;
  const img = og.createImageData(n, n);
  const d = img.data;
  let any = false;
  for (let pv = 0; pv < n; pv++) {
    const z = H - (pv + 0.5) * PAINT_CELL;
    const j = Math.floor((z + WORLD_HALF) / TERRAIN.step);
    if (j < 0 || j >= C) continue;
    for (let pu = 0; pu < n; pu++) {
      const x = H - (pu + 0.5) * PAINT_CELL;
      const i = Math.floor((x + WORLD_HALF) / TERRAIN.step);
      if (i < 0 || i >= C) continue;
      const v = bytes[j * C + i];
      if (v === 0) continue;
      const kind = PAINT_KINDS[v - 1];
      const color = PAINT_MAP[kind];
      if (color === undefined) continue;
      if (GROUND_KIND[REGIONS[regionAt(x, z)].data.region] === kind) continue;
      const o = (pv * n + pu) * 4;
      d[o] = (color >> 16) & 255;
      d[o + 1] = (color >> 8) & 255;
      d[o + 2] = color & 255;
      d[o + 3] = 255;
      any = true;
    }
  }
  if (!any) return null;
  // Despeckle (G9 N1): a lone painted cell (fewer than 3 of its 8 neighbours the same colour) is noise at map scale.
  const keep = new Uint8Array(n * n);
  for (let pv = 0; pv < n; pv++) {
    for (let pu = 0; pu < n; pu++) {
      const o = (pv * n + pu) * 4;
      if (d[o + 3] === 0) continue;
      let same = 0;
      for (let dv = -1; dv <= 1; dv++) {
        for (let du = -1; du <= 1; du++) {
          if ((du === 0 && dv === 0) || pu + du < 0 || pu + du >= n || pv + dv < 0 || pv + dv >= n) continue;
          const q = ((pv + dv) * n + pu + du) * 4;
          if (d[q + 3] !== 0 && d[q] === d[o] && d[q + 1] === d[o + 1] && d[q + 2] === d[o + 2]) same++;
        }
      }
      if (same >= 3) keep[pv * n + pu] = 1;
    }
  }
  for (let p = 0; p < n * n; p++) if (!keep[p]) d[p * 4 + 3] = 0;
  og.putImageData(img, 0, 0);
  paintedCache.img = off;
  return off;
}

/** Region edges on the big map wander this far (world units) either way, in steps of WOBBLE_STEP, feathered over REGION_FEATHER. */
const WOBBLE_AMP = 26;
const WOBBLE_STEP = 22;
export const REGION_FEATHER = 18;
const wobbleCache = new Map<readonly (readonly [number, number])[], [number, number][]>();

/**
 * A region border with its straight edges turned into a wandering hand-drawn line (G9 N1). The offset is a smooth
 * function of the world point, not of the edge direction, so two regions sharing an edge get the same line and leave no
 * gap. Points near the world's rim stay put. Cached per border.
 */
export function wobblyBorder(border: readonly (readonly [number, number])[], half: number): [number, number][] {
  const hit = wobbleCache.get(border);
  if (hit) return hit;
  const off = (x: number, z: number): [number, number] => {
    const rim = Math.min(1, Math.max(0, (half - Math.max(Math.abs(x), Math.abs(z))) / 60));
    const a = WOBBLE_AMP * rim;
    return [
      a * (0.6 * Math.sin(x * 0.011 + z * 0.006 + 0.4) + 0.4 * Math.sin(x * 0.027 - z * 0.019 + 2.1)),
      a * (0.6 * Math.sin(z * 0.012 - x * 0.005 + 1.3) + 0.4 * Math.sin(z * 0.029 + x * 0.017 + 4.2)),
    ];
  };
  const out: [number, number][] = [];
  for (let i = 0; i < border.length; i++) {
    const [ax, az] = border[i];
    const [bx, bz] = border[(i + 1) % border.length];
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / WOBBLE_STEP));
    for (let k = 0; k < n; k++) {
      const x = ax + ((bx - ax) * k) / n;
      const z = az + ((bz - az) * k) / n;
      const [dx, dz] = off(x, z);
      out.push([x + dx, z + dz]);
    }
  }
  wobbleCache.set(border, out);
  return out;
}

/** A rectangle in the picture's own (mirrored) world units: u = H - x across, v = H - z down. */
export interface MapRect { u0: number; v0: number; u1: number; v1: number }
