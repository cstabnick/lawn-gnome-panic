// Pardonlin's moving life (E30): pigeons on the squares, swans on the Thymes, Continentals strolling and cycling the
// footpaths. app.ts creates it once and updates it every frame with the player's position.
import type * as THREE from 'three';
import type { GnomeLook, GnomeModel } from '@lawn/gnome';
import { buildPrefab, buildStaticPrefabs } from '@lawn/prefabs';
import { gnomeState, makeGnome } from '../npc/gnomes';
import { heightAt, waterAt } from '../terrain/terrain';
import { animStride, newAnimClock, stepAnimClock, type AnimClock } from '../npc/animStride';
import { ROUNDABOUTS } from '../traffic/roundabouts';
import { BRIDGE_KEEP, thymesDist, townRoads } from './groundPlan';
import { pathPoints } from './layout';
import { createQueueCrowds } from './queues';
import { stepPardonlinNight } from './nightGlow';

export interface PardonlinLife {
  /** px, pz: the player (1e6 during a cutscene's hide). night: 0 day .. 1 night. */
  update(dt: number, px: number, pz: number, night: number): void;
}

export const PIGEON_SPOTS: readonly { x: number; z: number; n: number }[] = [
  { x: -1510, z: -240, n: 12 }, // the Grand Platz
  { x: -1520, z: -340, n: 8 }, // the Bean Tower garden
  { x: -1522, z: 180, n: 8 }, // Teacup Row
  { x: -1733, z: 150, n: 10 }, // the Beetle Market
  { x: -1500, z: 1030, n: 8 }, // Basin Quay
];

/** A flock flushes when the player comes this close (m) to any of its birds. */
const FLUSH_RANGE = 4;
/** Flight speed (m/s) for flushing and landing. */
const FLY_SPEED = 6;
/** How far out (m) a flushed bird heads, away from the player. */
const FLUSH_DIST = 10;
/** Night (0..1) above which flocks roost, hidden. */
const ROOST_NIGHT = 0.6;
/** Beyond this distance (m) from the town centre the whole of life is hidden and skipped. */
const FAR_DIST = 600;
const TOWN_CENTRE = { x: -1600, z: 100 };
/** Swans glide at this speed (m/s) between these z values along the Thymes. */
const SWAN_SPEED = 0.6;
const SWAN_Z = { lo: -500, hi: 500 };
const CYCLE_SPEED = 4;

const CONTINENTAL_LOOKS: readonly Partial<GnomeLook>[] = [
  { hat: 0x1f2a44, shirt: 0xf5efe4, skin: 0xf1c27d },
  { hat: 0x7a1f2b, shirt: 0x1f4f8f, skin: 0xe0ac69 },
  { hat: 0x2e4a2e, shirt: 0xf5efe4, skin: 0x8d5524 },
  { hat: 0x1f2a44, shirt: 0x1f4f8f, skin: 0xc68642 },
  { hat: 0x7a1f2b, shirt: 0xf5efe4, skin: 0xffdbac },
  { hat: 0x2e4a2e, shirt: 0x1f4f8f, skin: 0x5c3a21 },
];

const BASE_LOOK: GnomeLook = {
  hat: 0x1f2a44,
  shirt: 0xf5efe4,
  pants: 0x2c3e50,
  skin: 0xf1c27d,
  boots: 0x222222,
  beard: null,
  hair: null,
  freckles: false,
  dress: false,
  glasses: false,
  bowlCut: null,
};

/** Seeded PRNG (mulberry32): the same town every build, no Math.random. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Point3 { x: number; y: number; z: number }

/**
 * The point a flushed pigeon heads for: FLUSH_DIST metres from the bird, directly away from the player, at `height`.
 * A bird exactly on the player heads off along +x.
 */
export function flushTarget(bx: number, bz: number, px: number, pz: number, height: number): Point3 {
  let dx = bx - px;
  let dz = bz - pz;
  const d = Math.hypot(dx, dz);
  if (d < 1e-6) {
    dx = 1;
    dz = 0;
  } else {
    dx /= d;
    dz /= d;
  }
  return { x: bx + dx * FLUSH_DIST, y: height, z: bz + dz * FLUSH_DIST };
}

