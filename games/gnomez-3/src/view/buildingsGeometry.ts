// Pure geometry helpers for buildings.ts: merged vertex-coloured geometry builder and plan -> rectangle runs.
import * as THREE from 'three';
import { Cell, type FloorPlan } from '../world/types';

export interface Box { minX: number; minY: number; minZ: number; maxX: number; maxY: number; maxZ: number }
export interface CellRect { x: number; y: number; w: number; h: number }

/** Disjoint rectangles (in cells) covering every cell of `kind`: row runs merged down while they line up. */
export function rectsOfKind(plan: FloorPlan, kind: number): CellRect[] {
  const W = plan.w * 4;
  const H = plan.h * 4;
  const out: CellRect[] = [];
  let active = new Map<string, CellRect>();
  for (let y = 0; y < H; y++) {
    const next = new Map<string, CellRect>();
    let x = 0;
    while (x < W) {
      if (plan.cells[y * W + x] !== kind) { x++; continue; }
      let e = x;
      while (e < W && plan.cells[y * W + e] === kind) e++;
      const key = `${x}:${e - x}`;
      const prev = active.get(key);
      if (prev) { prev.h++; next.set(key, prev); } else {
        const r = { x, y, w: e - x, h: 1 };
        out.push(r);
        next.set(key, r);
      }
      x = e;
    }
    active = next;
  }
  return out;
}

export class GeoBuilder {
  private pos: number[] = [];
  private nor: number[] = [];
  private col: number[] = [];
  private readonly c = new THREE.Color();

  get empty(): boolean { return this.pos.length === 0; }

  private push(p: number[], n: number[], color: number | THREE.Color): void {
    this.c.set(color as THREE.ColorRepresentation);
    for (let i = 0; i < p.length; i += 3) {
      this.pos.push(p[i], p[i + 1], p[i + 2]);
      this.nor.push(n[i], n[i + 1], n[i + 2]);
      this.col.push(this.c.r, this.c.g, this.c.b);
    }
  }

  /** Axis-aligned box with all six faces. */
  addBox(b: Box, color: number | THREE.Color): void {
    const { minX: x0, minY: y0, minZ: z0, maxX: x1, maxY: y1, maxZ: z1 } = b;
    const f = (a: number[], b2: number[], c2: number[], d: number[], n: number[]): void =>
      this.push([...a, ...b2, ...c2, ...a, ...c2, ...d], [...n, ...n, ...n, ...n, ...n, ...n], color);
    f([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0]);
    f([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
    f([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]);
    f([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
    f([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
    f([x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [0, 0, -1]);
  }

  /** One upward-facing quad at height y. */
  addQuadUp(x0: number, z0: number, x1: number, z1: number, y: number, color: number | THREE.Color): void {
    const n = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
    this.push([x0, y, z0, x0, y, z1, x1, y, z1, x0, y, z0, x1, y, z1, x1, y, z0], n, color);
  }

  /** Adds a geometry (already transformed to its final place); returns its bounding box. Disposes the input. */
  addGeo(geo: THREE.BufferGeometry, color: number | THREE.Color): Box {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const p = Array.from(g.getAttribute('position').array as ArrayLike<number>);
    const n = Array.from(g.getAttribute('normal').array as ArrayLike<number>);
    this.push(p, n, color);
    g.computeBoundingBox();
    const bb = g.boundingBox!;
    const box = { minX: bb.min.x, minY: bb.min.y, minZ: bb.min.z, maxX: bb.max.x, maxY: bb.max.y, maxZ: bb.max.z };
    if (g !== geo) g.dispose();
    geo.dispose();
    return box;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingSphere();
    return g;
  }
}

export const WALL_H = 3;

/** Top of a lot's floor slab (scene metres): the highest ground under the lot (3x3 samples) plus 5 cm. Furniture stands on it. */
export function slabTop(lot: { x: number; y: number; w: number; h: number }, heightAt: (x: number, z: number) => number): number {
  const ox = lot.x * 2;
  const oz = lot.y * 2;
  let hi = -Infinity;
  for (let i = 0; i <= 2; i++) for (let j = 0; j <= 2; j++) hi = Math.max(hi, heightAt(ox + (lot.w * 2 * i) / 2, oz + (lot.h * 2 * j) / 2));
  return hi + 0.05;
}
export const CELL_M = 0.5;
export { Cell };
