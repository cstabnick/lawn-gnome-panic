// The west country between the set pieces (FX15, D16): hedgerows and dry-stone walls dividing the open ground into
// fields, stiles and field gates, copses, unmown field margins, a lone oak with a bench, and the deer pond.
// "The wild gets wilder the further west you go": walls take over from hedges, the margins thicken, the mow fades.
// Everything is a prefab placed in one culled batch (placePieces); the margins are the Unmown's instanced long grass.
// The plan is pure and deterministic (planWestCountry, planWestMargins, POND), so westCountry.test.ts can check it.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import type { Box } from '../types';
import { propColliders } from '../worldBuild/solidProps';
import { heightAt, waterAt } from '../terrain/terrain';
import { reservedRects, type ReservedRect } from '../worldBuild/sites';
import { clearOfBoxes, placePieces, roadDist, seeded, type Piece } from '../living/place';
import { buildGrassField, type GrassClump } from '../unmown/tallGrass';
import { CAMPS } from './camps';
import { varyHandTree } from '../trees/handPlaced';

// ---- Where the west country may and may not go ---------------------------------------------------------------------

/** Espalier End, the hamlet in the north-west band. Nothing of ours inside its circle. */
export const HAMLET = { x: -1080, z: -420, r: 75 } as const;
/** Hedgeworth golf yard (a reserved site; stated here so the rule survives a change to the site list). */
export const GOLF = { x0: -1360, x1: -1000, z0: 410, z1: 974 } as const;
/** The west estates deer herd (src/critters/countryside.ts): fields keep clear of its leash, the pond sits inside it. */
export const HERD = { x: -1290, z: -640, leash: 45 } as const;
/** The deer pond: a little west of the herd's middle, so the deer walk to it. */
export const POND = { x: -1272, z: -648, r: 10 } as const;

const REGION = { x0: -1385, x1: -970, z0: -895, z1: 895 } as const;
const SITE_GAP = 6;
const ROAD_GAP = 5;
const CAMP_GAP = 20;
const HAMLET_GAP = 4;

let reserved: ReservedRect[] | null = null;

/** True when (x, z) is open country: in the region, off the roads, outside every site, the hamlet, the golf yard, the camps. `m` widens every gap. */
export function westAllowed(x: number, z: number, m = 0): boolean {
  if (x < REGION.x0 || x > REGION.x1 || z < REGION.z0 || z > REGION.z1) return false;
  if (roadDist(x, z) < ROAD_GAP + m) return false;
  reserved ??= reservedRects();
  for (const r of reserved) {
    if (x >= r.minX - SITE_GAP - m && x <= r.maxX + SITE_GAP + m && z >= r.minZ - SITE_GAP - m && z <= r.maxZ + SITE_GAP + m) return false;
  }
  if (Math.hypot(x - HAMLET.x, z - HAMLET.z) < HAMLET.r + HAMLET_GAP + m) return false;
  if (x >= GOLF.x0 - SITE_GAP - m && x <= GOLF.x1 + SITE_GAP + m && z >= GOLF.z0 - SITE_GAP - m && z <= GOLF.z1 + SITE_GAP) return false;
  for (const c of CAMPS) if (Math.hypot(x - c.x, z - c.z) < CAMP_GAP + m) return false;
  if (waterAt(x, z)) return false;
  return true;
}

/** Open country that is also off the deer's range (the herd keeps its clearing). */
function fieldAllowed(x: number, z: number, m = 0): boolean {
  return westAllowed(x, z, m) && Math.hypot(x - HERD.x, z - HERD.z) >= HERD.leash + 6;
}

// ---- Field boundaries ----------------------------------------------------------------------------------------------

interface Run {
  /** 'hedge' or 'wall'. */
  kind: 'hedge' | 'wall';
  /** The run advances along this axis; its other coordinate wavers. */
  axis: 'x' | 'z';
  from: readonly [number, number];
  to: readonly [number, number];
  /** Fractions along the run where a field gate (hedge) or a stile (wall) replaces a section. */
  openings?: readonly number[];
}

