// Act three: the calm moments, plus the end-card backdrop. Slow, warm, quiet: a contrast to the explosions around them.
import * as THREE from 'three';
import { buildPrefab } from '@lawn/prefabs';
import type { CalmShotId, Shot, ShotCtx, ShotFactory } from '../config';
import { addLights, cloud, ease, ground, heroGnome, skyDome } from '../sets';

const HILL_R = 30;
const HILL_H = 7.5;

/** Height of the gentle hill (a flattened sphere centred on the origin) at x, z. Zero off the hill. */
function hillY(x: number, z: number): number {
  return HILL_H * Math.sqrt(Math.max(0, 1 - (x * x + z * z) / (HILL_R * HILL_R)));
}

/** A rolling hill: a sphere squashed flat, so its top sits at HILL_H. Its lower half is hidden under the ground. */
function hill(scene: THREE.Scene, color: number): void {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(HILL_R, 40, 20),
    new THREE.MeshStandardMaterial({ color, roughness: 1 }),
  );
  m.scale.set(1, HILL_H / HILL_R, 1);
  scene.add(m);
}

/** The low orange sun: a big unlit disc with a soft halo. Sits far out along `pos`. */
function sunDisc(scene: THREE.Scene, pos: THREE.Vector3): void {
  const disc = new THREE.Mesh(
    new THREE.SphereGeometry(55, 32, 16),
    new THREE.MeshBasicMaterial({ color: 0xffa040, fog: false, toneMapped: false, depthWrite: false }),
  );
  disc.position.copy(pos);
  disc.renderOrder = -0.5;
  scene.add(disc);
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(110, 32, 16),
    new THREE.MeshBasicMaterial({
      color: 0xff8a30, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending,
      fog: false, toneMapped: false, depthWrite: false,
    }),
  );
  halo.position.copy(pos);
  halo.renderOrder = -0.4;
  scene.add(halo);
}

/** A far-off town: a row of dark boxes on the horizon, in the direction `dir` (horizontal). */
function town(scene: THREE.Scene, dir: THREE.Vector3): void {
  const mat = new THREE.MeshBasicMaterial({ color: 0x2a1c34, fog: false });
  const perp = new THREE.Vector3(-dir.z, 0, dir.x);
  for (let i = 0; i < 49; i++) {
    const h = 4 + ((i * 37) % 11);
    const w = 3 + (i % 2);
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, 4), mat);
    const s = -120 + i * 5;
    box.position.copy(dir).multiplyScalar(260).addScaledVector(perp, s);
    box.position.y = h / 2 - 0.5;
    scene.add(box);
  }
}

