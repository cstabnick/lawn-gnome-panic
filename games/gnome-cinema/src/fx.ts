// Explosions, muzzle flashes, sparks, smoke puffs and speed lines, in plain three.js. Every effect is a list of
// short-lived particles that update() moves, ages and removes; speed lines are an emitter that lives for N seconds.
// No textures, no shadows. Geometries are shared module-wide (never disposed); materials are per particle because
// their opacity and colour change over each particle's life.
import * as THREE from 'three';
import type { Fx } from './config';

// ---------------------------------------------------------------- shared geometry

const SPHERE = new THREE.IcosahedronGeometry(1, 1);
const SPHERE_HI = new THREE.IcosahedronGeometry(1, 2);
const BOX = new THREE.BoxGeometry(1, 1, 1);
const SPARK = new THREE.BoxGeometry(0.05, 0.05, 0.05);
const STAR = new THREE.PlaneGeometry(0.9, 0.16);
const TRACER = new THREE.BoxGeometry(0.05, 0.05, 1.5);
const STREAK = new THREE.BoxGeometry(0.02, 0.02, 3);

const Z_AXIS = new THREE.Vector3(0, 0, 1);
const FIRE = new THREE.Color(0xff7a1a);
const SMOKE = new THREE.Color(0x3a3a3a);
const SPEED = 60; // speed-line streaks, m/s toward the camera

// ---------------------------------------------------------------- particles

interface Particle {
  obj: THREE.Object3D;
  scene: THREE.Scene;
  mats: THREE.MeshBasicMaterial[];
  vel: THREE.Vector3;
  gravity: number; // m/s^2 on vel.y (positive rises, like smoke)
  drag: number; // per-second velocity damping
  spin?: THREE.Vector3; // rad/s
  bounce: boolean; // stop at y = 0 and bounce (debris)
  age: number;
  maxLife: number; // seconds; removed when age reaches it
  scale0: number; // uniform scale at birth...
  scale1: number; // ...eased to this by the end of life
  opacity: number; // opacity at its brightest
  fadeFrom: number; // life fraction where the opacity starts falling to 0 (1 = never fades)
  colorFrom?: THREE.Color;
  colorTo?: THREE.Color;
  light?: THREE.PointLight;
  lightBase: number;
}

interface Motion {
  vel?: THREE.Vector3;
  gravity?: number;
  drag?: number;
  spin?: THREE.Vector3;
  bounce?: boolean;
  maxLife: number;
  scale?: [number, number];
  opacity?: number;
  fadeFrom?: number;
  colorFrom?: THREE.Color;
  colorTo?: THREE.Color;
  light?: THREE.PointLight;
}

interface Streak {
  obj: THREE.Mesh;
  along: number; // metres ahead of the camera along its view axis (negative = behind)
  radius: number; // 2-6 m from the axis, never closer
  angle: number;
}

interface Emitter {
  camera: THREE.Camera;
  left: number; // seconds until the streaks are removed
  mat: THREE.MeshBasicMaterial;
  streaks: Streak[];
}

const particles: Particle[] = [];
const emitters: Emitter[] = [];

// Scratch vectors for the speed lines (avoids allocating per streak per frame).
const _pos = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _quat = new THREE.Quaternion();

const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const easeOut = (x: number): number => 1 - (1 - x) * (1 - x);

function randomDir(): THREE.Vector3 {
  const z = rand(-1, 1);
  const a = rand(0, Math.PI * 2);
  const r = Math.sqrt(1 - z * z);
  return new THREE.Vector3(r * Math.cos(a), z, r * Math.sin(a));
}

function material(color: number, glow = false): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    depthWrite: false,
    toneMapped: !glow,
    blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
}

/** Put obj in the scene at pos and track it as a particle. */
function add(scene: THREE.Scene, obj: THREE.Object3D, pos: THREE.Vector3, mats: THREE.MeshBasicMaterial[], m: Motion): void {
  const [s0, s1] = m.scale ?? [1, 1];
  obj.position.copy(pos);
  obj.scale.setScalar(s0);
  scene.add(obj);
  particles.push({
    obj,
    scene,
    mats,
    vel: m.vel ?? new THREE.Vector3(),
    gravity: m.gravity ?? 0,
    drag: m.drag ?? 0,
    spin: m.spin,
    bounce: m.bounce ?? false,
    age: 0,
    maxLife: m.maxLife,
    scale0: s0,
    scale1: s1,
    opacity: m.opacity ?? 1,
    fadeFrom: m.fadeFrom ?? 1,
    colorFrom: m.colorFrom,
    colorTo: m.colorTo,
    light: m.light,
    lightBase: m.light?.intensity ?? 0,
  });
}

