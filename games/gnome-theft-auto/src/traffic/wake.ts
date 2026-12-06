// Boat wakes (Wild World Epic 4): soft foam stretches trailing behind moving boats. A fixed pool, no allocation per frame.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import { WATER } from '../config';
import { waterAt } from '../terrain/terrain';
import { waveSurfaceOffset } from '../water/waves';
import type { Vehicle } from '../types';

export interface Wakes {
  /** Spawn and fade foam behind every moving boat in `vehicles` (local and remote). */
  update(dt: number, vehicles: readonly Vehicle[]): void;
}

const POOL = 160;
const LIFE = 1.6;
const SPAWN_EVERY = 0.06;
const DRIFT = 0.8;
const SIZE_FROM = 0.6;
const SIZE_TO = 2.6;
/** A quad is this many times longer along the boat's heading than across it. */
const LENGTH_RATIO = 1.6;
const OPACITY = 0.55;
const MIN_SPEED = 2;
/** Seconds over which a quad eases in from nothing (no pop). */
const EASE_IN = 0.12;
/** Max random yaw (radians) per pool slot, so the ribbon edge is not a regular saw. */
const YAW_JITTER = 0.25;
const TEX = 64;

/** Small seeded PRNG (mulberry32), so the texture and jitter are the same every run. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Opacity of one wake quad at `age` seconds: eases in over EASE_IN, then fades out with (1 - t)^1.5. */
export function wakeAlpha(age: number): number {
  if (age <= 0 || age >= LIFE) return 0;
  const r = Math.min(1, age / EASE_IN);
  const ease = r * r * (3 - 2 * r);
  const t = age / LIFE;
  return OPACITY * ease * Math.pow(1 - t, 1.5);
}

let foamTex: THREE.CanvasTexture | null | undefined;

/** Soft foam dot: a radial gradient with clear edges and a few brighter flecks. Lazily made; null without a document. */
function foamTexture(): THREE.CanvasTexture | null {
  if (foamTex !== undefined) return foamTex;
  if (typeof document === 'undefined') {
    foamTex = null;
    return foamTex;
  }
  const canvas = document.createElement('canvas');
  canvas.width = TEX;
  canvas.height = TEX;
  const g = canvas.getContext('2d');
  if (!g) {
    foamTex = null;
    return foamTex;
  }
  const c = TEX / 2;
  const grad = g.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, 'rgba(255,255,255,0.85)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.45)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, TEX, TEX);
  const rnd = mulberry32(7);
  const flecks = 10 + Math.floor(rnd() * 5);
  for (let i = 0; i < flecks; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * c * 0.6;
    const r = 1.5 + rnd() * 1.5;
    g.fillStyle = `rgba(255,255,255,${(0.15 + rnd() * 0.15).toFixed(2)})`;
    g.beginPath();
    g.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, r, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  foamTex = tex;
  return foamTex;
}

interface Quad {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  /** Drift direction: +1 to the boat's right, -1 to its left. */
  side: number;
  /** Unit vector of the drift (world XZ). */
  dx: number;
  dz: number;
  /** The still water level under it (surface minus the wave when it was laid). */
  baseY: number;
  /** Fixed yaw offset for this pool slot (radians). */
  yawJitter: number;
}

export function createWakes(scene: THREE.Scene): Wakes {
  const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const base = flatLayer(
    new THREE.MeshBasicMaterial({
      color: WATER.foam,
      map: foamTexture(),
      transparent: true,
      opacity: 0,
      depthWrite: false,
    }),
    LAYER.marking,
  );
  const rng = mulberry32(31);
  const quads: Quad[] = [];
  for (let i = 0; i < POOL; i++) {
    const mat = base.clone();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.visible = false;
    scene.add(mesh);
    const yawJitter = (rng() * 2 - 1) * YAW_JITTER;
    quads.push({ mesh, mat, active: false, age: 0, side: 1, dx: 0, dz: 0, baseY: 0, yawJitter });
  }

  /** Time since each boat last spawned a pair of quads. */
  const timers = new WeakMap<Vehicle, number>();

  function acquire(): Quad {
    let oldest: Quad | null = null;
    for (const q of quads) {
      if (!q.active) return q;
      if (!oldest || q.age > oldest.age) oldest = q;
    }
    return oldest as Quad; // pool full: recycle the oldest
  }

  function spawn(v: Vehicle, side: number, surface: number): void {
    const r = v.spec.radius;
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    const rx = -Math.cos(v.yaw), rz = Math.sin(v.yaw);
    const q = acquire();
    q.active = true;
    q.age = 0;
    q.side = side;
    q.dx = rx * side;
    q.dz = rz * side;
    q.mesh.position.set(
      v.x - fx * r * 0.8 + rx * side * r * 0.3,
      surface + 0.02,
      v.z - fz * r * 0.8 + rz * side * r * 0.3,
    );
    q.baseY = surface - waveSurfaceOffset(q.mesh.position.x, q.mesh.position.z);
    q.mesh.rotation.y = v.yaw + q.yawJitter;
    q.mat.opacity = 0;
    q.mesh.visible = true;
  }

  return {
    update(dt, vehicles) {
      for (const v of vehicles) {
        if (!v.spec.boat || v.exploded || Math.abs(v.speed) <= MIN_SPEED) continue;
        const t = (timers.get(v) ?? 0) + dt;
        if (t < SPAWN_EVERY) {
          timers.set(v, t);
          continue;
        }
        timers.set(v, 0);
        const w = waterAt(v.x, v.z);
        if (!w) continue;
        spawn(v, 1, w.surface);
        spawn(v, -1, w.surface);
      }

      for (const q of quads) {
        if (!q.active) continue;
        q.age += dt;
        if (q.age >= LIFE) {
          q.active = false;
          q.mesh.visible = false;
          continue;
        }
        const t = q.age / LIFE;
        q.mesh.position.x += q.dx * DRIFT * dt;
        q.mesh.position.z += q.dz * DRIFT * dt;
        // Ride the waves (waves.ts): the still level it was laid on plus the wave here now; no allocation.
        q.mesh.position.y = q.baseY + waveSurfaceOffset(q.mesh.position.x, q.mesh.position.z) + 0.04;
        const size = SIZE_FROM + (SIZE_TO - SIZE_FROM) * t;
        q.mesh.scale.set(size, 1, size * LENGTH_RATIO);
        q.mat.opacity = wakeAlpha(q.age);
      }
    },
  };
}