/** Fireflies / pollen motes: tiny additive points drifting around a centre. Returns an update function. */
function motes(scene: THREE.Scene, n: number, centre: THREE.Vector3, spread: THREE.Vector3): (t: number) => void {
  const base = new Float32Array(n * 3);
  const phase = new Float32Array(n);
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = (k: number): number => {
      const v = Math.sin((i + 1) * 12.9898 + k * 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    base[i * 3] = centre.x + (r(1) - 0.5) * spread.x * 2;
    base[i * 3 + 1] = centre.y + r(2) * spread.y;
    base[i * 3 + 2] = centre.z + (r(3) - 0.5) * spread.z * 2;
    phase[i] = r(4) * Math.PI * 2;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffe27a, size: 0.12, sizeAttenuation: true, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  scene.add(new THREE.Points(geo, mat));
  return (t: number) => {
    for (let i = 0; i < n; i++) {
      const p = phase[i];
      pos[i * 3] = base[i * 3] + Math.sin(t * 0.4 + p) * 0.6;
      pos[i * 3 + 1] = base[i * 3 + 1] + Math.sin(t * 0.3 + p * 1.7) * 0.25;
      pos[i * 3 + 2] = base[i * 3 + 2] + Math.cos(t * 0.35 + p) * 0.6;
    }
    geo.attributes.position.needsUpdate = true;
  };
}

// ---------------------------------------------------------------- calm-sunset

const sunsetShot: ShotFactory = (ctx: ShotCtx): Shot => {
  const { scene, camera, dur } = ctx;
  const v1 = ctx.variant === 1;
  // Variant 0: the sun ahead of the hero (valley beyond). Variant 1: the sun off to the side so the hero's
  // profile sits against it.
  const sunDir = v1 ? new THREE.Vector3(-1, 0, 0) : new THREE.Vector3(0, 0, -1);
  const sunPos = new THREE.Vector3(sunDir.x * 680, 35, sunDir.z * 680);

  skyDome(scene, 0x3b3a7a, 0xff9e5e);
  sunDisc(scene, sunPos);
  town(scene, sunDir);
  addLights(scene, { sky: 0xffd2a0, ground: 0x6a5a30, sun: 0xffa050, sunIntensity: 2.2, sunDir: sunPos });
  ground(scene, 0x8a9a3a);
  hill(scene, 0x9aa23e);

  // Bench on the hilltop, turned to face the valley (-z). Seat about 0.5 above its origin.
  const bench = buildPrefab('bench');
  bench.position.set(0, HILL_H, 0);
  bench.rotation.y = Math.PI;
  scene.add(bench);

  const hero = heroGnome(ctx.look);
  hero.object.position.set(0, HILL_H + 0.5, 0);
  hero.object.rotation.y = Math.PI;
  scene.add(hero.object);
  hero.legs?.left.rotation.set(-1.4, 0, 0);
  hero.legs?.right.rotation.set(-1.4, 0, 0);
  hero.arms.left.rotation.set(-1.0, 0, 0.1);
  hero.arms.right.rotation.set(-1.0, 0, -0.1);

  // The parked red getaway car beside the bench. Variant 1 parks it out of the profile's way, behind the frame.
  const car = buildPrefab('gta-getaway-car', { scale: 2.2 });
  const carX = v1 ? -2.6 : -3.6;
  const carZ = v1 ? -6.5 : -1.4;
  car.position.set(carX, hillY(carX, carZ), carZ);
  car.rotation.y = v1 ? 0.4 : 0.9;
  scene.add(car);

  // Trees and bushes on the hillside and the valley floor.
  const scenery: [string, number, number, number][] = [
    ['broadleaf-tree', -9, -7, 1.4],
    ['broadleaf-tree', 10, -4, 1.2],
    ['broadleaf-tree', -14, 9, 1.5],
    ['broadleaf-tree', 12, 10, 1.3],
    ['flowering-bush', -3.8, 0.8, 1],
    ['flowering-bush', 1.6, -2.4, 0.9],
    ['flowering-bush', 4.5, -1.0, 1],
    ['flowering-bush', -5.5, -3.5, 0.8],
  ];
  for (const [id, x, z, s] of scenery) {
    const p = buildPrefab(id, { scale: s });
    p.position.set(x, hillY(x, z), z);
    scene.add(p);
  }

  // A few clouds up in the sky, lit warm.
  const cl = cloud(14, 3);
  cl.position.set(-30, 60, -260);
  scene.add(cl);

  const flicker = motes(scene, 26, new THREE.Vector3(0, 9.5, 0), new THREE.Vector3(4, 2.5, 4));

  // Camera: a very slow dolly-in. Variant 0 comes from behind and to the side; variant 1 is a close profile.
  const camStart = v1 ? new THREE.Vector3(2.8, 8.9, 0) : new THREE.Vector3(1.6, 9.3, 5.4);
  const camEnd = v1 ? new THREE.Vector3(2.0, 8.9, 0) : new THREE.Vector3(1.1, 9.4, 3.8);
  const aim = v1 ? new THREE.Vector3(-30, 9.0, 0) : new THREE.Vector3(-0.4, 9.2, -30);

  return {
    update(t: number) {
      const u = Math.min(1, t / dur);
      camera.position.lerpVectors(camStart, camEnd, ease(u));
      camera.lookAt(aim);
      // Variant 1: he slowly turns his head toward the camera from u = 0.6 (a determined look).
      const turn = ease((u - 0.6) / 0.4);
      hero.rig.rotation.y = v1 ? -0.6 * turn : 0;
      flicker(t);
    },
  };
};

// ---------------------------------------------------------------- calm-meadow

const meadowShot: ShotFactory = (ctx: ShotCtx): Shot => {
  const { scene, camera, dur } = ctx;

  skyDome(scene, 0x4a90e0, 0xd8f0ff);
  addLights(scene, { sky: 0xffffff, ground: 0x6a9a3a, sunDir: new THREE.Vector3(20, 80, 15) });
  ground(scene, 0x5ea83a);

  // The hero lies on his back, head toward -z, arms behind his head.
  const hero = heroGnome(ctx.look);
  hero.object.rotation.x = -Math.PI / 2;
  hero.object.position.set(0, 0.3, 0);
  hero.arms.left.rotation.set(-2.3, 0, 0.35);
  hero.arms.right.rotation.set(-2.3, 0, -0.35);
  scene.add(hero.object);

  // The parachute, collapsed beside him: laid on its side (squashed across its width, then turned onto the grass).
  const chute = buildPrefab('parachute-canopy', { scale: 0.9 });
  const lay = new THREE.Group();
  lay.rotation.z = Math.PI / 2;
  lay.scale.set(0.35, 1, 1);
  lay.add(chute);
  lay.position.set(3.6, 0.46, -0.2);
  scene.add(lay);

  // Flowers: bushes, a flamingo for a laugh, and scattered petals on the grass.
  const bushes: [number, number][] = [[-1.8, 1.3], [2.4, 1.6], [-3.0, -2.0], [3.2, -2.6], [-4.2, 2.8]];
  for (const [x, z] of bushes) {
    const b = buildPrefab('flowering-bush');
    b.position.set(x, 0, z);
    scene.add(b);
  }
  const flamingo = buildPrefab('lawn-flamingo');
  flamingo.position.set(-1.3, 0, 0.9);
  flamingo.rotation.y = 0.5;
  scene.add(flamingo);

  const petalColours = [0xff5fa2, 0xffe14d, 0xffffff, 0xb58cff];
  const petalMats = petalColours.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  const petalGeo = new THREE.SphereGeometry(0.06, 6, 4);
  let seed = 7;
  const rnd = (): number => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let i = 0; i < 70; i++) {
    const x = (rnd() - 0.5) * 8;
    const z = (rnd() - 0.5) * 8;
    if (Math.abs(x) < 1.2 && z > -1.6 && z < 0.5) continue; // keep the hero clear
    const p = new THREE.Mesh(petalGeo, petalMats[i % petalMats.length]);
    p.position.set(x, 0.04, z);
    p.scale.y = 0.4;
    scene.add(p);
  }

  const clouds = [cloud(9, 1), cloud(12, 2)];
  clouds[0].position.set(-6, 16, -14);
  clouds[1].position.set(8, 18, -20);
  for (const c of clouds) scene.add(c);

  // Camera: starts high above looking down and cranes up while it rises and turns.
  const camStart = new THREE.Vector3(0.6, 4.6, 2.0);
  const camEnd = new THREE.Vector3(2.4, 7.4, 3.6);
  const look = new THREE.Vector3(0, 0, -0.6);

  return {
    update(t: number) {
      const u = Math.min(1, t / dur);
      camera.position.lerpVectors(camStart, camEnd, ease(u));
      camera.lookAt(look);
      clouds[0].position.x = -6 + t * 0.2;
      clouds[1].position.x = 8 - t * 0.15;
    },
  };
};

// ---------------------------------------------------------------- end-card

const endCardShot: ShotFactory = (ctx: ShotCtx): Shot => {
  const { scene, camera, dur } = ctx;

  // Near-black stage with a faint haze. The overlay's title text sits over the top third.
  scene.background = new THREE.Color(0x07070c);
  scene.fog = new THREE.Fog(0x07070c, 8, 30);
  scene.add(new THREE.AmbientLight(0x404058, 0.5));
  ground(scene, 0x2a2b33, 60);

  const spot = new THREE.SpotLight(0xfff2dd, 120, 0, 0.4, 0.6);
  spot.position.set(0, 9, 5);
  spot.target.position.set(0, 0.6, 0);
  scene.add(spot);
  scene.add(spot.target);

  // The hero stands heroically, fists on hips (arms out and bent forward).
  const hero = heroGnome(ctx.look);
  hero.arms.left.rotation.set(0.4, 0, 0.6);
  hero.arms.right.rotation.set(0.4, 0, -0.6);
  scene.add(hero.object);

  // The red getaway car, parked at an angle beside him.
  const car = buildPrefab('gta-getaway-car', { scale: 2.2 });
  car.position.set(2.1, 0, -0.8);
  car.rotation.y = 0.5;
  scene.add(car);

  // Aim above the hero so he sits in the lower half of the frame and the top third stays free for the title.
  const aimAt = new THREE.Vector3(0.3, 1.7, 0);
  const R = 6.4;
  return {
    update(t: number) {
      const u = Math.min(1, t / dur);
      // A slow orbit of about 25 degrees over the beat.
      const a = -0.22 + 0.44 * u;
      camera.position.set(Math.sin(a) * R, 2.0, Math.cos(a) * R);
      camera.lookAt(aimAt);
    },
  };
};

export const CALM_SHOTS: Record<CalmShotId, ShotFactory> = {
  'calm-sunset': sunsetShot,
  'calm-meadow': meadowShot,
  'end-card': endCardShot,
};