// ---- Paths ----

interface Poly { pts: { x: number; z: number }[]; cum: number[]; len: number }

/** Drops repeated points and measures the arc length, so every segment has a direction. */
function makePoly(points: readonly { x: number; z: number }[]): Poly {
  const pts: { x: number; z: number }[] = [];
  for (const p of points) {
    const last = pts[pts.length - 1];
    if (!last || last.x !== p.x || last.z !== p.z) pts.push({ x: p.x, z: p.z });
  }
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
  return { pts, cum, len: cum[cum.length - 1] ?? 0 };
}

/** The part of a polyline between z = lo and z = hi (segments cut at the limits), in order. */
function clipZ(pts: [number, number][], lo: number, hi: number): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    if (az === bz) {
      if (az >= lo && az <= hi) out.push({ x: ax, z: az }, { x: bx, z: bz });
      continue;
    }
    const t0 = (lo - az) / (bz - az);
    const t1 = (hi - az) / (bz - az);
    const tmin = Math.max(0, Math.min(t0, t1));
    const tmax = Math.min(1, Math.max(t0, t1));
    if (tmin > tmax) continue;
    out.push({ x: ax + (bx - ax) * tmin, z: az + (bz - az) * tmin }, { x: ax + (bx - ax) * tmax, z: az + (bz - az) * tmax });
  }
  return out.length >= 2 ? out : pts.map(([x, z]) => ({ x, z }));
}

/** Position and unit direction at arc length s along a polyline (clamped to its ends). */
function pointAt(p: Poly, s: number): { x: number; z: number; tx: number; tz: number } {
  const t = Math.max(0, Math.min(p.len, s));
  let i = 0;
  while (i < p.pts.length - 2 && p.cum[i + 1] < t) i++;
  const seg = p.cum[i + 1] - p.cum[i];
  const f = seg > 0 ? (t - p.cum[i]) / seg : 0;
  const a = p.pts[i];
  const b = p.pts[i + 1] ?? a;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const d = Math.hypot(dx, dz) || 1;
  return { x: a.x + dx * f, z: a.z + dz * f, tx: dx / d, tz: dz / d };
}

/** A walker or swimmer on a polyline: goes end to end and back. */
interface Mover { poly: Poly; s: number; dir: 1 | -1; speed: number }

function advance(m: Mover, dt: number): void {
  m.s += m.dir * m.speed * dt;
  if (m.s >= m.poly.len) {
    m.s = m.poly.len;
    m.dir = -1;
  } else if (m.s <= 0) {
    m.s = 0;
    m.dir = 1;
  }
}

// ---- Cycle routes (FX10) ----

type Pt = { x: number; z: number };

/** Cycle path: this far (m) from a road's centre line, on the right of the way of travel (the pavement edge). */
export const CYCLE_OFFSET = 4.3;
/** Cyclists round the Hatwheel at this radius (m), on the paved outside of the ring. */
export const RING_RIDE_R = 24.3;
/** Strollers walk this far (m) from a road's centre line (the pavement). */
const PAVEMENT_OFFSET = 5.5;
/** Everything farther than this (m) from the player is hidden and not posed. */
const NEAR_DIST = 120;
/** How much of each street (m, measured from the ring) a ride uses. */
const SPOKE_LEN = 150;

/**
 * A polyline moved sideways by `off` metres: positive to the right of the way of travel (seen from above, +z down the
 * screen), each vertex pushed along the mean of its two segment normals so corners stay joined.
 */
export function offsetPolyline(pts: readonly Pt[], off: number): Pt[] {
  const out: Pt[] = [];
  const normal = (a: Pt, b: Pt): Pt => {
    const dx = b.x - a.x, dz = b.z - a.z;
    const d = Math.hypot(dx, dz) || 1;
    return { x: -dz / d, z: dx / d };
  };
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[Math.min(pts.length - 1, i + 1)];
    const n1 = i > 0 ? normal(a, b) : normal(b, c);
    const n2 = i < pts.length - 1 ? normal(b, c) : n1;
    let nx = n1.x + n2.x, nz = n1.z + n2.z;
    const d = Math.hypot(nx, nz);
    if (d < 1e-6) { nx = n1.x; nz = n1.z; } else { nx /= d; nz /= d; }
    // Limit the mitre so a sharp bend does not fling the vertex out.
    const k = Math.min(1.6, 1 / Math.max(0.6, nx * n1.x + nz * n1.z));
    out.push({ x: b.x + nx * off * k, z: b.z + nz * off * k });
  }
  return out;
}

