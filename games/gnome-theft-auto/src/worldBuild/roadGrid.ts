// Road grid: the city's roads, sidewalks and centre lines, the road graph, and the geometry helpers the block and lamp
// builders share. Moved verbatim from world.ts (epic 6).
import * as THREE from 'three';
import { LAYER } from '@lawn/depth';
import { CITY_HALF, COLORS, HIGHWAYS, ROAD_LINES, ROAD_WIDTH, SIDEWALK_WIDTH, WORLD_HALF } from '../config';
import { addGroundToGeometry, drapedRibbon } from '../terrain/terrainMesh';
import { ROUNDABOUT_PREFIX, applyRoundabouts } from '../traffic/roundabouts';
import type { RoadNode } from '../types';
import { type Axis, bar, merged, strip } from './geometry';

export const H = WORLD_HALF;
export const HALF_ROAD = ROAD_WIDTH / 2;
/** Centre of a sidewalk strip, from the road centre line. */
export const SIDE_OFF = HALF_ROAD + SIDEWALK_WIDTH / 2;
export const BLOCK_INSET = HALF_ROAD + SIDEWALK_WIDTH + 1.5;
/** Parked mowers sit this far from the road centre line (kerb side). */
export const KERB = HALF_ROAD - 1.2;
export const GAP = 0.5;
/** Blocks run between the city edge and the grid roads (the outermost ones end at the city edge). */
export const EDGES: number[] = [-CITY_HALF, ...ROAD_LINES, CITY_HALF];
/** Every grid road runs the whole city. */
export const CITY_SEG: Seg = [-CITY_HALF, CITY_HALF];
/** A block centre that gets the park (its centre is (-30, 30): the block between x -60..0 and z 0..60). */
export const PARK_CENTRE = { x: -30, z: 30 };
/** Highway proximity margin for boxes: half a road plus a little gap. */
export const HW_MARGIN = HALF_ROAD + 1.5;

export type Seg = [number, number];
export interface Rect { minX: number; maxX: number; minZ: number; maxZ: number }

export const overlap = (a: Rect, b: Rect, gap = 0): boolean =>
  a.minX < b.maxX + gap && a.maxX > b.minX - gap && a.minZ < b.maxZ + gap && a.maxZ > b.minZ - gap;
export const inSegs = (t: number, segs: Seg[]): boolean => segs.some(([a, b]) => t >= a && t <= b);

/** Cut `cuts` out of `segs`. */
export function subtract(segs: Seg[], cuts: Seg[]): Seg[] {
  let out = segs;
  for (const [c0, c1] of cuts) {
    const next: Seg[] = [];
    for (const [a, b] of out) {
      if (c1 <= a || c0 >= b) { next.push([a, b]); continue; }
      if (c0 > a) next.push([a, c0]);
      if (c1 < b) next.push([c1, b]);
    }
    out = next;
  }
  return out;
}

/** The body of every crossing road, along a road's own direction (sidewalks and centre lines stop there). */
export const crossCuts = (): Seg[] => ROAD_LINES.map((w): Seg => [w - HALF_ROAD, w + HALF_ROAD]);

/**
 * True when the stretch of road `axis`/`v` around `mid` (a segment between two crossings) is a park promenade: the
 * streets joining Founders' Green's three blocks, x = -60 for z 0..60 and z = 60 for x -60..0.
 */
export function isPromenade(axis: Axis, v: number, mid: number): boolean {
  return (axis === 'vert' && v === -60 && mid > 0 && mid < 60) || (axis === 'horz' && v === 60 && mid > -60 && mid < 0);
}

/** Points sampled every half unit along every highway leg: a cheap way to ask "is this near a highway?". */
export const highwaySamples: [number, number][] = (() => {
  const out: [number, number][] = [];
  for (const hw of HIGHWAYS) {
    for (let k = 0; k + 1 < hw.points.length; k++) {
      const [ax, az] = hw.points[k];
      const [bx, bz] = hw.points[k + 1];
      const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5));
      for (let s = 0; s <= steps; s++) out.push([ax + ((bx - ax) * s) / steps, az + ((bz - az) * s) / steps]);
    }
  }
  return out;
})();