const STEP = 3.9;
const MAX_TURN = 0.3;

/** Hedges near the road and the estates, walls further west. The runs divide the open ground into a handful of irregular fields. */
const RUNS: readonly Run[] = [
  // The north block, between the Unmown road and the Wicket approach.
  { kind: 'hedge', axis: 'x', from: [-970, -885], to: [-1130, -872], openings: [0.55] },
  { kind: 'wall', axis: 'x', from: [-1130, -872], to: [-1385, -880], openings: [0.3, 0.75] },
  { kind: 'hedge', axis: 'z', from: [-1000, -885], to: [-1010, -525], openings: [0.4, 0.8] },
  { kind: 'wall', axis: 'z', from: [-1236, -875], to: [-1240, -530], openings: [0.5] },
  { kind: 'hedge', axis: 'x', from: [-970, -520], to: [-1180, -526], openings: [0.5] },
  { kind: 'wall', axis: 'x', from: [-1180, -526], to: [-1385, -518], openings: [0.6] },
  // Between the approach and the vineyard.
  { kind: 'wall', axis: 'z', from: [-1378, -500], to: [-1372, -290], openings: [0.5] },
  { kind: 'wall', axis: 'x', from: [-1378, -300], to: [-1300, -302] },
  { kind: 'hedge', axis: 'x', from: [-1296, -312], to: [-985, -318], openings: [0.3, 0.85] },
  { kind: 'wall', axis: 'z', from: [-1330, -290], to: [-1332, -45], openings: [0.35, 0.8] },
  // South of the vineyard lane, round Brassknock.
  { kind: 'hedge', axis: 'x', from: [-970, -10], to: [-1070, -14], openings: [0.5] },
  { kind: 'wall', axis: 'x', from: [-1384, -12], to: [-1222, -8], openings: [0.5] },
  { kind: 'hedge', axis: 'z', from: [-1042, 20], to: [-1050, 290], openings: [0.5] },
  { kind: 'wall', axis: 'x', from: [-1384, 170], to: [-1230, 176], openings: [0.4] },
  { kind: 'hedge', axis: 'x', from: [-1230, 176], to: [-970, 178], openings: [0.4, 0.8] },
  { kind: 'wall', axis: 'z', from: [-1335, 176], to: [-1340, 395], openings: [0.45] },
  { kind: 'wall', axis: 'x', from: [-1384, 392], to: [-1000, 388], openings: [0.3, 0.7] },
  { kind: 'hedge', axis: 'z', from: [-1100, 178], to: [-1090, 388], openings: [0.5] },
];


/** Lateral offset (cosine blended knots every 13-19 m) of run `i` at distance `d` along it. */
function wobbler(i: number, length: number, amp: number): (d: number) => number {
  const rnd = seeded(0x3e57 + i * 977);
  const knots: number[] = [0];
  const offs: number[] = [0];
  let at = 0;
  while (at < length) {
    at += 13 + rnd() * 6;
    knots.push(at);
    offs.push((rnd() * 2 - 1) * amp);
  }
  return (d) => {
    let k = 0;
    while (k + 2 < knots.length && d > knots[k + 1]) k++;
    const t = Math.max(0, Math.min(1, (d - knots[k]) / (knots[k + 1] - knots[k])));
    const s = (1 - Math.cos(t * Math.PI)) / 2;
    return offs[k] * (1 - s) + offs[k + 1] * s;
  };
}