/** Angle on a ring, anticlockwise seen from above with north (-z) up: the way traffic goes round the Hatwheel. */
export function ringAngle(c: Pt, p: Pt): number {
  return Math.atan2(-(p.z - c.z), p.x - c.x);
}

export function ringPoint(c: Pt, r: number, angle: number): Pt {
  return { x: c.x + Math.cos(angle) * r, z: c.z - Math.sin(angle) * r };
}

/**
 * The angle (radians, > 0) a cyclist travels round a ring from where it joins to where it leaves, going round `laps`
 * times (1..3): the way round from entry to exit (at least a quarter turn) plus a whole turn for every lap after the first.
 */
export function ringArc(entry: number, exit: number, laps: number): number {
  const TAU = Math.PI * 2;
  let a = (((exit - entry) % TAU) + TAU) % TAU;
  if (a < Math.PI / 2) a += TAU;
  return a + TAU * (Math.max(1, Math.min(3, Math.round(laps))) - 1);
}

export interface Ride { pts: Pt[]; laps: number }

/**
 * One ride: in along `spokeIn` (a street, far end first, already on the cycle path), round the ring `laps` times,
 * out along `spokeOut` (first point next to the ring). The street ends are joined to the ring at RING_RIDE_R.
 */
export function buildRide(spokeIn: readonly Pt[], spokeOut: readonly Pt[], ring: { x: number; z: number }, laps: number, ringR = RING_RIDE_R): Ride {
  const entry = ringAngle(ring, spokeIn[spokeIn.length - 1]);
  const exit = ringAngle(ring, spokeOut[0]);
  const arc = ringArc(entry, exit, laps);
  const pts: Pt[] = [...spokeIn, ringPoint(ring, ringR, entry)];
  const steps = Math.max(2, Math.ceil(arc / (Math.PI / 12)));
  for (let i = 1; i < steps; i++) pts.push(ringPoint(ring, ringR, entry + (arc * i) / steps));
  pts.push(ringPoint(ring, ringR, entry + arc), ...spokeOut);
  return { pts, laps: Math.max(1, Math.min(3, Math.round(laps))) };
}

/**
 * The streets that run into a ring, as cycle-path spokes: for each road passing within `reach` of the ring's centre,
 * its half(s) on each side of that point, cut where they come within RING_RIDE_R + 4 of the centre. `inbound` spokes run
 * far end first (on the right of travel towards the ring), `outbound` start next to the ring.
 */
export function ringSpokes(roads: readonly (readonly [number, number][])[], ring: { x: number; z: number }, reach = 30): { inbound: Pt[][]; outbound: Pt[][] } {
  const inbound: Pt[][] = [];
  const outbound: Pt[][] = [];
  const cut = RING_RIDE_R + 4;
  for (const road of roads) {
    const pts = road.map(([x, z]) => ({ x, z }));
    let k = 0, best = Infinity;
    pts.forEach((p, i) => {
      const d = Math.hypot(p.x - ring.x, p.z - ring.z);
      if (d < best) { best = d; k = i; }
    });
    if (best > reach) continue;
    const halves: Pt[][] = [];
    if (k > 0) halves.push(pts.slice(0, k + 1)); // far end ... ring
    if (k < pts.length - 1) halves.push(pts.slice(k)); // ring ... far end
    halves.forEach((half, hi) => {
      const towardRing = k > 0 && hi === 0; // this half is ordered far end -> ring
      const ordered = towardRing ? half : half.slice().reverse(); // far end first
      // Keep the last SPOKE_LEN metres, stop where the street comes within `cut` of the centre.
      let stop = ordered.length;
      for (let i = 0; i < ordered.length; i++) {
        if (Math.hypot(ordered[i].x - ring.x, ordered[i].z - ring.z) <= cut) { stop = i + 1; break; }
      }
      let trimmed = ordered.slice(0, stop);
      let len = 0, from = 0;
      for (let i = trimmed.length - 1; i > 0; i--) {
        len += Math.hypot(trimmed[i].x - trimmed[i - 1].x, trimmed[i].z - trimmed[i - 1].z);
        if (len >= SPOKE_LEN) { from = i - 1; break; }
      }
      trimmed = trimmed.slice(from);
      if (trimmed.length < 2) return;
      inbound.push(offsetPolyline(trimmed, CYCLE_OFFSET));
      // Outbound: the same street run away from the ring, on the right of that way of travel.
      outbound.push(offsetPolyline(trimmed.slice().reverse(), CYCLE_OFFSET));
    });
  }
  return { inbound, outbound };
}

