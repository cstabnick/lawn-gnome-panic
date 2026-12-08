// Combat effects: weapon trails, impact bursts, finisher shockwaves, camera shake and hitstop.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import type { FxKind } from '../combat/types';

export interface CombatFx {
  /** Feed the weapon tip's world position every frame while a trail window is open (from/to colour 0xRRGGBB). */
  trail(x: number, y: number, z: number, color: number): void;
  /** Close the current trail (it fades out). */
  endTrail(): void;
  /** A burst where a blow lands; heavy = bigger, plus shake and hitstop. */
  impact(x: number, y: number, z: number, kind: FxKind, heavy: boolean): void;
  /** A brief red vignette-free shake for the player being hurt (amount 0..1). */
  hurt(amount: number): void;
  /** Advance effects by real dt (seconds). */
  update(dt: number): void;
  /** Camera offset in metres to add after the chase camera update this frame. */
  shake(): { x: number; y: number; z: number };
  /** Multiply the game dt by this (0.05 during hitstop, else 1). */
  timeScale(): number;
  dispose(): void;
}

const TRAIL_MAX = 24;
const TRAIL_WIDTH = 0.12;
const TRAIL_FADE_S = 0.15;
const PARTICLE_MAX = 64;
const GRAVITY = 9;
const RING_POOL = 4;
const RING_LIFE_S = 0.35;
const RING_SCALE_FROM = 0.3;
const RING_SCALE_TO = 3.2;
const TRAUMA_DECAY = 2.5;
const HEAVY_TRAUMA = 0.6;
const LIGHT_TRAUMA = 0.2;
const HITSTOP_S = 0.08;
const HITSTOP_SCALE = 0.05;
const SHAKE_MAX_M = 0.12;

const COLOR_SLASH = 0xfff2a8;
const COLOR_DUST = 0x8b6b43;
const COLOR_SPARK = 0xff8a2a;
const COLOR_MOTE = 0xd8f5b8;
const COLOR_RING_DUST = 0xc9a46a;
const COLOR_RING_GREEN = 0x9be07a;

