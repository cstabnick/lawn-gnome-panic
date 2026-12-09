// Pure geometry helpers for buildings.ts: merged vertex-coloured geometry builder and plan -> rectangle runs.
import * as THREE from 'three';
import { Cell, type FloorPlan } from '../world/types';
import type { RoofKind } from '../world/archetypes';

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

  /**
   * One planar polygon (any simple convex ring, fan-triangulated) with a flat normal `n`. The winding is flipped
   * when needed so the front face points along `n`.
   */
  addPoly(verts: readonly V3[], n: V3, color: number | THREE.Color): void {
    const nr = newell(verts);
    const v = nr[0] * n[0] + nr[1] * n[1] + nr[2] * n[2] < 0 ? [...verts].reverse() : verts;
    const p: number[] = [];
    const nn: number[] = [];
    for (let i = 1; i + 1 < v.length; i++) {
      for (const q of [v[0], v[i], v[i + 1]]) {
        p.push(q[0], q[1], q[2]);
        nn.push(n[0], n[1], n[2]);
      }
    }
    if (p.length) this.push(p, nn, color);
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

export type V3 = [number, number, number];
/** Horizontal footprint of a roof or a body, metres. */
export interface Span { x0: number; x1: number; z0: number; z1: number }

/** Newell normal of a polygon (not normalised; its length is twice the area). */
export function newell(v: readonly V3[]): V3 {
  let nx = 0;
  let ny = 0;
  let nz = 0;
  for (let i = 0; i < v.length; i++) {
    const a = v[i];
    const b = v[(i + 1) % v.length];
    nx += (a[1] - b[1]) * (a[2] + b[2]);
    ny += (a[2] - b[2]) * (a[0] + b[0]);
    nz += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return [nx, ny, nz];
}

/** Convex solid from its faces (vertex rings); every face is oriented outward from the solid's centre. */
export function addSolid(g: GeoBuilder, faces: readonly (readonly V3[])[], color: number | THREE.Color): void {
  let cx = 0;
  let cy = 0;
  let cz = 0;
  let k = 0;
  for (const f of faces) for (const v of f) { cx += v[0]; cy += v[1]; cz += v[2]; k++; }
  if (!k) return;
  cx /= k; cy /= k; cz /= k;
  for (const f of faces) {
    const n = newell(f);
    const len = Math.hypot(n[0], n[1], n[2]);
    if (len < 1e-12) continue;
    let fx = 0;
    let fy = 0;
    let fz = 0;
    for (const v of f) { fx += v[0]; fy += v[1]; fz += v[2]; }
    fx /= f.length; fy /= f.length; fz /= f.length;
    const s = (fx - cx) * n[0] + (fy - cy) * n[1] + (fz - cz) * n[2] < 0 ? -1 : 1;
    g.addPoly(f, [(s * n[0]) / len, (s * n[1]) / len, (s * n[2]) / len], color);
  }
}

/** Sweeps a 2D profile (u, v) from t = lo to t = hi; `map` turns (u, v, t) into a point. Returns the faces (two caps and the sides). */
export function extrude(profile: readonly (readonly [number, number])[], lo: number, hi: number,
  map: (u: number, v: number, t: number) => V3): V3[][] {
  const a = profile.map(([u, v]) => map(u, v, lo));
  const b = profile.map(([u, v]) => map(u, v, hi));
  const faces: V3[][] = [a, [...b].reverse()];
  for (let i = 0; i < profile.length; i++) {
    const j = (i + 1) % profile.length;
    faces.push([a[i], a[j], b[j], b[i]]);
  }
  return faces;
}

/** True when the long side of a footprint runs along x (the roof ridge then runs along x). */
export function ridgeAlongX(b: Span): boolean {
  return b.x1 - b.x0 >= b.z1 - b.z0;
}

/** Height of a roof above its base (metres) for a kind. */
export function roofRise(kind: RoofKind, b: Span): number {
  const s = Math.min(b.x1 - b.x0, b.z1 - b.z0);
  if (kind === 'gable') return Math.min(0.35 * s, 4);
  if (kind === 'hip') return Math.min(0.3 * s, 3.5);
  if (kind === 'shed') return 0.25 * s;
  if (kind === 'flat') return 0.3;
  return 0;
}

/** Along/across frame of a footprint: `along` is its long axis, `P` maps (along, across, y) to a world point. */
export function spanFrame(b: Span): { ax: boolean; a0: number; a1: number; c0: number; c1: number; mid: number; P: (a: number, c: number, y: number) => V3 } {
  const ax = ridgeAlongX(b);
  const a0 = ax ? b.x0 : b.z0;
  const a1 = ax ? b.x1 : b.z1;
  const c0 = ax ? b.z0 : b.x0;
  const c1 = ax ? b.z1 : b.x1;
  const P = (a: number, c: number, y: number): V3 => (ax ? [a, y, c] : [c, y, a]);
  return { ax, a0, a1, c0, c1, mid: (c0 + c1) / 2, P };
}

/** Axis-aligned box covering an along/across range of a footprint frame. */
export function alongBox(b: Span, a0: number, a1: number, c0: number, c1: number, y0: number, y1: number): Box {
  const f = spanFrame(b);
  const pts = [f.P(a0, c0, 0), f.P(a1, c0, 0), f.P(a0, c1, 0), f.P(a1, c1, 0)];
  let minX = Infinity; let maxX = -Infinity; let minZ = Infinity; let maxZ = -Infinity;
  for (const p of pts) { minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]); minZ = Math.min(minZ, p[2]); maxZ = Math.max(maxZ, p[2]); }
  return { minX, maxX, minZ, maxZ, minY: y0, maxY: y1 };
}

