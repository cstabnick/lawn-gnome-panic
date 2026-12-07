// The Unmown's long grass (FX15, D16): a dense instanced tall-grass field over the Long Meadow and the preserve's margins,
// culled per cell, with a mown strip along every trail. "The corner the Tall One stopped mowing."
//
// Why this is self-generated geometry and not prefab instances: a prefab tuft is 100-300 triangles, and this field is
// tens of thousands of clumps. A clump here is ~24 triangles (thin crossed blades, double sided, vertex colours: dark
// olive root, green and straw tips, a few oat seed heads on the tall kind), one metre tall at scale 1, so an instance's
// scale.y is its height. One InstancedMesh per kind per 64 m cell, no shadows cast, each cell culled as a 'prop'.
import * as THREE from 'three';
import { registerCull } from '../engine/cull';
import { heightAt, waterAt } from '../terrain/terrain';
import { regionAt, trails } from '../worldBuild/levels';
import { roadDist, seeded } from '../living/place';
import { BOARDWALK, BOARDWALK_WIDTH, PLATFORM, STATION, UNMOWN_HIDES } from '../living/config';
import { CLEARINGS, LONG_MEADOW, MARSH_WATER, MOWER_STRIPE, MOWN_STRIP, OLDROOT, PRESERVE, inRect, type Rect } from './clearings';
import { planTrailDressing } from './trails';
import { unmownPeople } from './vignettes';

export interface GrassClump { x: number; z: number; yaw: number; h: number; kind: number }

type Pt = readonly [number, number];
interface Line { pts: readonly Pt[]; half: number }

const MEADOW_STEP = 1.75;   // about one clump per 3 m2
const PRESERVE_STEP = 3.5;  // sparser margins
const PRESERVE_KEEP = 0.7;
const CELL = 64;
/** Hides' view corridor: 30 m long, 8 m wide, nothing taller than this. */
const CORRIDOR_LEN = 30;
const CORRIDOR_HALF = 4;
const CORRIDOR_MAX_H = 0.5;
const HIDE_KEEP_CLEAR = 9;
/** The hides' `look` points (hides.ts SPECS), in UNMOWN_HIDES order. */
const HIDE_LOOK: readonly Pt[] = [[-1160, -1665], [-560, -1640], [-1695, -1400]];

// local on purpose: computes x - ax - t*dx, not x - (ax + t*dx), so float rounding differs from core/math segDist
function segDist(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
}

function lineDist(x: number, z: number, line: Line): number {
  let best = Infinity;
  for (let i = 0; i + 1 < line.pts.length; i++) {
    best = Math.min(best, segDist(x, z, line.pts[i][0], line.pts[i][1], line.pts[i + 1][0], line.pts[i + 1][1]));
  }
  return best;
}

function nearRect(r: Rect, x: number, z: number, m: number): boolean {
  return x >= r.x0 - m && x <= r.x1 + m && z >= r.z0 - m && z <= r.z1 + m;
}

/** Every trail's mown line: trail centre line + half its width (the strip is added by the caller). */
export function mownLines(): Line[] {
  const lines: Line[] = trails()
    .filter((t) => t.region === 'the-unmown')
    .map((t) => ({ pts: t.points as readonly Pt[], half: t.width / 2 }));
  lines.push({ pts: BOARDWALK, half: BOARDWALK_WIDTH / 2 });
  const px = PLATFORM.x, pz = PLATFORM.z;
  lines.push({ pts: [[px - PLATFORM.w / 2, pz], [px + PLATFORM.w / 2, pz]], half: PLATFORM.d / 2 });
  return lines;
}

let cached: GrassClump[] | null = null;