/** The pieces of one run, tangent-oriented, a few gaps, openings where asked. Pure. */
function planRun(run: Run, i: number): Piece[] {
  const ax = run.axis === 'x';
  const a0 = ax ? run.from[0] : run.from[1], a1 = ax ? run.to[0] : run.to[1];
  const l0 = ax ? run.from[1] : run.from[0], l1 = ax ? run.to[1] : run.to[0];
  const dir = Math.sign(a1 - a0) || 1;
  const length = Math.abs(a1 - a0);
  const n = Math.max(1, Math.round(length / STEP));
  const wob = wobbler(i, length, run.kind === 'wall' ? 3 : 2.2);
  const rnd = seeded(0x77a1 + i * 31);
  const lat = (d: number): number => l0 + ((l1 - l0) * d) / length + wob(d);
  const gate = (run.openings ?? []).map((f) => Math.round(f * (n - 1)));
  const out: Piece[] = [];
  for (let k = 0; k < n; k++) {
    const d = (k + 0.5) * (length / n);
    const slope = Math.max(-MAX_TURN, Math.min(MAX_TURN, (lat(d + 1.9) - lat(d - 1.9)) / 3.8));
    const a = a0 + dir * d, l = lat(d);
    const x = ax ? a : l, z = ax ? l : a;
    // Tangent (dx, dz): along the axis, leaning by the slope. three.js yaw maps the prefab's +x onto (cos, -sin).
    const tx = ax ? dir : slope * dir, tz = ax ? slope * dir : dir;
    // Each section turns a little off the run's tangent, so no two sections of one wall sit parallel.
    const yaw = Math.atan2(-tz, tx) + (rnd() - 0.5) * 0.1;
    const open = gate.includes(k);
    if (!open && rnd() < 0.06 && k > 0 && k < n - 1) continue;   // the odd gap
    if (open) {
      out.push({ id: run.kind === 'wall' ? 'stone-stile' : 'field-gate', x, z, yaw });
    } else if (run.kind === 'hedge') {
      out.push({ id: 'hedgerow', x, z, yaw, scale: 0.95 + rnd() * 0.2 });
    } else {
      out.push({ id: 'dry-stone-wall', x, z, yaw, scale: 0.9 + rnd() * 0.25 });
    }
  }
  return out.filter((p) => fieldAllowed(p.x, p.z, 2));
}

// ---- Copses, the lone oak, the pond ----------------------------------------------------------------------------------

interface Copse { x: number; z: number; r: number }
/** Field corners and rises; each centre is nudged to the highest open ground within 24 m. */
const COPSES: readonly Copse[] = [
  { x: -1350, z: -840, r: 8 }, { x: -1045, z: -835, r: 7 }, { x: -1366, z: -400, r: 7 },
  { x: -1362, z: -180, r: 6 }, { x: -1355, z: 285, r: 8 }, { x: -1090, z: 330, r: 7 },
];
/** The lone oak and the bench under it, in the open field south of Brassknock. */
export const LONE_OAK = { x: -1205, z: 285 } as const;

function onRise(c: Copse): { x: number; z: number } {
  let best = { x: c.x, z: c.z }, bestH = -Infinity;
  for (let dx = -24; dx <= 24; dx += 8) {
    for (let dz = -24; dz <= 24; dz += 8) {
      const x = c.x + dx, z = c.z + dz;
      if (!fieldAllowed(x, z, c.r + 3)) continue;
      const h = heightAt(x, z);
      if (h > bestH) { bestH = h; best = { x, z }; }
    }
  }
  return best;
}