/** Cyclists that ride the town's streets (not only the Hatwheel) on top of the ring riders. */
export const STREET_CYCLISTS = 40;
/** Cyclists that go in along a street, round the Hatwheel and out again. */
export const RING_CYCLISTS = 7;
/** Shortest piece of street (m) worth a ride. */
const MIN_ROUTE = 40;

/**
 * Where street cyclists ride: every Pardonlin road (not the roundabouts), both ways, on the right of travel at
 * CYCLE_OFFSET (the cycle lane at the pavement edge), cut where it would cross the Thymes (bridges are for cars) and
 * dropped when shorter than MIN_ROUTE.
 */
export function streetCycleRoutes(): Pt[][] {
  const out: Pt[][] = [];
  for (const road of townRoads()) {
    if (road.ring) continue;
    const base = road.points.map(([x, z]) => ({ x, z }));
    for (const pts of [base, base.slice().reverse()]) {
      const lane = offsetPolyline(pts, CYCLE_OFFSET);
      // Densify so the river cut falls close to the river, then split there.
      const dense: Pt[] = [];
      for (let i = 0; i + 1 < lane.length; i++) {
        const a = lane[i], b = lane[i + 1];
        const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 4));
        for (let k = 0; k < n; k++) dense.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n });
      }
      dense.push(lane[lane.length - 1]);
      let run: Pt[] = [];
      const flush = (): void => {
        if (run.length >= 2 && Math.hypot(run[run.length - 1].x - run[0].x, run[run.length - 1].z - run[0].z) >= MIN_ROUTE) out.push(run);
        run = [];
      };
      for (const p of dense) {
        if (thymesDist(p.x, p.z) < BRIDGE_KEEP) flush(); else run.push(p);
      }
      flush();
    }
  }
  return out;
}

/** A one-way rider: runs its route once; `done` when it has reached the end. */
interface Rider { poly: Poly; s: number; speed: number }

function advanceOnce(r: Rider, dt: number): boolean {
  r.s = Math.min(r.poly.len, r.s + r.speed * dt);
  return r.s >= r.poly.len;
}

// ---- Pigeons ----

type BirdMode = 'peck' | 'flush' | 'circle' | 'land';

interface Bird {
  obj: THREE.Group;
  rand: () => number;
  /** Where the bird sits now (world). */
  x: number;
  y: number;
  z: number;
  /** Its home offset from the spot it lands back at. */
  ox: number;
  oz: number;
  mode: BirdMode;
  heading: number;
  roll: number;
  /** Flush and landing target, and circle state. */
  tx: number;
  ty: number;
  tz: number;
  circleTime: number;
  ang: number;
  radius: number;
  height: number;
  /** Peck nod and shuffle timers. */
  nodIn: number;
  nodLeft: number;
  shuffleIn: number;
  walkLeft: number;
}

interface Flock {
  spot: { x: number; z: number; n: number };
  birds: Bird[];
  roost: boolean;
}

/** A pigeon's offset from its spot: within 4.8 m. */
function landingOffset(rand: () => number): { ox: number; oz: number } {
  const a = rand() * Math.PI * 2;
  const r = 4.8 * Math.sqrt(rand());
  return { ox: Math.cos(a) * r, oz: Math.sin(a) * r };
}