/** Advance one particle. Returns false once it has died. */
function step(p: Particle, dt: number): boolean {
  p.age += dt;
  const k = p.age / p.maxLife;
  if (k >= 1) return false;

  const v = p.vel;
  if (p.drag) v.multiplyScalar(Math.exp(-p.drag * dt));
  v.y += p.gravity * dt;
  p.obj.position.addScaledVector(v, dt);
  if (p.bounce && p.obj.position.y < 0) {
    p.obj.position.y = 0;
    v.y = -v.y * 0.3;
    v.x *= 0.6;
    v.z *= 0.6;
  }
  if (p.spin) {
    p.obj.rotation.x += p.spin.x * dt;
    p.obj.rotation.y += p.spin.y * dt;
    p.obj.rotation.z += p.spin.z * dt;
  }
  p.obj.scale.setScalar(p.scale0 + (p.scale1 - p.scale0) * easeOut(k));

  const fade = k <= p.fadeFrom ? 1 : (1 - k) / (1 - p.fadeFrom);
  for (const m of p.mats) {
    m.opacity = p.opacity * fade;
    if (p.colorFrom && p.colorTo) m.color.lerpColors(p.colorFrom, p.colorTo, clamp01(k));
  }
  if (p.light) p.light.intensity = p.lightBase * (1 - k);
  return true;
}

function drop(p: Particle): void {
  p.obj.removeFromParent();
  for (const m of p.mats) m.dispose();
}

// ---------------------------------------------------------------- speed lines

/** Put a streak at its current place around the camera's live position and direction. */
function place(e: Emitter, s: Streak): void {
  const cam = e.camera;
  cam.getWorldPosition(_pos);
  cam.getWorldQuaternion(_quat);
  cam.getWorldDirection(_fwd);
  _right.set(1, 0, 0).applyQuaternion(_quat);
  _up.set(0, 1, 0).applyQuaternion(_quat);
  const ox = Math.cos(s.angle) * s.radius;
  const oy = Math.sin(s.angle) * s.radius;
  s.obj.position
    .copy(_pos)
    .addScaledVector(_fwd, s.along)
    .addScaledVector(_right, ox)
    .addScaledVector(_up, oy);
  s.obj.quaternion.setFromUnitVectors(Z_AXIS, _fwd);
}

function moveStreaks(e: Emitter, dt: number): void {
  for (const s of e.streaks) {
    s.along -= SPEED * dt;
    if (s.along < -1.5) {
      // Fully behind the camera (the streak is 3 m long): respawn ahead on a new spot.
      s.along = rand(30, 40);
      s.radius = rand(2, 6);
      s.angle = rand(0, Math.PI * 2);
    }
    place(e, s);
  }
}

function endEmitter(e: Emitter): void {
  for (const s of e.streaks) s.obj.removeFromParent();
  e.mat.dispose();
}

// ---------------------------------------------------------------- the effects