/** The highway samples filed by 16 m cell, so nearHighway checks only the cells a rectangle touches. */
export const HW_CELL = 16;
export const highwayCells: Map<string, [number, number][]> = (() => {
  const m = new Map<string, [number, number][]>();
  for (const p of highwaySamples) {
    const k = `${Math.floor(p[0] / HW_CELL)},${Math.floor(p[1] / HW_CELL)}`;
    const list = m.get(k);
    if (list) list.push(p); else m.set(k, [p]);
  }
  return m;
})();

/** True when a rectangle (grown by margin) comes within reach of a highway's centre line. */
export function nearHighway(r: Rect, margin: number): boolean {
  const x0 = r.minX - margin, x1 = r.maxX + margin, z0 = r.minZ - margin, z1 = r.maxZ + margin;
  for (let cx = Math.floor(x0 / HW_CELL); cx <= Math.floor(x1 / HW_CELL); cx++) {
    for (let cz = Math.floor(z0 / HW_CELL); cz <= Math.floor(z1 / HW_CELL); cz++) {
      for (const [x, z] of highwayCells.get(`${cx},${cz}`) ?? []) {
        if (x > x0 && x < x1 && z > z0 && z < z1) return true;
      }
    }
  }
  return false;
}

/** The road surfaces: grid roads and highways (merged per colour). `terrain` = hills: highways are draped ribbons. */
export function buildRoadSurfaces(scene: THREE.Scene, terrain: boolean): void {
  // ---- Roads: city grid, highways (merged per colour) -------------------------------------------------------------
  const roadGeos: THREE.BufferGeometry[] = [];
  const sidewalkGeos: THREE.BufferGeometry[] = [];
  const lineGeos: THREE.BufferGeometry[] = [];
  /** The park promenade (L92): road surface and sidewalks of the park streets, light paving (still roads to drive on). */
  const promenadeGeos: THREE.BufferGeometry[] = [];
  for (const axis of ['vert', 'horz'] as Axis[]) {
    for (const v of ROAD_LINES) {
      const clear = subtract([CITY_SEG], crossCuts());
      strip(roadGeos, axis, v, 0, ROAD_WIDTH, -CITY_HALF, CITY_HALF, 0.02);
      // The promenade paves the road surface once; its sidewalks stay ordinary sidewalks (no coplanar overlap at the
      // corners where it meets the crossing sidewalks).
      for (const [a, b] of clear) if (isPromenade(axis, v, (a + b) / 2)) strip(promenadeGeos, axis, v, 0, ROAD_WIDTH, a, b, 0.025);
      for (const side of [-1, 1]) {
        for (const [a, b] of clear) strip(sidewalkGeos, axis, v, side * SIDE_OFF, SIDEWALK_WIDTH, a, b, 0.03);
      }
      for (const [a, b] of clear) {
        if (isPromenade(axis, v, (a + b) / 2)) continue;
        for (let t = a; t + 3 <= b; t += 6) strip(lineGeos, axis, v, 0, 0.25, t, t + 3, 0.04);
      }
    }
  }
  for (const hw of HIGHWAYS) {
    if (terrain) {
      // Hills: one ribbon draped on the ground per highway (mitred joins instead of round caps), dashes lifted onto it.
      roadGeos.push(drapedRibbon(hw.points, hw.width, 0.02));
      // A roundabout ring gets a round dashed line of its own (roundaboutIslands.ts), not dashes along its chords.
      for (let k = 0; !hw.id.startsWith(ROUNDABOUT_PREFIX) && k + 1 < hw.points.length; k++) {
        const [ax, az] = hw.points[k];
        const [bx, bz] = hw.points[k + 1];
        const len = Math.hypot(bx - ax, bz - az);
        const ux = (bx - ax) / len, uz = (bz - az) / len;
        const dashes: THREE.BufferGeometry[] = [];
        for (let t = 0; t + 3 <= len; t += 6) {
          bar(dashes, ax + ux * t, az + uz * t, ax + ux * (t + 3), az + uz * (t + 3), 0.25, 0.04);
        }
        for (const d of dashes) lineGeos.push(addGroundToGeometry(d));
      }
      continue;
    }
    for (const [x, z] of hw.points) {
      // Round cap at every vertex so the corners look joined.
      roadGeos.push(new THREE.CircleGeometry(hw.width / 2, 16).rotateX(-Math.PI / 2).translate(x, 0.02, z));
    }
    for (let k = 0; k + 1 < hw.points.length; k++) {
      const [ax, az] = hw.points[k];
      const [bx, bz] = hw.points[k + 1];
      bar(roadGeos, ax, az, bx, bz, hw.width, 0.02);
      if (hw.id.startsWith(ROUNDABOUT_PREFIX)) continue;
      const len = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / len, uz = (bz - az) / len;
      for (let t = 0; t + 3 <= len; t += 6) {
        bar(lineGeos, ax + ux * t, az + uz * t, ax + ux * (t + 3), az + uz * (t + 3), 0.25, 0.04);
      }
    }
  }
  for (const mesh of [
    merged(roadGeos, COLORS.road, LAYER.road, 'asphalt'),
    merged(sidewalkGeos, COLORS.sidewalk, LAYER.edge, 'pavement'),
    merged(lineGeos, COLORS.roadLine, LAYER.marking),
    merged(promenadeGeos, 0xdcd3bd, LAYER.edge),
  ]) {
    if (mesh) scene.add(mesh);
  }
}

