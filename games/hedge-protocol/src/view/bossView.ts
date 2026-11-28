// The Metal Gnome, a bipedal mower, built from three.js primitives. Visual only: the state comes from sim/boss.ts.
// Model faces +z at rotation.y 0. Hierarchy: object (position, facing) > rig (spin, lean, topple) > body (crouch) + legs.
import * as THREE from 'three';
import type { BossState } from '../types';

export interface BossView {
  object: THREE.Group;
  update(boss: BossState, dt: number): void;
  /** Cutscene poses: 'stomp' (one big step), 'rev' (blade spin-up), 'rise' (stands up from a crouch). */
  play(action: 'stomp' | 'rev' | 'rise'): void;
  dispose(): void;
}

/** Every animated value for one frame. */
interface Pose {
  /** Body drop, world units. */
  crouch: number;
  /** Rig lean forward (radians, about x). */
  lean: number;
  /** Rig spin about y (radians). */
  spin: number;
  /** Rig topple about z (radians). */
  tilt: number;
  /** Hip and knee angles for the two legs (index 0 at +x, 1 at -x). */
  hip: [number, number];
  knee: [number, number];
  /** Exhaust flap: 0 closed, 1 open. */
  flap: number;
  /** Orange vent glow, 0..1 (also smoke while above 0). */
  glow: number;
  /** Headlight emissive intensity. */
  light: number;
  /** Blade speed, radians per second. */
  bladeSpeed: number;
}

type PlayKind = 'stomp' | 'rev' | 'rise';
const PLAY_TIME: Record<PlayKind, number> = { rise: 1.2, stomp: 0.6, rev: 1.5 };
const PUFF_LIFE = 1.2;
const PUFF_COUNT = 6;
/** Sweep spin duration, seconds (matches SWEEP_TIME in sim/boss.ts). */
const SWEEP_SPIN = 0.5;
const STACK = { x: 0.45, y: 3.05, z: -0.7 };

function idlePose(): Pose {
  return {
    crouch: 0, lean: 0, spin: 0, tilt: 0, hip: [0, 0], knee: [0.2, 0.2],
    flap: 0, glow: 0, light: 0.6, bladeSpeed: 14,
  };
}

function clonePose(p: Pose): Pose {
  return { ...p, hip: [p.hip[0], p.hip[1]], knee: [p.knee[0], p.knee[1]] };
}

