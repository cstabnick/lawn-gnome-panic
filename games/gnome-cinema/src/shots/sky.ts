// Act one: the skydive. Four shots: the plane in the sky, the jump, the parachute opening while the plane explodes
// behind the hero, and the explosion close-up. Each shot builds its own scene from the shared sky set, the hero gnome
// and the crop-duster prefab. Variant 1 is the montage framing; any other variant uses the main framing.
import * as THREE from 'three';
import { buildPrefab } from '@lawn/prefabs';
import { addLights, cloud, ease, ground, heroGnome, skyDome } from '../sets';
import type { ShotCtx, ShotFactory, SkyShotId } from '../config';

const SPEED = 30; // m/s, the plane's forward speed (+z)
const ALT = 60; // the plane's altitude (world y)
const WING_Y = 1.3; // the top of the wing, where the hero stands (the prefab's wing top, at scale 1.6)

const clamp01 = (x: number): number => THREE.MathUtils.clamp(x, 0, 1);
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Back-out easing with a small overshoot: 0 at k=0, 1 at k=1, peaks a little above 1 just before. */
function easeOutBack(k: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * (k - 1) ** 3 + c1 * (k - 1) ** 2;
}

/** Deterministic 0..1 generator, so the cloud field is the same on every replay. */
function rng(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

interface SkySet {
  plane: THREE.Group;
  prop: THREE.Object3D | undefined;
  /** Wraps the cloud field around the camera's z, so clouds stream backward past a moving camera. */
  stream(camZ: number): void;
}

/** The shared sky: dome, sun, fog, a far ground, a cloud field, and the crop-duster (its prop spins). */
function skySet(scene: THREE.Scene): SkySet {
  skyDome(scene, 0x2f6fd0, 0xbfe3ff);
  addLights(scene, { sun: 0xfff1d6, sunIntensity: 2.4, sunDir: new THREE.Vector3(60, 120, -40) });
  scene.fog = new THREE.Fog(0xbfe3ff, 80, 600);
  ground(scene, 0x5f9a45, 4000).position.y = -800;

  const rnd = rng(7);
  const clouds: { g: THREE.Group; baseZ: number }[] = [];
  for (let i = 0; i < 28; i++) {
    // The layer below the plane.
    const g = cloud(20 + rnd() * 40, i + 1);
    g.position.set((rnd() - 0.5) * 300, -40 - rnd() * 80, 0);
    scene.add(g);
    clouds.push({ g, baseZ: (rnd() - 0.5) * 600 });
  }
  for (let i = 0; i < 8; i++) {
    // A few out to the sides, at flying height.
    const g = cloud(25 + rnd() * 30, 40 + i);
    const side = i % 2 === 0 ? 1 : -1;
    g.position.set(side * (120 + rnd() * 150), 30 + rnd() * 50, 0);
    scene.add(g);
    clouds.push({ g, baseZ: (rnd() - 0.5) * 600 });
  }
  const stream = (camZ: number): void => {
    for (const c of clouds) {
      const rel = ((((c.baseZ - camZ + 300) % 600) + 600) % 600) - 300;
      c.g.position.z = camZ + rel;
    }
  };

  const plane = buildPrefab('crop-duster', { scale: 1.6 });
  scene.add(plane);
  return { plane, prop: plane.getObjectByName('prop'), stream };
}

/** Freefall pose for the arms: spread wide, as in the jump. */
function spreadArms(hero: ReturnType<typeof heroGnome>): void {
  hero.arms.left.rotation.set(-1.6, 0, 1.2);
  hero.arms.right.rotation.set(-1.6, 0, -1.2);
}

// ---------------------------------------------------------------- 'sky-plane': the plane roars past

const skyPlane: ShotFactory = (ctx: ShotCtx) => {
  const s = skySet(ctx.scene);
  const hero = heroGnome(ctx.look);
  ctx.scene.add(hero.object);
  let whooshed = false;
  return {
    update(t, dt) {
      const u = clamp01(t / ctx.dur);
      const planeZ = SPEED * t;
      // The camera sits 22 m out on the plane's left and tracks it, so the plane sweeps across the frame.
      const rel = lerp(-16, 16, u); // plane's z relative to the camera: screen left to right
      const camZ = planeZ - rel;
      const camX = lerp(-22, -16, u); // slow push-in

      s.plane.position.set(0, ALT, planeZ);
      if (s.prop) s.prop.rotation.z += 40 * dt;
      hero.object.position.set(0, ALT + WING_Y, planeZ);
      hero.rig.rotation.z = Math.sin(t * 9) * 0.08; // hat flapping in the wind
      hero.arms.left.rotation.set(-1.3, 0, 0.25); // holding on to the wing
      hero.arms.right.rotation.set(-1.3, 0, -0.25);

      // Level with the plane, so it sits in the middle of the frame as it passes.
      ctx.camera.position.set(camX, ALT - 0.5, camZ);
      ctx.camera.lookAt(camX + 100, ALT - 0.5, camZ);
      s.stream(camZ);
      if (!whooshed && u >= 0.1) {
        whooshed = true;
        ctx.sfx('whoosh');
      }
    },
  };
};

// ---------------------------------------------------------------- 'sky-jump': the leap

const skyJump: ShotFactory = (ctx: ShotCtx) => {
  const s = skySet(ctx.scene);
  const hero = heroGnome(ctx.look);
  ctx.scene.add(hero.object);
  hero.rig.rotation.x = 1.2; // pitched forward in freefall
  spreadArms(hero);
  const legs = hero.legs;
  if (legs) {
    legs.left.rotation.set(0, 0, 0.5);
    legs.right.rotation.set(0, 0, -0.5);
  }
  // The camera is in front of him (+z), so the plane flies away from it, nose toward -z.
  s.plane.rotation.y = Math.PI;
  ctx.fx.speedLines(ctx.scene, ctx.camera, ctx.dur);
  let whooshed = false;
  return {
    update(t, dt) {
      const u = clamp01(t / ctx.dur);
      // Leaps up off the wing, then falls. Clamped so a long beat does not drop him out of the world.
      const heroY = Math.max(ALT - 40, ALT + WING_Y + 3 * t - 2.5 * t * t);

      s.plane.position.set(0, ALT, -SPEED * t); // the plane flies on and shrinks above him
      if (s.prop) s.prop.rotation.z += 40 * dt;
      hero.object.position.set(0, heroY, 0);

      // The camera falls with him and looks up from below-front.
      ctx.camera.position.set(1.5, heroY - 3, 11);
      ctx.camera.lookAt(0, heroY + 1, 0);
      s.stream(0);
      if (!whooshed && u >= 0.05) {
        whooshed = true;
        ctx.sfx('whoosh');
      }
    },
  };
};

// ---------------------------------------------------------------- 'sky-chute': the canopy and the joke

const skyChute: ShotFactory = (ctx: ShotCtx) => {
  const v1 = ctx.variant === 1;
  const s = skySet(ctx.scene);
  const hero = heroGnome(ctx.look);
  ctx.scene.add(hero.object);
  const canopy = buildPrefab('parachute-canopy'); // origin at the feet: moves with the hero
  hero.object.add(canopy);

  const tPop = (v1 ? 0 : 0.3) * ctx.dur; // seconds: the canopy pops open
  const tBoom = (v1 ? 0.25 : 0.62) * ctx.dur; // seconds: the plane explodes
  const puffAt = [0.2, 0.4, 0.6]; // seconds after the boom
  let nextPuff = 0;
  let popped = false;
  let boomed = false;
  let boomAt = -1;
  // Behind the hero (and above) for the main framing; out to the side for the montage silhouette.
  const planePos = (heroY: number): THREE.Vector3 =>
    v1 ? new THREE.Vector3(34, heroY + 9, 6) : new THREE.Vector3(0, 36, -50);

  return {
    update(t, dt) {
      const heroY = 30 - 3 * t; // falling
      const open = t >= tPop ? ease(clamp01((t - tPop) / 0.3)) : 0;
      // The hero jerks upward when the canopy catches.
      const jerk = t >= tPop ? 0.6 * (1 - clamp01((t - tPop) / 0.3)) : 0;
      hero.object.position.set(0, heroY + jerk, 0);
      hero.rig.rotation.x = lerp(0.5, 0, open); // falling pose, then upright under the canopy
      hero.arms.left.rotation.set(lerp(-1.6, -2.6, open), 0, lerp(1.2, 0.3, open)); // up to the lines
      hero.arms.right.rotation.set(lerp(-1.6, -2.6, open), 0, -lerp(1.2, 0.3, open));

      canopy.visible = t >= tPop;
      canopy.scale.setScalar(0.1 + 0.9 * easeOutBack(clamp01((t - tPop) / 0.35)));
      if (!popped && t >= tPop) {
        popped = true;
        ctx.sfx('chute');
      }

      const pp = planePos(heroY);
      s.plane.position.copy(pp);
      if (s.prop) s.prop.rotation.z += 40 * dt;
      if (!boomed && t >= tBoom) {
        boomed = true;
        boomAt = t;
        ctx.fx.explosion(ctx.scene, pp.clone(), v1 ? 8 : 6);
        ctx.sfx('boom');
        s.plane.visible = false;
      }
      while (boomAt >= 0 && nextPuff < puffAt.length && t >= boomAt + puffAt[nextPuff]) {
        ctx.fx.puff(ctx.scene, pp.clone(), 4 - nextPuff);
        nextPuff++;
      }

      // Camera: a slow push-in on the hero, then a short shake after the boom.
      if (v1) {
        ctx.camera.position.set(-9, heroY + 1, 0);
        ctx.camera.lookAt(0, heroY + 1.6, 0);
      } else {
        const u = clamp01(t / ctx.dur);
        ctx.camera.position.set(0.2, heroY + 1.2, 10 - 2 * u);
        ctx.camera.lookAt(0, heroY + 1.8, 0);
      }
      if (boomAt >= 0 && t - boomAt < 0.4) {
        const amp = 0.15 * (1 - (t - boomAt) / 0.4);
        ctx.camera.position.x += (Math.random() * 2 - 1) * amp;
        ctx.camera.position.y += (Math.random() * 2 - 1) * amp;
      }
      s.stream(0);
    },
  };
};

// ---------------------------------------------------------------- 'sky-explode': the close-up

const skyExplode: ShotFactory = (ctx: ShotCtx) => {
  const v1 = ctx.variant === 1;
  const s = skySet(ctx.scene);
  const planePos = new THREE.Vector3(0, ALT, 0);
  s.plane.position.copy(planePos);

  // The hero on his open chute, far off in the corner of the frame.
  const hero = heroGnome(ctx.look);
  ctx.scene.add(hero.object);
  hero.object.add(buildPrefab('parachute-canopy'));
  hero.arms.left.rotation.set(-2.6, 0, 0.3);
  hero.arms.right.rotation.set(-2.6, 0, -0.3);

  // Camera offset from the plane: 15 m out for the main framing, a lower angle for the montage.
  const aim = new THREE.Vector3(0, ALT + 1, 0);
  const dir = v1 ? new THREE.Vector3(6, -5, 10) : new THREE.Vector3(5, 1, 14);
  const d0 = dir.length();
  dir.normalize();
  const boom1 = v1 ? 0.1 : 0.15;
  const boom2 = 0.4;
  let boom1At = -1;
  let boom2Done = false;
  const fwd = new THREE.Vector3();
  const right = new THREE.Vector3();
  const camUp = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);

  return {
    update(t, dt) {
      const u = clamp01(t / ctx.dur);
      if (s.prop && s.plane.visible) s.prop.rotation.z += 40 * dt;

      if (boom1At < 0 && u >= boom1) {
        boom1At = t;
        ctx.fx.explosion(ctx.scene, planePos.clone(), 5);
        ctx.sfx('boom');
        s.plane.visible = false;
      }
      if (!boom2Done && u >= boom2) {
        boom2Done = true;
        // The wing tip (the plane's half span at scale 1.6 is 3.5 * 1.6 = 5.6 m).
        ctx.fx.explosion(ctx.scene, new THREE.Vector3(5.6, ALT + 0.3, 0), 3);
        ctx.sfx('boom');
      }

      // The camera drifts back a few metres over the beat.
      const camPos = aim.clone().addScaledVector(dir, d0 + 3 * u);
      ctx.camera.position.copy(camPos);
      ctx.camera.lookAt(aim);
      if (boom1At >= 0 && t - boom1At < 0.4) {
        const amp = 0.3 * (1 - (t - boom1At) / 0.4);
        ctx.camera.position.x += (Math.random() * 2 - 1) * amp;
        ctx.camera.position.y += (Math.random() * 2 - 1) * amp;
      }

      // Put the hero in the bottom-left corner of the frame: 24 m ahead, 9 m left, 5 m down (drifting lower).
      fwd.subVectors(aim, ctx.camera.position).normalize();
      right.crossVectors(fwd, worldUp).normalize();
      camUp.crossVectors(right, fwd);
      const cp = ctx.camera.position;
      const xo = 9 + Math.sin(t * 1.3) * 0.4;
      const yo = 5 + 1.5 * u;
      const hp = cp.clone().addScaledVector(fwd, 24).addScaledVector(right, -xo).addScaledVector(camUp, -yo);
      hero.object.position.copy(hp);
      hero.object.rotation.y = Math.atan2(cp.x - hp.x, cp.z - hp.z); // he faces the lens
      hero.rig.rotation.x = Math.sin(t * 1.1) * 0.05;

      s.stream(cp.z);
    },
  };
};

export const SKY_SHOTS: Record<SkyShotId, ShotFactory> = {
  'sky-plane': skyPlane,
  'sky-jump': skyJump,
  'sky-chute': skyChute,
  'sky-explode': skyExplode,
};