function planCopse(c: Copse, i: number): Piece[] {
  const rnd = seeded(0x5c01 + i * 131);
  const mid = onRise(c);
  const out: Piece[] = [];
  const spots: { x: number; z: number }[] = [];
  const near = (x: number, z: number, gap: number): boolean => spots.some((s) => Math.hypot(s.x - x, s.z - z) < gap);
  const trees = 6 + Math.floor(rnd() * 10);
  for (let t = 0, tries = 0; t < trees && tries < 200; tries++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * c.r;
    const x = mid.x + Math.cos(a) * d, z = mid.z + Math.sin(a) * d;
    if (near(x, z, 2.6) || !fieldAllowed(x, z, 1)) continue;
    spots.push({ x, z });
    t++;
    if (rnd() < 0.15) out.push({ id: 'giant-oak', x, z, yaw: rnd() * 6.28, scale: 3 + rnd() * 1.2 });
    else out.push({ id: 'broadleaf-tree', x, z, yaw: rnd() * 6.28, scale: 6 + rnd() * 3 });
  }
  const bushes = 3 + Math.floor(rnd() * 4);
  for (let b = 0; b < bushes; b++) {
    const a = rnd() * Math.PI * 2, d = c.r * (0.75 + rnd() * 0.4);
    const x = mid.x + Math.cos(a) * d, z = mid.z + Math.sin(a) * d;
    if (fieldAllowed(x, z, 1)) out.push({ id: 'round-bush', x, z, yaw: rnd() * 6.28, scale: 1.4 + rnd() * 0.7, solid: true });
  }
  const logs = 1 + Math.floor(rnd() * 2);
  for (let l = 0; l < logs; l++) {
    const a = rnd() * Math.PI * 2, d = c.r * (0.5 + rnd() * 0.5);
    const x = mid.x + Math.cos(a) * d, z = mid.z + Math.sin(a) * d;
    if (fieldAllowed(x, z, 1)) out.push({ id: 'fallen-log', x, z, yaw: rnd() * 6.28, scale: 1.6 + rnd() * 0.6 });
  }
  const flowers = 1 + Math.floor(rnd() * 3);
  for (let f = 0; f < flowers; f++) {
    const a = rnd() * Math.PI * 2, d = c.r * (0.9 + rnd() * 0.5);
    const x = mid.x + Math.cos(a) * d, z = mid.z + Math.sin(a) * d;
    if (fieldAllowed(x, z, 1)) out.push({ id: 'wildflower-patch', x, z, yaw: rnd() * 6.28, scale: 1.2 + rnd() * 0.8 });
  }
  return out;
}

/** The pond's shore at angle `a` (radians): an irregular blob, a little longer east-west. */
export function pondRadius(a: number, scale = 1): number {
  return POND.r * scale * (1 + 0.16 * Math.sin(2 * a + 0.7) + 0.09 * Math.sin(3 * a + 2.1) + 0.05 * Math.cos(5 * a)) * (1 + 0.15 * Math.cos(2 * a));
}

function planPond(): Piece[] {
  const rnd = seeded(0x90d1);
  const out: Piece[] = [];
  const faceHerd = Math.atan2(HERD.z - POND.z, HERD.x - POND.x);   // the open shore the deer come down to
  const at = (a: number, k: number): { x: number; z: number } => ({
    x: POND.x + Math.cos(a) * pondRadius(a, k), z: POND.z + Math.sin(a) * pondRadius(a, k),
  });
  const gapped = (a: number): boolean => Math.abs(Math.atan2(Math.sin(a - faceHerd), Math.cos(a - faceHerd))) < 0.55;
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + rnd() * 0.25;
    if (gapped(a)) continue;
    const p = at(a, 1.02 + rnd() * 0.25);
    out.push({ id: i % 3 === 0 ? 'bulrush-clump' : 'reed-clump', x: p.x, z: p.z, yaw: rnd() * 6.28, scale: 0.8 + rnd() * 0.5 });
  }
  for (let i = 0; i < 7; i++) {
    const a = rnd() * Math.PI * 2;
    if (gapped(a)) continue;
    const p = at(a, 0.88 + rnd() * 0.08);
    out.push({ id: 'bulrush-clump', x: p.x, z: p.z, yaw: rnd() * 6.28, scale: 0.7 + rnd() * 0.4 });
  }
  for (let i = 0; i < 11; i++) {
    const a = rnd() * Math.PI * 2, k = 0.15 + rnd() * 0.62;
    const p = at(a, k);
    out.push({ id: 'lily-pad', x: p.x, z: p.z, yaw: rnd() * 6.28, scale: 2 + rnd() * 1.3, lift: 0.2 });
  }
  const a = faceHerd + Math.PI * 0.8;
  const lg = at(a, 1.2);
  out.push({ id: 'fallen-log', x: lg.x, z: lg.z, yaw: a + Math.PI / 2, scale: 2 });
  for (let i = 0; i < 4; i++) {
    const b = rnd() * Math.PI * 2;
    const p = at(b, 1.5 + rnd() * 0.5);
    out.push({ id: 'wildflower-patch', x: p.x, z: p.z, yaw: rnd() * 6.28, scale: 1.3 + rnd() * 0.7 });
  }
  return out;
}