/** Where the tall grass grows. Pure and deterministic; no three.js. */
export function planTallGrass(): GrassClump[] {
  if (cached) return cached;
  const lines = mownLines();
  const dressing = planTrailDressing();
  const people = unmownPeople();
  const rnd = seeded(0x7a11 ^ 0x6a55);
  const out: GrassClump[] = [];

  const corridors = UNMOWN_HIDES.map((h, i) => {
    const look = HIDE_LOOK[i];
    const len = Math.hypot(look[0] - h.x, look[1] - h.z) || 1;
    return { x: h.x, z: h.z, dx: (look[0] - h.x) / len, dz: (look[1] - h.z) / len };
  });
  const stationRect: Rect = { x0: STATION.x - STATION.hw - 6, x1: STATION.x + STATION.hw + 6, z0: STATION.z - STATION.hd - 6, z1: STATION.z + STATION.hd + 6 };
  const stripeRect: Rect = { x0: MOWER_STRIPE.x0 - 0.4, x1: MOWER_STRIPE.x1 + 0.4, z0: MOWER_STRIPE.z0 - 0.4, z1: MOWER_STRIPE.z1 + 0.4 };
  const marshRect: Rect = { x0: MARSH_WATER.x0 - 2, x1: MARSH_WATER.x1 + 2, z0: MARSH_WATER.z0 - 2, z1: MARSH_WATER.z1 + 2 };

  /** Try one candidate; returns clump or null. `keep` thins it, `meadow` is the dense area. */
  const tryAdd = (x: number, z: number, keep: number): void => {
    // Cheap rejects first.
    if (nearRect(stationRect, x, z, 0) && inRect(stationRect, x, z)) return;
    if (inRect(marshRect, x, z)) return;
    if (inRect(stripeRect, x, z)) return;
    for (const c of CLEARINGS) if ((x - c.x) ** 2 + (z - c.z) ** 2 <= c.r * c.r) return;
    let edgeOfWood = false;
    if (inRect(OLDROOT, x, z)) {
      const m = Math.min(x - OLDROOT.x0, OLDROOT.x1 - x, z - OLDROOT.z0, OLDROOT.z1 - z);
      if (m > 6) return;
      edgeOfWood = true;
    }
    let fringe = false;
    for (const l of lines) {
      const d = lineDist(x, z, l) - l.half;
      if (d < MOWN_STRIP) return;
      if (d < MOWN_STRIP + 1) fringe = true;
    }
    for (const h of UNMOWN_HIDES) if ((x - h.x) ** 2 + (z - h.z) ** 2 < HIDE_KEEP_CLEAR * HIDE_KEEP_CLEAR) return;
    for (const p of dressing) if ((x - p.x) ** 2 + (z - p.z) ** 2 < 2.25) return;
    for (const p of people) if ((x - p.x) ** 2 + (z - p.z) ** 2 < 6.25) return;
    const rd = roadDist(x, z);
    if (rd < 4) return;
    // Thinning to patches near the station and the lane.
    let k = keep;
    if (edgeOfWood) k *= 0.2;
    if (rd < 30) k *= 0.6;
    if (Math.hypot(x - STATION.x, z - STATION.z) < 80) k *= 0.65;
    if (rnd() >= k) return;
    if (regionAt(x, z) !== 'the-unmown') return;
    if (waterAt(x, z)) return;

    const r = rnd();
    let h: number;
    let kind: number;
    if (fringe) {
      h = 0.5 + rnd() * 0.4;
      kind = rnd() < 0.3 ? 1 : 0;
    } else if (r < 0.2) {
      h = 1.7 + rnd() * 0.3;
      kind = 2;
    } else {
      h = 1.2 + rnd() * 0.4;
      kind = rnd() < 0.3 ? 1 : 0;
    }
    for (const c of corridors) {
      const vx = x - c.x, vz = z - c.z;
      const along = vx * c.dx + vz * c.dz;
      const perp = Math.abs(vx * c.dz - vz * c.dx);
      if (along >= -1 && along <= CORRIDOR_LEN + 1 && perp <= CORRIDOR_HALF + 1) {
        h = Math.min(h, CORRIDOR_MAX_H * (0.6 + rnd() * 0.4));
        if (kind === 2) kind = 0;
      }
    }
    out.push({ x, z, yaw: rnd() * Math.PI * 2, h, kind });
  };

  const sweep = (r: Rect, step: number, keep: number, skip?: Rect): void => {
    for (let z0 = r.z0; z0 < r.z1; z0 += step) {
      for (let x0 = r.x0; x0 < r.x1; x0 += step) {
        const x = Math.min(r.x1, x0 + rnd() * step);
        const z = Math.min(r.z1, z0 + rnd() * step);
        if (skip && inRect(skip, x, z)) continue;
        tryAdd(x, z, keep);
      }
    }
  };

  sweep(LONG_MEADOW, MEADOW_STEP, 1);
  // The rest of the preserve: the first rect holds the meadow, the second sits clear of it.
  for (const r of PRESERVE) sweep(r, PRESERVE_STEP, PRESERVE_KEEP, LONG_MEADOW);

  cached = out;
  return out;
}

// ---- Geometry -----------------------------------------------------------------------------------------------------

const ROOT = new THREE.Color(0x4f5e26);
const GREEN = new THREE.Color(0x5f8226);
const GREEN2 = new THREE.Color(0x7a9a35);
const STRAW = new THREE.Color(0xb9a763);
const OAT = new THREE.Color(0xd2bd78);