/**
 * Roof over a base footprint at height `top`, by kind: flat (0.3 m slab), gable (triangular prism along the long side),
 * hip (four faces meeting a shorter ridge), shed (one slab sloping across the short side; `lowAtC0` = low edge on the
 * first across side), none (nothing). Sloped roofs are closed solids, so they show from inside too.
 */
export function addRoof(g: GeoBuilder, kind: RoofKind, b: Span, top: number, color: number | THREE.Color, lowAtC0 = true): void {
  if (kind === 'none') return;
  if (kind === 'flat') {
    g.addBox({ minX: b.x0, maxX: b.x1, minZ: b.z0, maxZ: b.z1, minY: top, maxY: top + 0.3 }, color);
    return;
  }
  const f = spanFrame(b);
  const h = roofRise(kind, b);
  if (kind === 'gable') {
    addSolid(g, extrude([[f.c0, top], [f.c1, top], [f.mid, top + h]], f.a0, f.a1, (u, v, t) => f.P(t, u, v)), color);
  } else if (kind === 'shed') {
    const hC0 = top + 0.1 + (lowAtC0 ? 0 : h);
    const hC1 = top + 0.1 + (lowAtC0 ? h : 0);
    addSolid(g, extrude([[f.c0, top], [f.c1, top], [f.c1, hC1], [f.c0, hC0]], f.a0, f.a1, (u, v, t) => f.P(t, u, v)), color);
  } else if (kind === 'hip') {
    const s = f.c1 - f.c0;
    const ra0 = f.a0 + s / 2;
    const ra1 = f.a1 - s / 2;
    const y = top + h;
    const B00 = f.P(f.a0, f.c0, top);
    const B10 = f.P(f.a1, f.c0, top);
    const B11 = f.P(f.a1, f.c1, top);
    const B01 = f.P(f.a0, f.c1, top);
    const R0 = f.P(ra0, f.mid, y);
    const R1 = f.P(ra1, f.mid, y);
    addSolid(g, [[B00, B10, R1, R0], [B01, R0, R1, B11], [B00, B01, R0], [B10, R1, B11], [B00, B01, B11, B10]], color);
  }
}

/**
 * Gable end wall (wall colour) at the body's end `atLo ? a0 : a1`: the triangle up to the roof slope, from `top - 0.05`.
 * `roof` is the roof base (overhang included), `body` the building's own footprint.
 */
export function addGableEnd(g: GeoBuilder, roof: Span, body: Span, top: number, h: number, atLo: boolean, color: number | THREE.Color): void {
  const f = spanFrame(roof);
  const fb = spanFrame(body);
  const a = f.ax
    ? (atLo ? body.x0 : body.x1)
    : (atLo ? body.z0 : body.z1);
  const half = (f.c1 - f.c0) / 2;
  const yAt = (c: number): number => top + h * (1 - Math.abs(c - f.mid) / half);
  const verts: V3[] = [
    f.P(a, fb.c0, top - 0.05),
    f.P(a, fb.c1, top - 0.05),
    f.P(a, fb.c1, yAt(fb.c1)),
    f.P(a, f.mid, top + h),
    f.P(a, fb.c0, yAt(fb.c0)),
  ];
  const sign = atLo ? -1 : 1;
  g.addPoly(verts, f.ax ? [sign, 0, 0] : [0, 0, sign], color);
}