/** A hay ring: six bales on a 2.6 m circle in an open field near the lone oak. Found by a search from HAY_AIM, so the spot
 *  always lies in open country, clear of the walls and the oak. Bales are visual only (no colliders). Pure. */
const HAY_AIM = { x: -1140, z: 210 } as const;
function planHayRing(existing: readonly Piece[]): Piece[] {
  let spot: { x: number; z: number } | null = null;
  for (let r = 0; r <= 30 && !spot; r += 3) {
    for (let a = 0; a < 12 && !spot; a++) {
      const x = HAY_AIM.x + r * Math.cos((a * Math.PI) / 6), z = HAY_AIM.z + r * Math.sin((a * Math.PI) / 6);
      if (!fieldAllowed(x, z, 4)) continue;
      if (Math.hypot(x - LONE_OAK.x, z - LONE_OAK.z) < 14) continue;
      if (existing.some((p) => BOUNDARY.has(p.id) && Math.hypot(p.x - x, p.z - z) < 7)) continue;
      spot = { x, z };
    }
  }
  if (!spot) return [];
  const out: Piece[] = [];
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    out.push({ id: 'hay-bale', x: spot.x + Math.cos(a) * 2.6, z: spot.z + Math.sin(a) * 2.6, yaw: a + Math.PI / 2 });
  }
  return out;
}

let planned: Piece[] | null = null;

/** Every prefab of the west country, in world coordinates. Pure and deterministic. */
const BOUNDARY = new Set(['hedgerow', 'dry-stone-wall']);
/** Scatter bushes a run would otherwise wall in (found by flora/world.test.ts THE GUARD). */
const RUN_GAPS: readonly (readonly [number, number])[] = [[-1374.8, -371.1]];

export function planWestCountry(): Piece[] {
  if (planned) return planned;
  const out: Piece[] = [];
  RUNS.forEach((r, i) => out.push(...planRun(r, i)));
  COPSES.forEach((c, i) => out.push(...planCopse(c, i)));
  // The lone oak, with a bench three metres north of the trunk, back to the trunk, looking north to the vineyard hill.
  out.push({ id: 'giant-oak', x: LONE_OAK.x, z: LONE_OAK.z, yaw: 1.1, scale: 5.5 });
  out.push({ id: 'park-bench', x: LONE_OAK.x, z: LONE_OAK.z - 3.2, yaw: Math.PI, solid: true });
  out.push({ id: 'wildflower-patch', x: LONE_OAK.x + 4.5, z: LONE_OAK.z - 2, yaw: 0.6, scale: 1.4 });
  out.push({ id: 'wildflower-patch', x: LONE_OAK.x - 5, z: LONE_OAK.z - 4.5, yaw: 2.1, scale: 1.2 });
  out.push(...planPond());
  out.push(...planHayRing(out));
  // A copse bush or tree that a hedge or wall runs through would stand inside the run's collider: drop it.
  const walls = out.filter((p) => BOUNDARY.has(p.id));
  const clearOfRuns = (p: Piece): boolean =>
    BOUNDARY.has(p.id) || !walls.some((w) => Math.abs(w.x - p.x) < 3 && Math.abs(w.z - p.z) < 3);
  // Where a run meets an old bush of the estate scatter (biomes.ts, a mowable plant), the wall stops and lets it be:
  // flora's guard forbids a collider over a mowable plant.
  const bushGap = (p: Piece): boolean => BOUNDARY.has(p.id) && RUN_GAPS.some(([gx, gz]) => Math.hypot(p.x - gx, p.z - gz) < 2.6);
  // W4-21: the copse trees and the lone oak get a height by position hash (the filter above ran on the authored pieces; nothing moves).
  planned = out.filter((p) => westAllowed(p.x, p.z) && clearOfRuns(p) && !bushGap(p)).map((p) => varyHandTree('west-country', p));
  return planned;
}