/** One clump: `blades` thin triangles fanned around the root, leaning out; `heads` small oat seed-head triangles at the tips. */
function clumpGeometry(seed: number, blades: number, heads: number, tips: THREE.Color[]): THREE.BufferGeometry {
  const rnd = seeded(seed);
  const pos: number[] = [];
  const col: number[] = [];
  const push = (v: THREE.Vector3, c: THREE.Color): void => { pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); };
  const tipPoints: THREE.Vector3[] = [];
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + rnd() * 0.6;
    const lean = 0.15 + rnd() * 0.5;
    const hh = 0.62 + rnd() * 0.38;
    const rootR = rnd() * 0.12;
    const bx = Math.cos(a) * rootR, bz = Math.sin(a) * rootR;
    const tip = new THREE.Vector3(bx + Math.cos(a) * lean * hh, hh, bz + Math.sin(a) * lean * hh);
    const w = 0.032 + rnd() * 0.025;
    const sx = -Math.sin(a) * w, sz = Math.cos(a) * w;
    push(new THREE.Vector3(bx - sx, 0, bz - sz), ROOT);
    push(new THREE.Vector3(bx + sx, 0, bz + sz), ROOT);
    push(tip, tips[Math.floor(rnd() * tips.length)]);
    if (hh > 0.85) tipPoints.push(tip);
  }
  for (let i = 0; i < heads && tipPoints.length; i++) {
    const t = tipPoints[i % tipPoints.length];
    const a = rnd() * Math.PI * 2;
    const dx = Math.cos(a) * 0.035, dz = Math.sin(a) * 0.035;
    push(new THREE.Vector3(t.x - dx, t.y - 0.16, t.z - dz), STRAW);
    push(new THREE.Vector3(t.x + dx, t.y - 0.16, t.z + dz), STRAW);
    push(new THREE.Vector3(t.x, t.y + 0.1, t.z), OAT);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  // Normals point (mostly) up, like the ground's: thin double-sided blades lit by their own faces go black on the
  // side away from the sun, and the field reads as dark spikes instead of a sunlit meadow.
  const nrm: number[] = [];
  for (let i = 0; i < pos.length; i += 3) {
    const l = Math.hypot(pos[i], pos[i + 2]) || 1;
    const n = new THREE.Vector3((pos[i] / l) * 0.25, 1, (pos[i + 2] / l) * 0.25).normalize();
    nrm.push(n.x, n.y, n.z);
  }
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.computeBoundingSphere();
  return g;
}

let sharedGeos: THREE.BufferGeometry[] | null = null;
let sharedMaterial: THREE.MeshLambertMaterial | null = null;
function shared(): { geos: THREE.BufferGeometry[]; material: THREE.MeshLambertMaterial } {
  sharedGeos ??= [
    clumpGeometry(11, 24, 0, [GREEN, GREEN2, STRAW]),
    clumpGeometry(23, 24, 0, [STRAW, GREEN2, STRAW, GREEN]),
    clumpGeometry(37, 20, 5, [GREEN2, STRAW, GREEN]),
  ];
  sharedMaterial ??= new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  return { geos: sharedGeos, material: sharedMaterial };
}

/** Builds the tall-grass field. Runs once from living/build.ts after the other Unmown builders (also in tests: no DOM). */
export function buildTallGrass(scene: THREE.Scene): void {
  buildGrassField(scene, planTallGrass(), 'unmown-tall-grass');
}

/** Draws any set of clumps as instanced grass: one InstancedMesh per kind per 64 m cell, each cell culled as a 'prop'. Geometry and material are shared between fields. */
export function buildGrassField(scene: THREE.Scene, clumps: readonly GrassClump[], name: string): THREE.Group {
  const { geos, material } = shared();

  const cells = new Map<string, GrassClump[][]>();
  for (const c of clumps) {
    const key = `${Math.floor(c.x / CELL)},${Math.floor(c.z / CELL)}`;
    let byKind = cells.get(key);
    if (!byKind) { byKind = [[], [], []]; cells.set(key, byKind); }
    byKind[c.kind].push(c);
  }

  const root = new THREE.Group();
  root.name = name;
  root.userData.cullCells = true;
  const rnd = seeded(0x91a55);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const p = new THREE.Vector3();
  const s = new THREE.Vector3();
  const tint = new THREE.Color();

  for (const [key, byKind] of cells) {
    const g = new THREE.Group();
    g.name = `${name}:${key}`;
    for (let k = 0; k < byKind.length; k++) {
      const list = byKind[k];
      if (!list.length) continue;
      const mesh = new THREE.InstancedMesh(geos[k], material, list.length);
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.frustumCulled = true;
      for (let i = 0; i < list.length; i++) {
        const c = list[i];
        const w = 0.9 + rnd() * 0.4;
        p.set(c.x, heightAt(c.x, c.z) - 0.05, c.z);
        q.setFromAxisAngle(up, c.yaw);
        s.set(w, c.h, w);
        mesh.setMatrixAt(i, m.compose(p, q, s));
        const v = 0.82 + rnd() * 0.3;
        mesh.setColorAt(i, tint.setRGB(v, v * (0.96 + rnd() * 0.08), v * 0.92));
      }
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      mesh.computeBoundingBox();
      g.add(mesh);
    }
    root.add(g);
  }
  for (const g of root.children) registerCull(g, 'prop', { owned: true });
  scene.add(root);
  return root;
}
