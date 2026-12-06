// The big map's 3D-building view (L26 bonus): off by default. When on, each building box is drawn as an oblique extrusion
// over the flat map: the roof is the footprint moved up-left by its height, with darker side faces. Pure maths; hud.ts
// paints it. Kept per browser; changing it fires `gta:map-buildings`.
import type { Box } from '../types';
import { districtAt, type DistrictId } from '../worldBuild/districts';
import { registerOption } from '../engine/optionsRegistry';

const KEY = 'gta.mapBuildings';
export type MapBuildings = 'flat' | 'raised';

function readStored(): MapBuildings {
  try {
    return localStorage.getItem(KEY) === 'raised' ? 'raised' : 'flat';
  } catch {
    return 'flat';
  }
}

let mode: MapBuildings = readStored();

export function getMapBuildings(): MapBuildings {
  return mode;
}

export function setMapBuildings(m: MapBuildings): void {
  mode = m;
  try {
    localStorage.setItem(KEY, m);
  } catch {
    /* per-session only */
  }
  window.dispatchEvent(new Event('gta:map-buildings'));
}

/** Screen px the roof is lifted per metre of height (at zoom 1), capped so a tower never smears across the map. */
export const RAISE_PX_PER_M = 0.5;
export const RAISE_MAX_PX = 40;
/** Only boxes this tall draw as buildings (the flat map's own cut). */
export const MIN_BUILDING_H = 2;

export interface Extrusion { box: Box; h: number }

/** The boxes to raise: buildings (tall enough), optionally only those whose centre is in `district`, back to front (smallest z, the top of the picture, first). */
export function extrudeBuildings(boxes: readonly Box[], district?: DistrictId): Extrusion[] {
  const out: Extrusion[] = [];
  for (const box of boxes) {
    if (box.h < MIN_BUILDING_H || box.shape === 'round') continue;
    if (district && districtAt((box.minX + box.maxX) / 2, (box.minZ + box.maxZ) / 2) !== district) continue;
    out.push({ box, h: box.h });
  }
  out.sort((a, b) => a.box.maxZ - b.box.maxZ);
  return out;
}

/** The roof's lift in screen px for a building of height h; `zoomRatio` is the zoom over the fitted view. */
export function raisePx(h: number, zoomRatio = 1): number {
  return Math.min(RAISE_MAX_PX, h * RAISE_PX_PER_M * Math.max(1, zoomRatio));
}

export interface Face { pts: [number, number][]; shade: 'roof' | 'light' | 'dark' }

/**
 * The faces of one extruded box in screen px, back to front: the south side (toward the viewer, larger z), the right-hand side and the roof, offset up-left by `lift`. `sx`/`sy` map world to screen.
 */
export function extrusionFaces(box: Box, sx: (x: number) => number, sy: (z: number) => number, lift: number): Face[] {
  // Mirrored: larger x is further left on screen.
  const l = sx(box.maxX), r = sx(box.minX), t = sy(box.minZ), b = sy(box.maxZ);
  const o = lift * 0.7; // up-left offset, x part
  return [
    { pts: [[l, b], [r, b], [r - o, b - lift], [l - o, b - lift]], shade: 'dark' },
    { pts: [[r, t], [r, b], [r - o, b - lift], [r - o, t - lift]], shade: 'light' },
    { pts: [[l - o, t - lift], [r - o, t - lift], [r - o, b - lift], [l - o, b - lift]], shade: 'roof' },
  ];
}

/** Raised only draws once the map is zoomed in this far past the fitted view (a whole-world pass of every box is too dear on a phone). */
export const RAISE_MIN_ZOOM = 1.5;

registerOption({
  section: 'map', id: 'map-buildings', label: 'Map buildings', kind: 'cycle', order: 30, watch: 'gta:map-buildings',
  values: [{ id: 'flat', label: 'Flat' }, { id: 'raised', label: 'Raised' }],
  desc: 'Raised draws the buildings in 3D on the big map once you zoom in. Costs a little more on phones.',
  get: getMapBuildings, set: (id) => setMapBuildings(id === 'raised' ? 'raised' : 'flat'),
});
