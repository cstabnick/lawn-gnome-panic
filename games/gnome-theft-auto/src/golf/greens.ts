// Hedgeworth's playing surfaces: tee boxes, fairways (with mowing stripes), cart paths, fringes, greens (which rise and
// tilt with the ball physics), bunkers, Hosepipe Pond with its reeds, flagsticks and tee markers. Flat things take a
// draw layer (docs/rendering.md); the greens sit on courseGroundY so the tilt is real.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import { buildStaticCells, registerCull } from '../engine/cull';
import { addMowablePlants } from '../flora/harvest';
import { heightAt } from '../terrain/terrain';
import { getPrefab, type StaticPrefabPlacement } from '@lawn/prefabs';
import { prefabBox } from '../homes/pieces';
import type { Box } from '../types';
import { courseGroundY } from './course';
import { fairwaySamples, type FairwaySample } from './fairway';
import { CART_PATHS, CART_PATH_W, HOLES, TEE_HALF_M, type HedgeworthHole } from './types';

type Pt = { x: number; z: number };

const FAIRWAY = 0x5fae3e;
const STRIPE = 0x6dbd49;
const FIRST_CUT = 0x68b743;
const CUT_W = 0.8;
const TEE_FRINGE = 0x4f9a36;
const TEE_TOP = 0x86c860;
const TEE_LIGHT = 0x93d26c;
const TEE_DARK = 0x7ab855;
const TEE_COIR = 0x6b4f2e;
const BANK = 0x6b5a3a;
const DEEP = 0x5fb0d8;
const FRINGE = 0x6cc04c;
const GREEN = 0x7fd35f;
const CUP = 0x1d2a18;
const GRAVEL = 0xc8b48a;
const SAND = 0xe8d7a0;
const LIFT = 0.02;
// HB2: the fairway sits lowest (lift grows with the draw layer: fairway 0.006 < fringe 0.012 < green 0.02 < cup 0.03),
// so its apron never pokes up through the fringe or the green.
const FAIRWAY_LIFT = 0.006;
const STRIPE_BAND = 6;
const SAMPLE = 2;
const RED = 0xd93636;
const YELLOW = 0xf2c230;

// One material per (layer, colour): a material shared across layers would move with flatLayer.
const mats = new Map<string, THREE.Material>();
function flat(color: number, layer: number, lit = false): THREE.Material {
  const key = `${lit ? 'l' : 'b'}${layer}:${color}`;
  let m = mats.get(key);
  if (!m) {
    const base = lit
      ? new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })
      : new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    m = flatLayer(base, layer);
    mats.set(key, m);
  }
  return m;
}

/** Point at distance s along a polyline (clamped to its ends). */
function pointAt(path: readonly Pt[], s: number): Pt {
  let walked = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    if (s <= walked + len || i === path.length - 2) {
      const t = len > 0 ? Math.min(1, Math.max(0, (s - walked) / len)) : 0;
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    }
    walked += len;
  }
  return { ...path[path.length - 1] };
}

function lengthOf(path: readonly Pt[]): number {
  let L = 0;
  for (let i = 0; i < path.length - 1; i++) L += Math.hypot(path[i + 1].x - path[i].x, path[i + 1].z - path[i].z);
  return L;
}