function buildFlock(scene: THREE.Scene, spot: { x: number; z: number; n: number }, index: number): Flock {
  const birds: Bird[] = [];
  for (let i = 0; i < spot.n; i++) {
    const rand = seededRandom(index * 1000 + i + 1);
    const { ox, oz } = landingOffset(rand);
    const x = spot.x + ox;
    const z = spot.z + oz;
    const obj = buildPrefab('bird-pigeon', { lights: false });
    obj.position.set(x, heightAt(x, z), z);
    scene.add(obj);
    birds.push({
      obj, rand, x, y: heightAt(x, z), z, ox, oz,
      mode: 'peck', heading: rand() * Math.PI * 2, roll: 0,
      tx: x, ty: 0, tz: z, circleTime: 0, ang: 0, radius: 6, height: 0,
      nodIn: 1 + rand() * 2, nodLeft: 0, shuffleIn: 4 + rand() * 4, walkLeft: 0,
    });
  }
  return { spot, birds, roost: false };
}

function flyTowards(b: Bird, tx: number, ty: number, tz: number, dt: number): number {
  const dx = tx - b.x;
  const dy = ty - b.y;
  const dz = tz - b.z;
  const d = Math.hypot(dx, dy, dz);
  const step = Math.min(d, FLY_SPEED * dt);
  if (d > 1e-6) {
    b.x += (dx / d) * step;
    b.y += (dy / d) * step;
    b.z += (dz / d) * step;
    b.heading = Math.atan2(dx, dz);
  }
  return d;
}

function updateBird(b: Bird, flock: Flock, dt: number, time: number): void {
  const { spot } = flock;
  if (b.mode === 'peck') {
    const ground = heightAt(b.x, b.z);
    b.y = ground;
    // Shuffle: a 0.3 m step at 0.4 m/s, now and then, staying within 5 m of its landing offset.
    if (b.walkLeft > 0) {
      const step = Math.min(b.walkLeft, 0.4 * dt);
      b.x += Math.sin(b.heading) * step;
      b.z += Math.cos(b.heading) * step;
      b.walkLeft -= step;
      const hx = spot.x + b.ox - b.x;
      const hz = spot.z + b.oz - b.z;
      if (Math.hypot(hx, hz) > 5) b.heading = Math.atan2(hx, hz);
    } else {
      b.shuffleIn -= dt;
      if (b.shuffleIn <= 0) {
        b.shuffleIn = 4 + b.rand() * 4;
        b.walkLeft = 0.3;
        b.heading = b.rand() * Math.PI * 2;
      }
    }
    // Peck: a 0.15 s nod every 1-3 s.
    if (b.nodLeft > 0) b.nodLeft -= dt;
    else {
      b.nodIn -= dt;
      if (b.nodIn <= 0) {
        b.nodLeft = 0.15;
        b.nodIn = 1 + b.rand() * 2;
      }
    }
    b.roll = 0;
    b.obj.position.set(b.x, ground, b.z);
    b.obj.rotation.set(b.nodLeft > 0 ? 0.3 : 0, b.heading, 0);
    return;
  }
  if (b.mode === 'flush') {
    if (flyTowards(b, b.tx, b.ty, b.tz, dt) < 0.3) {
      b.mode = 'circle';
      b.circleTime = 6 + b.rand() * 4;
      b.ang = Math.atan2(b.z - spot.z, b.x - spot.x);
      b.radius = Math.max(6, Math.hypot(b.x - spot.x, b.z - spot.z));
      b.height = b.ty;
    }
  } else if (b.mode === 'circle') {
    // One lap of the spot at its height, 1 rad/s.
    b.ang += dt;
    b.circleTime -= dt;
    b.x = spot.x + Math.cos(b.ang) * b.radius;
    b.z = spot.z + Math.sin(b.ang) * b.radius;
    b.y = b.height;
    b.heading = Math.atan2(-Math.sin(b.ang), Math.cos(b.ang));
    if (b.circleTime <= 0) {
      const { ox, oz } = landingOffset(b.rand);
      b.ox = ox;
      b.oz = oz;
      b.tx = spot.x + ox;
      b.tz = spot.z + oz;
      b.ty = heightAt(b.tx, b.tz);
      b.mode = 'land';
    }
  } else {
    if (flyTowards(b, b.tx, b.ty, b.tz, dt) < 0.1) {
      b.mode = 'peck';
      b.y = b.ty;
      b.heading = b.rand() * Math.PI * 2;
      b.nodIn = 1 + b.rand() * 2;
      b.shuffleIn = 4 + b.rand() * 4;
    }
  }
  // Wings: a quick roll wobble while airborne.
  b.roll = Math.sin(time * 22 + b.ox) * 0.3;
  b.obj.position.set(b.x, b.y, b.z);
  b.obj.rotation.set(0, b.heading, b.roll);
}