export function createBossView(scene: THREE.Scene): BossView {
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const std = (color: number, o: { metalness?: number; roughness?: number; emissive?: number; intensity?: number } = {}):
    THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial({
      color,
      metalness: o.metalness ?? 0.2,
      roughness: o.roughness ?? 0.6,
      emissive: o.emissive ?? 0x000000,
      emissiveIntensity: o.intensity ?? 0,
    });
    mats.push(m);
    return m;
  };

  const add = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D,
    x = 0, y = 0, z = 0): THREE.Mesh => {
    geos.push(g);
    const mesh = new THREE.Mesh(g, m);
    mesh.castShadow = true;
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  const object = new THREE.Group();
  const rig = new THREE.Group();
  const body = new THREE.Group();
  rig.add(body);
  object.add(rig);
  scene.add(object);

  const red = std(0xc62828, { roughness: 0.5 });
  const black = std(0x161616, { roughness: 0.7 });
  const grey = std(0x9e9e9e, { metalness: 0.7, roughness: 0.35 });
  const gunmetal = std(0x4a4f57, { metalness: 0.6, roughness: 0.4 });
  const silver = std(0xd8dde3, { metalness: 0.9, roughness: 0.25 });
  const headMat = std(0xfff2a8, { emissive: 0xffd54a, intensity: 0.6 });
  const glowMat = std(0xff7a1a, { emissive: 0xff6a00, intensity: 0 });

  // Hood, engine, exhaust stack with a hinged flap, and the horn-like handlebar.
  add(new THREE.BoxGeometry(2.0, 0.4, 1.5), red, body, 0, 2.4, 0);
  add(new THREE.BoxGeometry(0.9, 0.5, 0.8), black, body, 0, 2.85, 0);
  add(new THREE.CylinderGeometry(0.11, 0.11, 0.9, 12), black, body, STACK.x, STACK.y, STACK.z);
  add(new THREE.CylinderGeometry(0.09, 0.09, 0.03, 12), glowMat, body, STACK.x, 3.5, STACK.z);
  const flapPivot = new THREE.Group();
  flapPivot.position.set(STACK.x, 3.5, STACK.z - 0.12);
  body.add(flapPivot);
  add(new THREE.BoxGeometry(0.26, 0.03, 0.24), black, flapPivot, 0, 0, 0.12);
  const bar = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.6, 2.6, -0.65), new THREE.Vector3(-0.55, 3.35, -0.95),
    new THREE.Vector3(0, 3.5, -1.0), new THREE.Vector3(0.55, 3.35, -0.95), new THREE.Vector3(0.6, 2.6, -0.65),
  ]);
  add(new THREE.TubeGeometry(bar, 24, 0.05, 8, false), grey, body);

  // Two round headlights (the eyes), a deck skirt and a silver blade disc under the deck.
  add(new THREE.SphereGeometry(0.14, 14, 10), headMat, body, -0.5, 2.45, 0.78);
  add(new THREE.SphereGeometry(0.14, 14, 10), headMat, body, 0.5, 2.45, 0.78);
  const skirt = add(new THREE.TorusGeometry(0.9, 0.05, 8, 32), gunmetal, body, 0, 2.1, 0);
  skirt.rotation.x = Math.PI / 2;
  const blade = add(new THREE.CylinderGeometry(0.8, 0.8, 0.05, 24), silver, body, 0, 1.95, 0);

  // Two digitigrade legs: hip, thigh, knee, shin, ankle, three-toed foot.
  const legs = [1, -1].map((side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.65, 2.2, 0);
    rig.add(hip);
    add(new THREE.CylinderGeometry(0.12, 0.12, 1.0, 10), gunmetal, hip, 0, -0.5, 0);
    const knee = new THREE.Group();
    knee.position.set(0, -1.0, 0);
    hip.add(knee);
    add(new THREE.CylinderGeometry(0.1, 0.1, 1.0, 10), gunmetal, knee, 0, -0.5, 0);
    const ankle = new THREE.Group();
    ankle.position.set(0, -1.0, 0);
    knee.add(ankle);
    add(new THREE.BoxGeometry(0.6, 0.1, 0.8), gunmetal, ankle, 0, -0.1, 0.2);
    for (const tx of [-0.2, 0, 0.2]) add(new THREE.BoxGeometry(0.14, 0.1, 0.3), gunmetal, ankle, tx, -0.1, 0.6);
    return { hip, knee };
  });

  // Exhaust smoke: a small pool of grey puffs reused round-robin.
  const puffs: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; age: number }[] = [];
  for (let i = 0; i < PUFF_COUNT; i++) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xbdbdbd, roughness: 1, transparent: true, opacity: 0 });
    mats.push(mat);
    const mesh = add(new THREE.SphereGeometry(0.25, 8, 6), mat, body);
    mesh.visible = false;
    puffs.push({ mesh, mat, age: PUFF_LIFE });
  }
  let puffTimer = 0;
  let puffNext = 0;

  let downT = 0;
  let lastHp = -1;
  let flashT = 0;
  let bladeAngle = 0;
  let lastBase: Pose = idlePose();
  let playAnim: { kind: PlayKind; t: number } | null = null;
  let driven = false;
  let rafId = 0;
  let lastNow = 0;

  /** Pose from the sim state. Advances the topple timer. */
  const statePose = (b: BossState, dt: number): Pose => {
    downT = b.action === 'down' ? downT + dt : 0;
    const p = idlePose();
    const g = b.gait;
    p.hip = [Math.sin(g) * 0.45, Math.sin(g + Math.PI) * 0.45];
    p.knee = [0.2 + 0.35 * Math.max(0, Math.cos(g)), 0.2 + 0.35 * Math.max(0, -Math.cos(g))];
    p.bladeSpeed = b.phase === 3 ? 26 : 14;
    switch (b.action) {
      case 'windup':
        p.crouch = 0.3;
        p.light = 0.6 + 1.4 * (0.5 + 0.5 * Math.sin(b.t * 20));
        break;
      case 'stomp':
        p.crouch = 0.3 * Math.max(0, 1 - b.t / 0.3);
        break;
      case 'sweep':
        p.spin = 2 * Math.PI * Math.min(1, b.t / SWEEP_SPIN);
        break;
      case 'charge':
        p.lean = 0.3;
        break;
      case 'vent':
        p.flap = Math.min(1, b.t / 0.4);
        p.glow = 1;
        break;
      case 'down':
        p.tilt = 1.2 * Math.min(1, downT);
        p.light = 0;
        break;
      default:
        break;
    }
    return p;
  };

  /** Overlays a cutscene pose on top of the pose. */
  const applyPlay = (p: Pose, kind: PlayKind, t: number): void => {
    const f = Math.min(1, t / PLAY_TIME[kind]);
    if (kind === 'rise') {
      p.crouch = 0.3 * (1 - f);
    } else if (kind === 'stomp') {
      // The right-hand leg lifts, slams down, and the body dips on the landing.
      p.knee[1] = f < 0.5 ? 0.2 + 1.2 * (f / 0.5) : f < 0.75 ? 1.4 - 1.2 * ((f - 0.5) / 0.25) : 0.2;
      p.crouch = f >= 0.5 && f < 0.75 ? 0.15 : 0;
    } else {
      p.bladeSpeed = 6 + 30 * Math.min(1, f * 2);
      p.light = 2.5;
    }
  };

  const spawnPuff = (): void => {
    const pf = puffs[puffNext];
    puffNext = (puffNext + 1) % puffs.length;
    pf.age = 0;
    pf.mesh.position.set(STACK.x, STACK.y + 0.5, STACK.z);
    pf.mesh.visible = true;
  };

  /** Writes a pose to the meshes and advances the blade and smoke. */
  const render = (p: Pose, dt: number): void => {
    body.position.y = -p.crouch;
    rig.rotation.set(p.lean, p.spin, p.tilt);
    legs.forEach((leg, i) => {
      leg.hip.rotation.x = p.hip[i];
      leg.knee.rotation.x = p.knee[i];
    });
    flapPivot.rotation.x = -1.3 * p.flap;
    glowMat.emissiveIntensity = 1.6 * p.glow;
    headMat.emissiveIntensity = p.light;
    bladeAngle += p.bladeSpeed * dt;
    blade.rotation.y = bladeAngle;
    const flashing = flashT > 0;
    red.emissive.setHex(flashing ? 0xffffff : 0x000000);
    red.emissiveIntensity = flashing ? 0.9 : 0;
    if (p.glow > 0) {
      puffTimer += dt;
      if (puffTimer >= 0.4) {
        puffTimer = 0;
        spawnPuff();
      }
    }
    for (const pf of puffs) {
      if (pf.age >= PUFF_LIFE) {
        pf.mesh.visible = false;
        continue;
      }
      pf.age += dt;
      pf.mesh.position.y += dt;
      pf.mat.opacity = 0.6 * Math.max(0, 1 - pf.age / PUFF_LIFE);
    }
  };

  const frame = (now: number): void => {
    rafId = 0;
    const dt = lastNow ? Math.min(0.1, (now - lastNow) / 1000) : 0.016;
    lastNow = now;
    if (driven) {
      // update() already ran this frame and advanced the cutscene clock.
      driven = false;
    } else {
      tick(dt);
      const p = clonePose(lastBase);
      if (playAnim) applyPlay(p, playAnim.kind, playAnim.t);
      render(p, dt);
    }
    if (playAnim) ensureRaf();
  };

  const ensureRaf = (): void => {
    if (rafId || typeof requestAnimationFrame === 'undefined') return;
    rafId = requestAnimationFrame(frame);
  };

  /** Advances the cutscene clock. */
  const tick = (dt: number): void => {
    if (!playAnim) return;
    playAnim.t += dt;
    if (playAnim.t >= PLAY_TIME[playAnim.kind]) playAnim = null;
  };

  render(idlePose(), 0);

  return {
    object,
    update(boss, dt) {
      driven = true;
      flashT = Math.max(0, flashT - dt);
      if (lastHp >= 0 && boss.hp < lastHp) flashT = 0.12;
      lastHp = boss.hp;
      object.position.set(boss.x, 0, boss.z);
      object.rotation.y = boss.facing;
      tick(dt);
      lastBase = statePose(boss, dt);
      const p = clonePose(lastBase);
      if (playAnim) applyPlay(p, playAnim.kind, playAnim.t);
      render(p, dt);
    },
    play(action) {
      playAnim = { kind: action, t: 0 };
      lastNow = 0;
      ensureRaf();
    },
    dispose() {
      if (rafId) cancelAnimationFrame(rafId);
      rafId = 0;
      playAnim = null;
      scene.remove(object);
      for (const g of geos) g.dispose();
      for (const m of mats) m.dispose();
    },
  };
}