export function createFx(): Fx {
  return {
    explosion(scene, at, size) {
      const s = size;

      // Core: a white-yellow flash that swells and is gone in 0.35 s.
      const coreMat = material(0xfff3b0, true);
      add(scene, new THREE.Mesh(SPHERE_HI, coreMat), at, [coreMat], {
        maxLife: 0.35,
        scale: [0.3 * s, 1.2 * s],
        fadeFrom: 0,
      });

      // Light: one warm point light that dies in 0.6 s.
      const light = new THREE.PointLight(0xffa040, 40 * s, 12 * s);
      add(scene, light, at, [], { maxLife: 0.6, light });

      // Fire puffs: flung out, cooling from orange to dark grey, rising as smoke.
      const fires = 10 + Math.floor(rand(0, 7));
      for (let i = 0; i < fires; i++) {
        const m = material(0xff7a1a);
        const vel = randomDir().multiplyScalar(s * rand(1.5, 3));
        add(scene, new THREE.Mesh(SPHERE, m), at.clone().addScaledVector(randomDir(), 0.3 * s), [m], {
          vel,
          gravity: 1.2,
          drag: 1.5,
          maxLife: rand(2.3, 2.7),
          scale: [0.35 * s, 0.9 * s],
          opacity: 0.95,
          fadeFrom: 0.55,
          colorFrom: FIRE,
          colorTo: SMOKE,
        });
      }

      // Debris: dark boxes thrown out, falling under gravity and tumbling.
      const chunks = 8 + Math.floor(rand(0, 5));
      for (let i = 0; i < chunks; i++) {
        const m = material(0x2b2620);
        const dir = randomDir();
        dir.y = Math.abs(dir.y) + 0.6;
        dir.normalize();
        const sc = s * rand(0.12, 0.22);
        add(scene, new THREE.Mesh(BOX, m), at.clone().addScaledVector(randomDir(), 0.2 * s), [m], {
          vel: dir.multiplyScalar(rand(3, 6) * Math.sqrt(s)),
          gravity: -9.8,
          drag: 0.3,
          spin: new THREE.Vector3(rand(-8, 8), rand(-8, 8), rand(-8, 8)),
          bounce: true,
          maxLife: rand(2.0, 2.4),
          scale: [sc, sc],
          fadeFrom: 0.75,
        });
      }
    },

    muzzle(scene, from, dir) {
      const d = dir.clone().normalize();

      // Flash: two crossed flat planes whose normal is the shot direction, so they read from the front.
      const starMat = material(0xffe84a, true);
      starMat.side = THREE.DoubleSide;
      const star = new THREE.Group();
      const a = new THREE.Mesh(STAR, starMat);
      const b = new THREE.Mesh(STAR, starMat);
      b.rotation.z = Math.PI / 2;
      star.add(a, b);
      star.quaternion.setFromUnitVectors(Z_AXIS, d);
      add(scene, star, from, [starMat], { maxLife: 0.07 });

      // Tracer: a thin bright bar that starts at the muzzle and flies on.
      const tracerMat = material(0xffe680, true);
      const tracer = new THREE.Mesh(TRACER, tracerMat);
      tracer.quaternion.setFromUnitVectors(Z_AXIS, d);
      add(scene, tracer, from.clone().addScaledVector(d, 0.75), [tracerMat], {
        vel: d.clone().multiplyScalar(120),
        maxLife: 0.15,
        fadeFrom: 0.5,
      });
    },

    sparks(scene, at, count = 12) {
      for (let i = 0; i < count; i++) {
        const m = material(0xffe36a, true);
        add(scene, new THREE.Mesh(SPARK, m), at, [m], {
          vel: randomDir().multiplyScalar(rand(4, 9)),
          gravity: -9.8,
          maxLife: 0.35,
          fadeFrom: 0.3,
        });
      }
    },

    puff(scene, at, size) {
      const n = 3 + Math.floor(rand(0, 3));
      for (let i = 0; i < n; i++) {
        const m = material(0xd6d6d6);
        add(scene, new THREE.Mesh(SPHERE, m), at.clone().addScaledVector(randomDir(), 0.3 * size), [m], {
          vel: new THREE.Vector3(rand(-0.5, 0.5), rand(0.8, 1.4), rand(-0.5, 0.5)),
          drag: 0.5,
          maxLife: 1.2,
          scale: [0.3 * size, size],
          opacity: 0.6,
          fadeFrom: 0,
        });
      }
    },

    speedLines(scene, camera, seconds) {
      if (seconds <= 0) return;
      const mat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: rand(0.35, 0.55),
        depthWrite: false,
      });
      const streaks: Streak[] = [];
      for (let i = 0; i < 40; i++) {
        const obj = new THREE.Mesh(STREAK, mat);
        const s: Streak = { obj, along: rand(10, 40), radius: rand(2, 6), angle: rand(0, Math.PI * 2) };
        scene.add(obj);
        streaks.push(s);
      }
      const e: Emitter = { camera, left: seconds, mat, streaks };
      for (const s of streaks) place(e, s);
      emitters.push(e);
    },

    update(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        if (!step(p, dt)) {
          drop(p);
          particles.splice(i, 1);
        }
      }
      for (let i = emitters.length - 1; i >= 0; i--) {
        const e = emitters[i];
        e.left -= dt;
        if (e.left <= 0) {
          endEmitter(e);
          emitters.splice(i, 1);
        } else {
          moveStreaks(e, dt);
        }
      }
    },

    clear() {
      for (const p of particles) drop(p);
      particles.length = 0;
      for (const e of emitters) endEmitter(e);
      emitters.length = 0;
    },
  };
}