// ---- Life ----

interface Stroller {
  gnome: GnomeModel;
  clock: AnimClock;
  mover: Mover;
  speed: number;
  /** Metres to the side of the path (a pair walks side by side). */
  lateral: number;
}

interface Cyclist {
  gnome: GnomeModel;
  clock: AnimClock;
  bike: THREE.Group;
  rand: () => number;
  rider: Rider | null;
  /** Rides the streets (streetCycleRoutes) instead of the Hatwheel. */
  street: boolean;
  /** Seconds before the next ride starts. */
  wait: number;
  laps: number;
}

export interface PardonlinLifeOptions {
  /** The world clock's phase (atmosphere.ts; clock.ts turns it into hours). Default: always noon. */
  phase?: () => number;
}

export function createPardonlinLife(scene: THREE.Scene, opts: PardonlinLifeOptions = {}): PardonlinLife {
  const flocks = PIGEON_SPOTS.map((spot, i) => buildFlock(scene, spot, i));

  const swanPoly = makePoly(clipZ(pathPoints('thymes'), SWAN_Z.lo, SWAN_Z.hi));
  const swans = [0, 1, 2, 3].map((i) => {
    const obj = buildPrefab('bird-swan', { lights: false });
    scene.add(obj);
    return {
      obj,
      mover: { poly: swanPoly, s: (swanPoly.len * (i + 0.5)) / 4, dir: (i % 2 === 0 ? 1 : -1) as 1 | -1, speed: SWAN_SPEED },
      phase: i * 1.7,
    };
  });

  const lookOf = (i: number): GnomeLook => ({ ...BASE_LOOK, ...CONTINENTAL_LOOKS[i % CONTINENTAL_LOOKS.length] });
  const poly = (pts: readonly (readonly [number, number])[]): Poly => makePoly(pts.map(([x, z]) => ({ x, z })));

  // Strollers: the two riverside walks, then the Rue Haute pavements, the Rue Ouest and the cobbled lanes (some in pairs).
  const strollers: Stroller[] = [];
  const addStroller = (p: Poly, i: number, lateral = 0, like?: Stroller): Stroller => {
    const rand = seededRandom(5000 + i);
    const speed = 0.9 + rand() * 0.4;
    const s: Stroller = {
      gnome: makeGnome(scene, lookOf(i)),
      clock: newAnimClock(i),
      mover: like ? { ...like.mover } : { poly: p, s: p.len * rand(), dir: rand() < 0.5 ? 1 : -1, speed },
      speed: like ? like.speed : speed,
      lateral,
    };
    strollers.push(s);
    return s;
  };
  const sideWalk = (id: string, off: number, lo: number, hi: number): Poly => makePoly(offsetPolyline(clipZ(pathPoints(id), lo, hi), off));
  const riverWalks = ['trail/thymes-walk', 'trail/rive-gauche'].map((id) => poly(pathPoints(id)));
  for (let i = 0; i < 6; i++) addStroller(riverWalks[i % 2], i);
  const streetWalks: { path: Poly; pair: boolean }[] = [
    { path: sideWalk('pl-rue-haute', PAVEMENT_OFFSET, -400, -60), pair: true },
    { path: sideWalk('pl-rue-haute', -PAVEMENT_OFFSET, -400, -60), pair: false },
    { path: sideWalk('pl-rue-haute', PAVEMENT_OFFSET, -400, -60), pair: false },
    { path: sideWalk('pl-rue-haute', -PAVEMENT_OFFSET, -400, -60), pair: false },
    { path: sideWalk('pl-rue-ouest', PAVEMENT_OFFSET, -250, 150), pair: true },
    { path: sideWalk('pl-rue-ouest', -PAVEMENT_OFFSET, -250, 150), pair: false },
    { path: poly(pathPoints('trail/pl-tasse')), pair: true },
    ...['trail/pl-scarabees', 'trail/pl-violons', 'trail/pl-pas-perdus', 'trail/pl-chat-qui-passe', 'trail/pl-bouchons'].map((id) => ({ path: poly(pathPoints(id)), pair: false })),
  ];
  let si = 6;
  for (const w of streetWalks) {
    const first = addStroller(w.path, si++);
    // A pair: the partner keeps step with the first, a metre to the side.
    if (w.pair) addStroller(w.path, si++, 0.95, first);
  }

  // Cyclists: in along a street to the Hatwheel, round it 1-3 times, out along another street.
  const ring = ROUNDABOUTS.find((r) => r.id === 'roundabout/hatwheel') ?? { x: -1555, z: -30 };
  const spokes = ringSpokes(
    ['pl-rue-haute', 'pl-rue-a', 'pl-rue-b', 'pl-boulevard', 'pl-rue-ouest', 'pl-avenue-ne', 'pl-avenue-se', 'pl-grand-route'].flatMap((id) => {
      try { return [pathPoints(id)]; } catch { return []; }
    }),
    ring,
  );
  const bikeBake = buildStaticPrefabs([{ id: 'push-mower-bike', x: 0, z: 0 }], { lights: false });
  const startRide = (c: Cyclist): void => {
    if (spokes.inbound.length === 0) return;
    const ins = Math.floor(c.rand() * spokes.inbound.length);
    let outs = Math.floor(c.rand() * spokes.outbound.length);
    if (outs === ins && spokes.outbound.length > 1) outs = (outs + 1) % spokes.outbound.length;
    c.laps = 1 + Math.floor(c.rand() * 3);
    const ride = buildRide(spokes.inbound[ins], spokes.outbound[outs], ring, c.laps);
    c.rider = { poly: makePoly(ride.pts), s: 0, speed: CYCLE_SPEED * (0.9 + c.rand() * 0.25) };
  };
  const routes = streetCycleRoutes();
  const startStreet = (c: Cyclist): void => {
    if (routes.length === 0) return;
    const route = routes[Math.floor(c.rand() * routes.length)];
    c.rider = { poly: makePoly(route), s: 0, speed: CYCLE_SPEED * (0.85 + c.rand() * 0.35) };
  };
  const cyclists: Cyclist[] = [];
  for (let i = 0; i < RING_CYCLISTS + STREET_CYCLISTS; i++) {
    const bike = bikeBake.clone();
    scene.add(bike);
    const c: Cyclist = {
      gnome: makeGnome(scene, lookOf(i + 3)), clock: newAnimClock(100 + i), bike, rand: seededRandom(7000 + i),
      rider: null, wait: 0, laps: 1, street: i >= RING_CYCLISTS,
    };
    if (c.street) startStreet(c); else startRide(c);
    // Stagger the first rides along the street so the ring is busy from the start.
    if (c.rider) c.rider.s = c.rider.poly.len * (0.1 + 0.5 * c.rand());
    cyclists.push(c);
  }

  // FX10: the baked queues (queues.ts), and the night glow of windows and lamps (nightGlow.ts).
  const queues = createQueueCrowds(scene, opts.phase ?? (() => 0.25));

  let farHidden = false;
  let elapsed = 0;

  return {
    update(dt: number, px: number, pz: number, night: number): void {
      // A cutscene keeps everything still.
      if (px >= 1e5) return;
      const far = Math.hypot(px - TOWN_CENTRE.x, pz - TOWN_CENTRE.z) > FAR_DIST;
      if (far) {
        if (!farHidden) {
          farHidden = true;
          for (const f of flocks) for (const b of f.birds) b.obj.visible = false;
          for (const s of swans) s.obj.visible = false;
          for (const s of strollers) {
            s.gnome.object.visible = false;
          }
          for (const c of cyclists) {
            c.gnome.object.visible = false;
            c.bike.visible = false;
          }
        }
        return;
      }
      farHidden = false;

      elapsed += dt;
      stepPardonlinNight(night, dt);
      queues.update(dt, px, pz);
      const t = elapsed;

      // Pigeons: flush when the player comes close, roost at night once settled.
      for (const f of flocks) {
        const settled = f.birds.every((b) => b.mode === 'peck');
        f.roost = settled && night > ROOST_NIGHT;
        if (f.roost) {
          for (const b of f.birds) b.obj.visible = false;
          continue;
        }
        if (settled) {
          const close = f.birds.some((b) => Math.hypot(b.x - px, b.z - pz) < FLUSH_RANGE);
          if (close) {
            for (const b of f.birds) {
              b.mode = 'flush';
              b.height = 8 + b.rand() * 6;
              const target = flushTarget(b.x, b.z, px, pz, b.height);
              b.tx = target.x;
              b.ty = target.y;
              b.tz = target.z;
            }
          }
        }
        for (const b of f.birds) {
          b.obj.visible = true;
          updateBird(b, f, dt, t);
        }
      }

      // Swans glide along the Thymes at the water surface, bobbing.
      for (const s of swans) {
        advance(s.mover, dt);
        const p = pointAt(s.mover.poly, s.mover.s);
        const surface = waterAt(p.x, p.z)?.surface ?? heightAt(p.x, p.z) + 0.05;
        const bob = Math.sin(t * 2 + s.phase) * 0.03;
        s.obj.position.set(p.x, surface + bob, p.z);
        s.obj.rotation.set(0, Math.atan2(p.tx * s.mover.dir, p.tz * s.mover.dir), 0);
        s.obj.visible = true;
      }

      // Strollers: pose is stepped on the animation LOD, movement every frame; nobody beyond NEAR_DIST is posed.
      for (const s of strollers) {
        advance(s.mover, dt);
        const p = pointAt(s.mover.poly, s.mover.s);
        const yaw = Math.atan2(p.tx * s.mover.dir, p.tz * s.mover.dir);
        const x = p.x + p.tz * s.lateral, z = p.z - p.tx * s.lateral;
        const dist = Math.hypot(x - px, z - pz);
        if (dist > NEAR_DIST) {
          s.gnome.object.visible = false;
          continue;
        }
        s.gnome.object.visible = true;
        const y = heightAt(x, z);
        const step = stepAnimClock(s.clock, dt, animStride(dist));
        if (step > 0) s.gnome.update(gnomeState(x, y, z, yaw, s.speed, false), step);
        else s.gnome.object.position.set(x, y, z);
      }

      // Cyclists: one-way rides (street, round the Hatwheel, street); a finished rider waits, then starts a new ride.
      for (const c of cyclists) {
        if (!c.rider) {
          c.gnome.object.visible = false;
          c.bike.visible = false;
          c.wait -= dt;
          if (c.wait <= 0) { if (c.street) startStreet(c); else startRide(c); }
          continue;
        }
        if (advanceOnce(c.rider, dt)) {
          c.rider = null;
          c.wait = 2 + c.rand() * 8;
          c.gnome.object.visible = false;
          c.bike.visible = false;
          continue;
        }
        const p = pointAt(c.rider.poly, c.rider.s);
        const yaw = Math.atan2(p.tx, p.tz);
        const dist = Math.hypot(p.x - px, p.z - pz);
        if (dist > NEAR_DIST) {
          c.gnome.object.visible = false;
          c.bike.visible = false;
          continue;
        }
        const ground = heightAt(p.x, p.z);
        c.bike.position.set(p.x, ground, p.z);
        c.bike.rotation.set(0, yaw, 0);
        c.bike.visible = true;
        c.gnome.object.visible = true;
        const step = stepAnimClock(c.clock, dt, animStride(dist));
        if (step > 0) c.gnome.update(gnomeState(p.x, ground + 0.55, p.z, yaw, c.rider.speed, true), step);
        else c.gnome.object.position.set(p.x, ground + 0.55, p.z);
      }
    },
  };
}