/** Small deterministic PRNG (mulberry32), so effects are repeatable in tests. */
function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createCombatFx(scene: THREE.Scene): CombatFx {
  const rand = makeRng(0x9e3779b9);

  // ---- Weapon trail: one reused ribbon, newest point first ----
  const trailP = new Float64Array(TRAIL_MAX * 3);
  let trailCount = 0;
  let trailOpen = false;
  let fadeT = -1; // seconds since endTrail, or -1 when not fading
  const ribbonPos = new Float32Array(TRAIL_MAX * 2 * 3);
  const ribbonGeom = new THREE.BufferGeometry();
  const ribbonAttr = new THREE.BufferAttribute(ribbonPos, 3);
  ribbonAttr.setUsage(THREE.DynamicDrawUsage);
  ribbonGeom.setAttribute('position', ribbonAttr);
  const ribbonIndex: number[] = [];
  for (let q = 0; q < TRAIL_MAX - 1; q++) {
    const a = 2 * q, b = a + 1, c = a + 2, d = a + 3;
    ribbonIndex.push(a, c, b, b, c, d);
  }
  ribbonGeom.setIndex(ribbonIndex);
  ribbonGeom.setDrawRange(0, 0);
  const ribbonMat = new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  const ribbon = new THREE.Mesh(ribbonGeom, ribbonMat);
  ribbon.frustumCulled = false;
  ribbon.visible = false;
  scene.add(ribbon);

  // ---- Particles: one shared InstancedMesh, round-robin pool ----
  const pPos = new Float64Array(PARTICLE_MAX * 3);
  const pVel = new Float64Array(PARTICLE_MAX * 3);
  const pLife = new Float64Array(PARTICLE_MAX); // seconds left, <= 0 = dead
  const pMaxLife = new Float64Array(PARTICLE_MAX);
  const pSize = new Float64Array(PARTICLE_MAX);
  let pCursor = 0;
  const partGeom = new THREE.BoxGeometry(1, 1, 1);
  const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const particles = new THREE.InstancedMesh(partGeom, partMat, PARTICLE_MAX);
  particles.frustumCulled = false;
  const white = new THREE.Color(0xffffff);
  for (let i = 0; i < PARTICLE_MAX; i++) particles.setColorAt(i, white);
  scene.add(particles);
  // Scratch objects reused every frame (no per-frame allocation).
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();
  const _c = new THREE.Color();
  particles.count = PARTICLE_MAX;

  // ---- Ground rings: pool of flat rings on the marking layer ----
  const ringGeom = new THREE.RingGeometry(0.9, 1, 40);
  ringGeom.rotateX(-Math.PI / 2);
  const rings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; age: number; active: boolean }[] = [];
  for (let i = 0; i < RING_POOL; i++) {
    const mat = flatLayer(
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }),
      LAYER.marking,
    );
    const mesh = new THREE.Mesh(ringGeom, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
    rings.push({ mesh, mat, age: 0, active: false });
  }
  let ringCursor = 0;

  // ---- Camera shake and hitstop ----
  let trauma = 0;
  let hitstop = 0;
  let time = 0;
  const _shake = { x: 0, y: 0, z: 0 };

  function spawnParticle(x: number, y: number, z: number, vx: number, vy: number, vz: number,
    life: number, size: number, color: number): void {
    const i = pCursor;
    pCursor = (pCursor + 1) % PARTICLE_MAX;
    pPos[i * 3] = x; pPos[i * 3 + 1] = y; pPos[i * 3 + 2] = z;
    pVel[i * 3] = vx; pVel[i * 3 + 1] = vy; pVel[i * 3 + 2] = vz;
    pLife[i] = life;
    pMaxLife[i] = life;
    pSize[i] = size;
    particles.setColorAt(i, _c.setHex(color));
  }

  /** Random unit direction; upOnly keeps it in the upper hemisphere. */
  function burst(x: number, y: number, z: number, count: number, speedMin: number, speedMax: number,
    upOnly: boolean, lifeMin: number, lifeMax: number, size: number, color: number, heavy: boolean): void {
    const n = heavy ? count * 2 : count;
    const boost = heavy ? 1.4 : 1;
    for (let k = 0; k < n; k++) {
      const u = rand() * 2 - 1;
      const phi = rand() * Math.PI * 2;
      const r = Math.sqrt(1 - u * u);
      const dy = upOnly ? Math.abs(u) : u;
      const sp = (speedMin + rand() * (speedMax - speedMin)) * boost;
      const life = lifeMin + rand() * (lifeMax - lifeMin);
      spawnParticle(x, y, z, r * Math.cos(phi) * sp, dy * sp + (upOnly ? 0.5 : 0), r * Math.sin(phi) * sp,
        life, size, color);
    }
  }

  function spawnRing(x: number, y: number, z: number, color: number): void {
    const ring = rings[ringCursor];
    ringCursor = (ringCursor + 1) % RING_POOL;
    ring.active = true;
    ring.age = 0;
    ring.mat.color.setHex(color);
    ring.mat.opacity = 1;
    ring.mesh.position.set(x, y + 0.02, z);
    ring.mesh.scale.set(RING_SCALE_FROM, 1, RING_SCALE_FROM);
    ring.mesh.visible = true;
  }

  function appendTrail(x: number, y: number, z: number): void {
    // Shift every point one slot toward the tail (dropping the oldest at the cap), then write the newest at 0.
    const keep = Math.min(trailCount, TRAIL_MAX - 1);
    trailP.copyWithin(3, 0, keep * 3);
    trailP[0] = x; trailP[1] = y; trailP[2] = z;
    trailCount = Math.min(trailCount + 1, TRAIL_MAX);
    // Rebuild the vertices of the live points: each point and the same point lifted along +y.
    for (let i = 0; i < trailCount; i++) {
      const px = trailP[i * 3], py = trailP[i * 3 + 1], pz = trailP[i * 3 + 2];
      const w = TRAIL_WIDTH * (1 - i / TRAIL_MAX);
      const v = i * 6;
      ribbonPos[v] = px; ribbonPos[v + 1] = py; ribbonPos[v + 2] = pz;
      ribbonPos[v + 3] = px; ribbonPos[v + 4] = py + w; ribbonPos[v + 5] = pz;
    }
    ribbonAttr.needsUpdate = true;
    ribbonGeom.setDrawRange(0, Math.max(0, trailCount - 1) * 6);
    ribbon.visible = trailCount >= 2;
  }

  return {
    trail(x, y, z, color) {
      if (!trailOpen) {
        trailOpen = true;
        fadeT = -1;
        trailCount = 0;
        ribbonMat.opacity = 1;
      }
      ribbonMat.color.setHex(color);
      appendTrail(x, y, z);
    },

    endTrail() {
      if (!trailOpen) return;
      trailOpen = false;
      if (trailCount >= 2) {
        fadeT = 0;
      } else {
        trailCount = 0;
        ribbon.visible = false;
      }
    },

    impact(x, y, z, kind, heavy) {
      if (heavy) {
        trauma = Math.min(1, trauma + HEAVY_TRAUMA);
        hitstop = Math.max(hitstop, HITSTOP_S);
      } else {
        trauma = Math.min(1, trauma + LIGHT_TRAUMA);
      }
      switch (kind) {
        case 'slash':
          burst(x, y, z, 6, 2.5, 4.5, false, 0.25, 0.35, 0.05, COLOR_SLASH, heavy);
          break;
        case 'thump':
          burst(x, y, z, 8, 1.5, 3, true, 0.35, 0.45, 0.14, COLOR_DUST, heavy);
          break;
        case 'spark':
          burst(x, y, z, 10, 5, 8, false, 0.25, 0.35, 0.05, COLOR_SPARK, heavy);
          break;
        case 'shockwave':
          burst(x, y, z, 8, 1.5, 3, true, 0.35, 0.45, 0.14, COLOR_DUST, heavy);
          spawnRing(x, y, z, COLOR_RING_DUST);
          break;
        case 'sour-flare':
          burst(x, y, z, 12, 0.5, 1.2, true, 0.4, 0.45, 0.07, COLOR_MOTE, heavy);
          spawnRing(x, y, z, COLOR_RING_GREEN);
          break;
        case 'none':
        default:
          break;
      }
    },

    hurt(amount) {
      trauma = Math.min(1, Math.max(0, trauma + amount));
    },

    update(dt) {
      time += dt;
      trauma = Math.max(0, trauma - TRAUMA_DECAY * dt);
      if (hitstop > 0) hitstop = Math.max(0, hitstop - dt);

      // Particles: integrate, age out, rewrite every instance matrix (dead ones at scale 0).
      for (let i = 0; i < PARTICLE_MAX; i++) {
        if (pLife[i] > 0) {
          pLife[i] -= dt;
          pVel[i * 3 + 1] -= GRAVITY * dt;
          pPos[i * 3] += pVel[i * 3] * dt;
          pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt;
          pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
        }
        if (pLife[i] > 0 && pPos[i * 3 + 1] >= 0) {
          const k = pSize[i] * (0.5 + 0.5 * (pLife[i] / pMaxLife[i]));
          _p.set(pPos[i * 3], pPos[i * 3 + 1], pPos[i * 3 + 2]);
          _s.set(k, k, k);
          _m.compose(_p, _q, _s);
        } else {
          pLife[i] = 0;
          _m.makeScale(0, 0, 0);
        }
        particles.setMatrixAt(i, _m);
      }
      particles.instanceMatrix.needsUpdate = true;
      if (particles.instanceColor) particles.instanceColor.needsUpdate = true;

      // Rings: expand and fade, then hide.
      for (const ring of rings) {
        if (!ring.active) continue;
        ring.age += dt;
        if (ring.age >= RING_LIFE_S) {
          ring.active = false;
          ring.mesh.visible = false;
          continue;
        }
        const t = ring.age / RING_LIFE_S;
        const s = RING_SCALE_FROM + (RING_SCALE_TO - RING_SCALE_FROM) * t;
        ring.mesh.scale.set(s, 1, s);
        ring.mat.opacity = 1 - t;
      }

      // Trail: fade the ribbon out after endTrail.
      if (!trailOpen && fadeT >= 0) {
        fadeT += dt;
        if (fadeT >= TRAIL_FADE_S) {
          fadeT = -1;
          trailCount = 0;
          ribbon.visible = false;
        } else {
          ribbonMat.opacity = 1 - fadeT / TRAIL_FADE_S;
        }
      }
    },

    shake() {
      const m = SHAKE_MAX_M * trauma * trauma;
      _shake.x = m * Math.sin(2 * Math.PI * 37 * time + 0.7);
      _shake.y = m * Math.sin(2 * Math.PI * 43 * time + 1.9);
      _shake.z = m * Math.sin(2 * Math.PI * 51 * time + 3.1);
      return _shake;
    },

    timeScale() {
      return hitstop > 0 ? HITSTOP_SCALE : 1;
    },

    dispose() {
      scene.remove(ribbon, particles);
      ribbonGeom.dispose();
      ribbonMat.dispose();
      partGeom.dispose();
      partMat.dispose();
      particles.dispose();
      for (const ring of rings) {
        scene.remove(ring.mesh);
        ring.mat.dispose();
      }
      ringGeom.dispose();
    },
  };
}
