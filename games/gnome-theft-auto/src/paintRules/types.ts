// R2-FX01: the contract every JS paint rule follows. A rule runs once, after the kernel's raw grid (rules 1-4 in
// terrainPaint.ts) and the rock rule, and before the border feather. It may repaint `base` cells and lay an overlay:
// a second paint kind blended over the base by a 0..255 weight (the ground shader mixes it in softly; the driving
// surface and the minimap take the overlay where its weight is at least OVERLAY_SOLID).
//
// The kernel never sees these rules (the parity test compares the raw grid), so no Wasm rebuild is needed for them.
//
// Pure: no three.js, no DOM.
import { TERRAIN, WORLD_HALF } from '../config';
import { PAINT_KINDS, type PaintKind } from '../landforms';
import { GRID_N } from '../terrain/terrain';

/**
 * The ground shader's soft blend (textures.ts groundBlendMaterial reads these; paint rules may use the scales to
 * match their own noise to it). Distances in metres.
 *  - warp / warpScale: the paint grid is looked up at a position pushed about by smooth noise of this amplitude
 *    (peak to peak) and feature size, so a border wanders instead of following the 2 m cells.
 *  - fineWarp / fineScale: a second, smaller wobble on top.
 *  - jitter / detailScale: per-kind noise added to the blend weights, so where kinds meet they interleave in
 *    small clumps rather than a smooth gradient.
 *  - sharp: how wide the interleaving band is in weight (smaller = crisper clumps).
 *  - overlayGrain: noise added to an overlay's weight (frost, thin snow) at the detail scale.
 */
export const GROUND_BLEND = {
  warp: 3.2, warpScale: 7, fineWarp: 1.1, fineScale: 1.9, jitter: 0.45, detailScale: 1.3, sharp: 0.28, overlayGrain: 0.55,
} as const;

/** Overlay weight (0..255) at or above which the overlay is the cell's discrete paint (driving surface, minimap). */
export const OVERLAY_SOLID = 128;

/** The paint grids a rule works on. All are (GRID_N - 1)^2, row j (z) by column i (x), index j * C + i. */
export interface PaintGrids {
  /** Cells per side (GRID_N - 1). */
  C: number;
  /** Base paint: 0 = unpainted (the region's own ground), else PAINT_KINDS index + 1. Writable. */
  base: Uint8Array;
  /** Overlay paint (same coding, 0 = none). Writable. */
  overlay: Uint8Array;
  /** Overlay weight 0..255 (0 = none). Writable. */
  weight: Uint8Array;
  /** 1 on trail cells (rule 1). Rules leave trail cells alone. Read only. */
  trail: Uint8Array;
  /** The raw grid from the kernel (rules 1-4, before the rock rule). Read only. */
  raw: Uint8Array;
  /** The height grid, GRID_N^2 (vertex heights; index j * GRID_N + i). Read only. */
  heights: Float32Array;
}

export type PaintRule = (grids: PaintGrids) => void;

/** Paint code of a kind (PAINT_KINDS index + 1). */
export function paintCode(kind: PaintKind): number {
  return PAINT_KINDS.indexOf(kind) + 1;
}

/** World x (or z) of the centre of cell column i (or row j). */
export function cellCentre(i: number): number {
  return -WORLD_HALF + (i + 0.5) * TERRAIN.step;
}

/** Visit every cell whose centre lies in the world box (clamped to the grid): fn(i, j, idx, x, z). */
export function forCellsIn(
  box: { minX: number; maxX: number; minZ: number; maxZ: number },
  fn: (i: number, j: number, idx: number, x: number, z: number) => void,
): void {
  const C = GRID_N - 1, S = TERRAIN.step, H = WORLD_HALF;
  const i0 = Math.max(0, Math.ceil((box.minX + H) / S - 0.5)), i1 = Math.min(C - 1, Math.floor((box.maxX + H) / S - 0.5));
  const j0 = Math.max(0, Math.ceil((box.minZ + H) / S - 0.5)), j1 = Math.min(C - 1, Math.floor((box.maxZ + H) / S - 0.5));
  for (let j = j0; j <= j1; j++) {
    const z = -H + (j + 0.5) * S;
    for (let i = i0; i <= i1; i++) fn(i, j, j * C + i, -H + (i + 0.5) * S, z);
  }
}

/** Slope (rise over run) of cell (i, j) from the height grid. */
export function cellSlope(heights: Float32Array, i: number, j: number): number {
  const N = GRID_N, S = TERRAIN.step;
  const h00 = heights[j * N + i], h10 = heights[j * N + i + 1], h01 = heights[(j + 1) * N + i], h11 = heights[(j + 1) * N + i + 1];
  return Math.hypot((h10 - h00 + h11 - h01) / (2 * S), (h01 - h00 + h11 - h10) / (2 * S));
}

/** Mean height of cell (i, j). */
export function cellHeight(heights: Float32Array, i: number, j: number): number {
  const N = GRID_N;
  return (heights[j * N + i] + heights[j * N + i + 1] + heights[(j + 1) * N + i] + heights[(j + 1) * N + i + 1]) / 4;
}

/** Lay `kind` over cell idx at weight w (0..1); keeps the larger weight if the cell already has that overlay. */
export function setOverlay(grids: PaintGrids, idx: number, kind: PaintKind, w: number): void {
  const v = Math.max(0, Math.min(255, Math.round(w * 255)));
  const code = paintCode(kind);
  if (grids.overlay[idx] === code) { if (v > grids.weight[idx]) grids.weight[idx] = v; return; }
  grids.overlay[idx] = v > 0 ? code : 0;
  grids.weight[idx] = v;
}