/** A thin strip lying on the ground along sample points, following the terrain (as hill.ts skiTrack). */
function ribbon(pts: readonly Pt[], width: number, mat: THREE.Material, name: string): THREE.Mesh {
  const pos: number[] = [];
  const idx: number[] = [];
  pts.forEach(({ x, z }, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b.x - a.x, dz = b.z - a.z;
    const l = Math.hypot(dx, dz) || 1;
    const nx = (-dz / l) * width / 2, nz = (dx / l) * width / 2;
    for (const sgn of [-1, 1]) {
      const px = x + nx * sgn, pz = z + nz * sgn;
      pos.push(px, heightAt(px, pz) + LIFT, pz);
    }
    if (i > 0) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = name;
  return mesh;
}

/** A filled disc as a triangle fan of rings; `heightOf` gives each vertex's height, `wobble` shapes the edge. */
function disc(
  c: Pt, r: number, seg: number, rings: number, heightOf: (x: number, z: number) => number,
  wobble: (theta: number) => number = () => 1,
): THREE.BufferGeometry {
  const pos: number[] = [];
  const push = (x: number, z: number): void => { pos.push(x, heightOf(x, z), z); };
  push(c.x, c.z);
  for (let k = 1; k <= rings; k++) {
    const rad = (r * k) / rings;
    for (let s = 0; s < seg; s++) {
      const th = (2 * Math.PI * s) / seg;
      const rr = rad * wobble(th);
      push(c.x + Math.cos(th) * rr, c.z + Math.sin(th) * rr);
    }
  }
  const idx: number[] = [];
  const ring = (k: number, s: number): number => 1 + (k - 1) * seg + (((s % seg) + seg) % seg);
  for (let s = 0; s < seg; s++) idx.push(0, ring(1, s), ring(1, s + 1));
  for (let k = 1; k < rings; k++) {
    for (let s = 0; s < seg; s++) {
      const a = ring(k, s), b = ring(k, s + 1), cc = ring(k + 1, s + 1), d = ring(k + 1, s);
      idx.push(a, d, cc, a, cc, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** A rectangle on the terrain in the aim frame (u along the aim, v across), split into a grid so it follows the slope. */
function patch(c: Pt, aim: number, u0: number, u1: number, vh: number, nu: number, nv: number, lift: number): THREE.BufferGeometry {
  const ax = Math.cos(aim), az = Math.sin(aim);
  const pos: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const u = u0 + ((u1 - u0) * i) / nu, v = -vh + (2 * vh * j) / nv;
      const x = c.x + ax * u - az * v, z = c.z + az * u + ax * v;
      pos.push(x, heightAt(x, z) + lift, z);
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i, b = a + 1, d = a + nu + 1, e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** Distance from the centre to the edge of a rounded rectangle (half sizes a x b, corner radius c) along direction phi. */
function roundedRectRadius(a: number, b: number, c: number, phi: number): number {
  const dx = Math.cos(phi), dy = Math.sin(phi);
  const sdf = (t: number): number => {
    const qx = Math.abs(dx * t) - (a - c), qy = Math.abs(dy * t) - (b - c);
    return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - c;
  };
  let lo = 0, hi = Math.hypot(a, b) + 0.1;
  for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (sdf(mid) < 0) lo = mid; else hi = mid; }
  return lo;
}

/** A rounded rectangle on the terrain, oriented by `aim` (a triangle fan, so it follows the slope). */
function roundedRect(c: Pt, aim: number, a: number, b: number, corner: number, lift: number): THREE.BufferGeometry {
  return disc(c, 1, 48, 4, (x, z) => heightAt(x, z) + lift, (th) => roundedRectRadius(a, b, corner, th - aim));
}

/**
 * A band of the fairway shape between samples i0..i1, from lateral offset lat0(half) to lat1(half) (metres from the
 * centreline, left positive), cut into `cols` columns so it follows the ground (and the green's rise near the apron).
 */
function shapeBand(
  P: readonly FairwaySample[], i0: number, i1: number, lat0: (half: number) => number, lat1: (half: number) => number,
  cols: number, mat: THREE.Material, name: string,
): THREE.Mesh | null {
  if (i1 <= i0) return null;
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = i0; i <= i1; i++) {
    const p = P[i];
    const a = lat0(p.half), b = lat1(p.half);
    for (let c = 0; c <= cols; c++) {
      const off = a + ((b - a) * c) / cols;
      const x = p.x + p.nx * off, z = p.z + p.nz * off;
      pos.push(x, courseGroundY(x, z) + FAIRWAY_LIFT, z);
    }
  }
  const w = cols + 1;
  for (let i = 0; i < i1 - i0; i++) {
    for (let c = 0; c < cols; c++) {
      const a = i * w + c, b = a + 1, d = a + w, e = d + 1;
      idx.push(a, d, b, b, d, e);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = name;
  return mesh;
}

/** Merge several band meshes (one material) into one mesh. */
function mergeBands(bands: (THREE.Mesh | null)[], mat: THREE.Material, name: string): THREE.Mesh | null {
  const parts = bands.filter((m): m is THREE.Mesh => m !== null);
  if (!parts.length) return null;
  const pos: number[] = [];
  const idx: number[] = [];
  for (const m of parts) {
    const base = pos.length / 3;
    pos.push(...(m.geometry.getAttribute('position').array as Float32Array));
    for (const k of m.geometry.getIndex()!.array) idx.push(base + k);
    m.geometry.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = name;
  return mesh;
}

/**
 * One hole's fairway from its shape (golf/fairway.ts): the grass, a lighter first cut along both edges, and mowing
 * stripes on alternate 6 m bands that follow the curve and width. Layers: grass tint; stripes and first cut area (they
 * never overlap: the cut is the outer 0.8 m, the stripes the rest).
 */
function holeGround(h: HedgeworthHole): { fairway: THREE.Mesh; extras: THREE.Mesh[] } {
  const P = fairwaySamples(h);
  const last = P.length - 1;
  const fairway = shapeBand(P, 0, last, (hf) => -hf, (hf) => hf, 6, flat(FAIRWAY, LAYER.tint), `fairway-${h.number}`)!;
  const cutW = (hf: number): number => Math.min(CUT_W, hf * 0.45);
  const extras: THREE.Mesh[] = [];
  const cutMat = flat(FIRST_CUT, LAYER.area);
  const cut = mergeBands([
    shapeBand(P, 0, last, (hf) => hf - cutW(hf), (hf) => hf, 1, cutMat, ''),
    shapeBand(P, 0, last, (hf) => -hf, (hf) => -hf + cutW(hf), 1, cutMat, ''),
  ], cutMat, `fairway-cut-${h.number}`);
  if (cut) extras.push(cut);
  const per = Math.max(1, Math.round(STRIPE_BAND / (P.length > 1 ? P[1].s - P[0].s : 1.5)));
  const stripeMat = flat(STRIPE, LAYER.area);
  const bands: (THREE.Mesh | null)[] = [];
  for (let i0 = per; i0 < last; i0 += 2 * per) {
    bands.push(shapeBand(P, i0, Math.min(last, i0 + per), (hf) => -(hf - cutW(hf)), (hf) => hf - cutW(hf), 4, stripeMat, ''));
  }
  const stripes = mergeBands(bands, stripeMat, `fairway-stripes-${h.number}`);
  if (stripes) extras.push(stripes);
  // The stripes and the first cut are triangulated differently from the fairway under them, so at equal lift the
  // fairway pokes through by a fraction of a millimetre: lift them a few mm (still under the fringe's 0.012).
  for (const m of extras) m.position.y = 0.005;
  return { fairway, extras };
}

/** A green disc: rings every metre, vertex heights on courseGroundY so the tilt shows. */
function greenMesh(h: HedgeworthHole): THREE.Mesh {
  const g = h.green;
  const rings = Math.max(2, Math.ceil(g.r));
  const geo = disc({ x: g.x, z: g.z }, g.r, 32, rings, (x, z) => courseGroundY(x, z) + 0.02);
  const mesh = new THREE.Mesh(geo, flat(GREEN, LAYER.edge));
  mesh.name = `green-${h.number}`;
  return mesh;
}

/** Bunker or pond disc with a slightly wobbly edge, drawn on the terrain. */
function wobbleShape(phase: number): (th: number) => number {
  return (th) => 1 + 0.08 * Math.sin(3 * th + phase) + 0.05 * Math.cos(5 * th + phase);
}
/** A pond's flat water level: above the highest ground under it and its bank, so the terrain cannot swallow the water. */
function waterLevel(c: { x: number; z: number; r: number }): number {
  let top = -Infinity;
  for (let i = 0; i < 16; i++) {
    for (const k of [0, 0.5, 1, 1.12 + BANK_W / c.r]) {
      const a = (2 * Math.PI * i) / 16;
      top = Math.max(top, heightAt(c.x + Math.cos(a) * c.r * k, c.z + Math.sin(a) * c.r * k));
    }
  }
  return top + 0.02;
}
function hazardDisc(c: { x: number; z: number; r: number }, color: number, name: string, wobble: boolean, phase: number, mat?: THREE.Material, level?: number): THREE.Mesh {
  const shape = wobble ? wobbleShape(phase) : undefined;
  const geo = disc(c, c.r, 24, Math.max(2, Math.ceil(c.r / 2)), (x, z) => (level ?? heightAt(x, z) + 0.03), shape);
  const mesh = new THREE.Mesh(geo, mat ?? flat(color, LAYER.decal));
  mesh.name = name;
  return mesh;
}

/** Placements for a prefab at a ground point (y on the course surface, metres). */
function at(id: string, x: number, z: number, extra: Partial<StaticPrefabPlacement> = {}): StaticPrefabPlacement {
  return { id, x, y: courseGroundY(x, z) - 0.02, z, ...extra };
}

const TEE_LEN = 5;
const TEE_WIDE = 4.4;
const TEE_STRIPES = 4;
const TEE_MARKER_SIDE = 2.2;
const TEE_MARKER_BACK = -0.6;
const BANK_W = 1.4;
const RIPPLES = 4;
const WASHER_HOLES = [1, 4, 8];
const BENCH_HOLES = [2, 5, 9];
const REED_CLEAR_M = 8;

/** Each hole's tee marker prefab: the Drip's are a pair of snail shells, holes 3 and 7 thimbles (falling back to the plain marker). */
function markerFor(h: HedgeworthHole): string {
  const ids: Record<number, string> = { 2: 'acorn', 3: 'thimble-tee-marker', 4: 'acorn', 6: 'snail-shell', 7: 'thimble-tee-marker', 8: 'acorn' };
  const id = ids[h.number] ?? 'tee-marker';
  return getPrefab(id) ? id : 'tee-marker';
}
/** A scale that makes the marker about 0.3 m tall (the plain tee marker: 0.35). */
function markerScaleOf(id: string): number {
  if (id === 'tee-marker') return 0.35;
  try {
    const hgt = prefabBox(id).getSize(new THREE.Vector3()).y;
    return hgt > 0.01 ? Math.min(3, Math.max(0.1, 0.3 / hgt)) : 0.35;
  } catch { return 0.35; }
}

/** The two tee markers' ground spots: 2.2 m either side of the aim line, 0.6 m behind the tee centre. */
export function teeMarkerSpots(h: HedgeworthHole): Pt[] {
  const a = h.path[0], b = h.path[1];
  const aim = Math.atan2(b.z - a.z, b.x - a.x);
  const ax = Math.cos(aim), az = Math.sin(aim);
  return [-1, 1].map((side) => ({
    x: h.tee.x + ax * TEE_MARKER_BACK - az * TEE_MARKER_SIDE * side,
    z: h.tee.z + az * TEE_MARKER_BACK + ax * TEE_MARKER_SIDE * side,
  }));
}

// local on purpose: takes point objects, not six numbers
function distToSegment(p: Pt, a: Pt, b: Pt): number {
  const dx = b.x - a.x, dz = b.z - a.z;
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2));
  return Math.hypot(p.x - (a.x + dx * t), p.z - (a.z + dz * t));
}

/** Reeds round every pond: irregular clumps on the side and far banks only, never within 8 m of the tee to green line. */
export function pondReeds(): { id: string; x: number; z: number; yaw: number; hole: number }[] {
  const out: { id: string; x: number; z: number; yaw: number; hole: number }[] = [];
  const clump = getPrefab('reed-clump') ? 'reed-clump' : 'reed-bed';
  for (const h of HOLES) {
    const g = { x: h.green.x, z: h.green.z };
    h.ponds.forEach((p, pi) => {
      const R = p.r + BANK_W + 0.8;
      let th = 0.3 * (pi + 1);
      let n = 0;
      while (th < 2 * Math.PI + 0.3) {
        n++;
        const count = 2 + (n % 3);
        // every third clump is skipped, so the bank has gaps
        if (n % 3 !== 0) {
          for (let k = 0; k < count; k++) {
            const a = th + k * 0.07 + Math.sin(n * 2.1 + k) * 0.02;
            const rr = R + Math.sin(n * 1.7 + k * 2.3) * 0.8;
            const x = p.x + Math.cos(a) * rr, z = p.z + Math.sin(a) * rr;
            if (distToSegment({ x, z }, h.tee, g) <= REED_CLEAR_M) continue;
            out.push({ id: (n + k) % 2 === 0 ? 'reed-bed' : clump, x, z, yaw: a + k, hole: h.number });
          }
        }
        th += 0.4 + 0.1 * (n % 3);
      }
    });
  }
  return out;
}

/** The course ground; `update` animates the water (ripples, glint) every frame. */
export function buildCourseGround(scene: THREE.Scene): { boxes: Box[]; update(dt: number, t: number): void } {
  const root = new THREE.Group();
  root.name = 'hedgeworth-course';
  scene.add(root);

  const flags: StaticPrefabPlacement[] = [];
  const markers: StaticPrefabPlacement[] = [];
  const reeds: StaticPrefabPlacement[] = [];
  const furniture: StaticPrefabPlacement[] = [];
  const ripples: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; phase: number }[] = [];
  const shimmers: THREE.MeshStandardMaterial[] = [];

  HOLES.forEach((h) => {
    const hole = new THREE.Group();
    hole.name = `hedgeworth-hole-${h.number}`;
    root.add(hole);

    const { fairway, extras } = holeGround(h);
    hole.add(fairway, ...extras);

    // Tee box (lit, mown): a darker fringe, a lighter rounded top and four mown stripes along the first leg. An elevated
    // tee (the shed roof) lifts by teeY and gets a coir mat border instead of grass.
    const a0 = h.path[0], b0 = h.path[1];
    const aim = Math.atan2(b0.z - a0.z, b0.x - a0.x);
    const teeLift = LIFT + (h.teeY !== undefined ? h.teeY + 0.04 : 0); // a mat laid on the roof, clear of its deck
    const fringeTee = new THREE.Mesh(
      roundedRect(h.tee, aim, TEE_LEN / 2 + 0.5, TEE_WIDE / 2 + 0.5, 1.1, teeLift),
      flat(h.teeY !== undefined ? TEE_COIR : TEE_FRINGE, LAYER.area, true),
    );
    fringeTee.name = `tee-fringe-${h.number}`;
    const tee = new THREE.Mesh(roundedRect(h.tee, aim, TEE_LEN / 2, TEE_WIDE / 2, 0.6, teeLift), flat(TEE_TOP, LAYER.edge, true));
    tee.name = `tee-${h.number}`;
    hole.add(fringeTee, tee);
    const bandLen = (TEE_LEN - 0.4) / TEE_STRIPES;
    for (let i = 0; i < TEE_STRIPES; i++) {
      const u0 = -TEE_LEN / 2 + 0.2 + i * bandLen;
      const stripe = new THREE.Mesh(
        patch(h.tee, aim, u0, u0 + bandLen, TEE_WIDE / 2 - 0.3, 2, 6, teeLift),
        flat(i % 2 === 0 ? TEE_LIGHT : TEE_DARK, LAYER.marking, true),
      );
      stripe.name = `tee-stripe-${h.number}-${i}`;
      hole.add(stripe);
    }

    // Fringe: an annulus round the green, on the course surface.
    const g = h.green;
    const fringeRings = 2;
    const fringe = new THREE.Mesh(
      annulus({ x: g.x, z: g.z }, g.r, g.r + 1.2, 32, fringeRings, (x, z) => courseGroundY(x, z) + 0.012),
      flat(FRINGE, LAYER.road),
    );
    fringe.name = `fringe-${h.number}`;
    hole.add(fringe);

    const green = greenMesh(h);
    hole.add(green);

    // The cup: a small dark disc at the pin, above the green.
    const cup = new THREE.Mesh(
      disc(h.pin, 0.12, 16, 1, (x, z) => courseGroundY(x, z) + 0.03),
      flat(CUP, LAYER.marking),
    );
    cup.name = `cup-${h.number}`;
    hole.add(cup);

    h.bunkers.forEach((b, i) => hole.add(hazardDisc(b, SAND, `bunker-${h.number}-${i}`, true, i * 1.7)));
    h.ponds.forEach((p, i) => {
      const phase = 0.4;
      const level = waterLevel(p);
      const water = new THREE.MeshStandardMaterial({
        color: DEEP, roughness: 0.08, metalness: 0.15, emissive: 0x0b2a3a, emissiveIntensity: 1, side: THREE.DoubleSide,
      });
      flatLayer(water, LAYER.decal);
      hole.add(hazardDisc(p, DEEP, `pond-${h.number}-${i}`, true, phase, water, level));
      shimmers.push(water);
      // The bank: a muddy ring a touch above the water, so the water sits lower than its edge.
      const bank = new THREE.Mesh(
        annulus({ x: p.x, z: p.z }, p.r * 0.97, p.r + BANK_W, 48, 2, (x, z, f) => level + 0.04 + (heightAt(x, z) - level - 0.01) * f, wobbleShape(phase)),
        flat(BANK, LAYER.edge),
      );
      bank.name = `pond-bank-${h.number}-${i}`;
      hole.add(bank);
      // The leaking hosepipe's drip: expanding rings, staggered.
      const drip = h.number === 6 ? { x: p.x - 0.6 * p.r, z: p.z - 0.6 * p.r } : { x: p.x + 0.1 * p.r, z: p.z - 0.1 * p.r };
      for (let k = 0; k < RIPPLES; k++) {
        const mat = flatLayer(new THREE.MeshBasicMaterial({ color: 0xe4f6ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), LAYER.marker) as THREE.MeshBasicMaterial;
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 40), mat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(drip.x, level + 0.05, drip.z);
        ring.name = `pond-ripple-${h.number}-${k}`;
        hole.add(ring);
        ripples.push({ mesh: ring, mat, phase: k / RIPPLES });
      }
    });

    const flagTint = h.index === 2 ? undefined : YELLOW;
    const flag = at('golf-flagstick', h.pin.x, h.pin.z, { scale: 2.2 / 2.6, yaw: 0 });
    if (flagTint !== undefined) flag.tint = flagTint;
    if (getPrefab('golf-flagstick')) flags.push(flag);

    // Two tee markers, 2.2 m either side of the aim line and 0.6 m behind the tee centre; each hole has its own kind.
    const ax = Math.cos(aim), az = Math.sin(aim);
    const markerId = markerFor(h);
    const markerScale = markerScaleOf(markerId);
    teeMarkerSpots(h).forEach(({ x, z }, k) => markers.push(at(markerId, x, z, { scale: markerScale, yaw: aim + k })));
    // Tee furniture: a ball washer to the side on 1, 4 and 8; a bench behind, facing the hole, on 2, 5 and 9.
    if (h.teeY === undefined) {
      const placeAt = (id: string, u: number, v: number, yaw: number): void => {
        if (!getPrefab(id)) return;
        const x = h.tee.x + ax * u - az * v, z = h.tee.z + az * u + ax * v;
        furniture.push(at(id, x, z, { yaw }));
      };
      if (WASHER_HOLES.includes(h.number)) placeAt('ball-washer', 0, 3.6, Math.PI / 2 - aim);
      if (BENCH_HOLES.includes(h.number)) placeAt(getPrefab('bench') ? 'bench' : 'log-bench', -4, 0, Math.PI / 2 - aim);
    }

    // Each hole's ground is one culled group (flat meshes, no colliders).
    registerCull(hole, 'cell');
  });

  // Cart paths: gravel strips on the road layer.
  const gravel = flat(GRAVEL, LAYER.road);
  const paths = new THREE.Group();
  paths.name = 'hedgeworth-cart-paths';
  CART_PATHS.forEach((p, i) => {
    const pts = p.map(([x, z]) => ({ x, z }));
    const L = lengthOf(pts);
    const samples: Pt[] = [];
    for (let s = 0; s < L; s += SAMPLE) samples.push(pointAt(pts, s));
    samples.push(pointAt(pts, L));
    paths.add(ribbon(samples, CART_PATH_W, gravel, `cart-path-${i}`));
  });
  root.add(paths);
  registerCull(paths, 'cell');

  // Flagsticks, tee markers and reeds: prefabs. Reeds go through the mowable-plant hand-over first.
  if (flags.length) root.add(buildStaticCells(flags, { lights: false, name: 'hedgeworth-flags', cls: 'prop' }));
  if (markers.length) root.add(buildStaticCells(markers, { lights: false, name: 'hedgeworth-tee-markers', cls: 'prop' }));
  for (const r of pondReeds()) reeds.push({ id: r.id, x: r.x, y: heightAt(r.x, r.z), z: r.z, yaw: r.yaw });
  if (furniture.length) root.add(buildStaticCells(furniture, { lights: false, name: 'hedgeworth-tee-furniture', cls: 'prop' }));
  const restReeds = addMowablePlants(reeds);
  if (restReeds.length) root.add(buildStaticCells(restReeds, { lights: false, name: 'hedgeworth-reeds', cls: 'detail' }));

  return {
    boxes: [],
    update(_dt: number, t: number): void {
      for (const r of ripples) {
        const ph = (t * 0.3 + r.phase) % 1;
        const sc = 0.2 + 2.3 * ph;
        r.mesh.scale.set(sc, sc, 1);
        r.mat.opacity = 0.75 * (1 - ph) * Math.min(1, ph * 8);
      }
      for (const m of shimmers) m.emissiveIntensity = 1 + 0.35 * Math.sin(t * 1.3);
    },
  };
}

/** A flat ring between two radii, on heights from `heightOf`. */
function annulus(
  c: Pt, r0: number, r1: number, seg: number, rings: number, heightOf: (x: number, z: number, frac: number) => number,
  wobble: (theta: number) => number = () => 1,
): THREE.BufferGeometry {
  const pos: number[] = [];
  for (let k = 0; k <= rings; k++) {
    const rad = r0 + ((r1 - r0) * k) / rings;
    for (let s = 0; s < seg; s++) {
      const th = (2 * Math.PI * s) / seg;
      const rr = rad * wobble(th);
      const x = c.x + Math.cos(th) * rr, z = c.z + Math.sin(th) * rr;
      pos.push(x, heightOf(x, z, k / rings), z);
    }
  }
  const idx: number[] = [];
  const v = (k: number, s: number): number => k * seg + (((s % seg) + seg) % seg);
  for (let k = 0; k < rings; k++) {
    for (let s = 0; s < seg; s++) {
      const a = v(k, s), b = v(k, s + 1), cc = v(k + 1, s + 1), d = v(k + 1, s);
      idx.push(a, d, cc, a, cc, b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}