let margins: GrassClump[] | null = null;

/** Unmown-style long grass (0.6-1.2 m) in a 2-4 m strip on both sides of every hedge and wall, thicker the further west. Pure. */
export function planWestMargins(): GrassClump[] {
  if (margins) return margins;
  const rnd = seeded(0x6ea5);
  const out: GrassClump[] = [];
  for (const p of planWestCountry()) {
    if (!BOUNDARY.has(p.id)) continue;
    const yaw = p.yaw ?? 0;
    const tx = Math.cos(yaw), tz = -Math.sin(yaw), nx = Math.sin(yaw), nz = Math.cos(yaw);
    const west = Math.max(0, Math.min(1, (-1000 - p.x) / 380));
    const density = 0.12 + 0.34 * west;   // clumps per m2
    const half = p.id === 'hedgerow' ? 0.65 : 0.45;
    for (const side of [-1, 1]) {
      const w = 2 + 2 * (0.5 + 0.5 * Math.sin(p.x / 11 + p.z / 7 + side * 2));
      const count = Math.round(STEP * w * density + rnd() - 0.5);
      for (let c = 0; c < count; c++) {
        const u = (rnd() - 0.5) * STEP, d = half + 0.25 + rnd() * w;
        const x = p.x + tx * u + nx * d * side, z = p.z + tz * u + nz * d * side;
        if (!fieldAllowed(x, z, 1) || Math.hypot(x - POND.x, z - POND.z) < POND.r * 1.5) continue;
        const k = rnd();
        out.push({ x, z, yaw: rnd() * 6.28, h: 0.6 + rnd() * 0.6, kind: k < 0.5 ? 0 : k < 0.9 ? 1 : 2 });
      }
    }
  }
  // Wildflowers sit in the margins too (a patch every few runs), denser to the west.
  margins = out;
  return out;
}

/** The wildflower patches that go with the margins (separate so the pieces plan stays one list). */
function planMarginFlowers(): Piece[] {
  const rnd = seeded(0x41f0);
  const out: Piece[] = [];
  for (const p of planWestCountry()) {
    if (!BOUNDARY.has(p.id)) continue;
    const west = Math.max(0, Math.min(1, (-1000 - p.x) / 380));
    if (rnd() > 0.05 + 0.2 * west) continue;
    const yaw = p.yaw ?? 0;
    const side = rnd() < 0.5 ? -1 : 1, d = 1.6 + rnd() * 1.6;
    const x = p.x + Math.sin(yaw) * d * side, z = p.z + Math.cos(yaw) * d * side;
    if (fieldAllowed(x, z, 1)) out.push({ id: 'wildflower-patch', x, z, yaw: rnd() * 6.28, scale: 1 + rnd() * 0.8 });
  }
  return out;
}

// ---- Building ---------------------------------------------------------------------------------------------------------