/** The road graph: grid crossings, highway nodes, then the roundabout ring. */
export function buildRoadGraph(): RoadNode[] {
  // ---- Road graph ---------------------------------------------------------------------------------------------------
  const nodes: RoadNode[] = [];
  const nodeAt = new Map<string, number>();
  const keyOf = (x: number, z: number): string => `${Math.round(x * 100)},${Math.round(z * 100)}`;
  const nodeId = (x: number, z: number): number => {
    const k = keyOf(x, z);
    let id = nodeAt.get(k);
    if (id === undefined) {
      id = nodes.length;
      nodeAt.set(k, id);
      nodes.push({ id, x, z, links: [] });
    }
    return id;
  };
  const link = (a: number, b: number): void => {
    if (a === b) return;
    if (!nodes[a].links.includes(b)) nodes[a].links.push(b);
    if (!nodes[b].links.includes(a)) nodes[b].links.push(a);
  };
  // The 49 grid crossings, linked to their grid neighbours.
  ROAD_LINES.forEach((x, i) => {
    ROAD_LINES.forEach((z, j) => {
      const id = nodeId(x, z);
      if (i > 0) link(id, nodeId(ROAD_LINES[i - 1], z));
      if (j > 0) link(id, nodeId(x, ROAD_LINES[j - 1]));
    });
  });
  // Highways: a node at every vertex, and extra nodes so no leg is longer than 40 units.
  for (const hw of HIGHWAYS) {
    let prev = nodeId(hw.points[0][0], hw.points[0][1]);
    for (let k = 0; k + 1 < hw.points.length; k++) {
      const [ax, az] = hw.points[k];
      const [bx, bz] = hw.points[k + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 40));
      for (let s = 1; s <= n; s++) {
        const id = s === n ? nodeId(bx, bz) : nodeId(ax + ((bx - ax) * s) / n, az + ((bz - az) * s) / n);
        link(prev, id);
        prev = id;
      }
    }
  }

  // Roundabouts (roundabouts.ts): ring nodes marked, ring links one-way.
  applyRoundabouts(nodes);
  return nodes;
}