/** A boundary run's thin collider, a copse tree's trunk, the oak's trunk. Stiles and gates are walked through. */
function colliderOf(p: Piece): Box | null {
  const s = p.scale ?? 1, yaw = p.yaw ?? 0;
  const y = heightAt(p.x, p.z);
  if (p.id === 'hedgerow' || p.id === 'dry-stone-wall') {
    const th = p.id === 'hedgerow' ? 0.5 : 0.3, hl = 2 * s;
    const c = Math.abs(Math.cos(yaw)), sn = Math.abs(Math.sin(yaw));
    const ex = c * hl + sn * th, ez = sn * hl + c * th;
    return { minX: p.x - ex, maxX: p.x + ex, minZ: p.z - ez, maxZ: p.z + ez, h: y + (p.id === 'hedgerow' ? 1.3 : 1.0) * s };
  }
  if (p.id === 'broadleaf-tree' || p.id === 'giant-oak') {
    const t = p.id === 'giant-oak' ? 0.225 * s : 0.3;
    return { minX: p.x - t, maxX: p.x + t, minZ: p.z - t, maxZ: p.z + t, h: y + (p.id === 'giant-oak' ? 2.5 : 0.75) * s };
  }
  return null;
}

/** The pond: a mud margin and a water disc, both following the ground, each on its own draw layer. */
function buildPond(scene: THREE.Scene): void {
  const SEG = 36;
  const disc = (scale: number, lift: number, rings: number): THREE.BufferGeometry => {
    const pos: number[] = [];
    const idx: number[] = [];
    const vert = (a: number, k: number): number => {
      const x = POND.x + Math.cos(a) * pondRadius(a, scale) * k, z = POND.z + Math.sin(a) * pondRadius(a, scale) * k;
      pos.push(x, heightAt(x, z) + lift, z);
      return pos.length / 3 - 1;
    };
    const centre = pos.length / 3;
    pos.push(POND.x, heightAt(POND.x, POND.z) + lift, POND.z);
    let prev: number[] = [];
    for (let r = 1; r <= rings; r++) {
      const row: number[] = [];
      for (let s = 0; s < SEG; s++) row.push(vert((s / SEG) * Math.PI * 2, r / rings));
      for (let s = 0; s < SEG; s++) {
        const a = row[s], b = row[(s + 1) % SEG];
        if (r === 1) idx.push(centre, b, a);
        else { const pa = prev[s], pb = prev[(s + 1) % SEG]; idx.push(pa, pb, a, pb, b, a); }
      }
      prev = row;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  const group = new THREE.Group();
  group.name = 'west-deer-pond';
  const mudMat = flatLayer(new THREE.MeshStandardMaterial({ color: 0x6a5836, roughness: 1, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }), LAYER.tint);
  const mud = new THREE.Mesh(disc(1.25, 0.08, 2), mudMat);
  mud.name = 'west-pond-mud';
  mud.renderOrder = 1;
  mud.receiveShadow = true;
  const waterMat = flatLayer(new THREE.MeshStandardMaterial({ color: 0x4f8fa8, roughness: 0.18, metalness: 0.1, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }), LAYER.area);
  const water = new THREE.Mesh(disc(1, 0.14, 3), waterMat);
  water.name = 'west-pond-water';
  water.renderOrder = 2;
  water.receiveShadow = true;
  group.add(mud, water);
  scene.add(group);
}

/** Static dressing and colliders for the west fringe. Runs once from country/index.ts buildCountryside. */
export function buildWestCountry(scene: THREE.Scene, boxes: Box[]): void {
  const keep: Piece[] = [];
  const existing = boxes.slice();
  for (const p of [...planWestCountry(), ...planMarginFlowers()]) {
    const b = colliderOf(p);
    if (b) {
      if (!clearOfBoxes(b, existing, 0.2)) continue;
      boxes.push(b);
    }
    keep.push(p);
  }
  // A fallen log is solid along its length (the automatic pass leaves one that a neighbour's collider half covers).
  for (const p of keep) {
    if (p.id === 'fallen-log') boxes.push(...propColliders({ id: p.id, x: p.x, y: heightAt(p.x, p.z), z: p.z, yaw: p.yaw ?? 0, scale: p.scale ?? 1 }));
  }
  placePieces(scene, boxes, keep, 'west-country');
  buildGrassField(scene, planWestMargins(), 'west-margins');
  buildPond(scene);
}
