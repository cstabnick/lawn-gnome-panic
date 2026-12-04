// Act two: the high-speed gun chase, plus the walk-away hero shot.
import * as THREE from 'three';
import type { GnomeModel } from '@lawn/gnome';
import { buildHeld, buildPrefab } from '@lawn/prefabs';
import type { ChaseShotId, Shot, ShotCtx, ShotFactory } from '../config';
import { addLights, ease, ground, heroGnome, road, skyDome } from '../sets';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
/** The convoy's pace, m/s. */
const SPEED = 38;
const CAR_SCALE = 2.2;
const HAT_BLUE = 0x1f3a7a;
const GOLDEN: [number, number] = [0x3a78c8, 0xffd9a0];
/** The hero's seat in the car's own (unscaled) space: the driver's side, feet on the floor. */
const SEAT = new THREE.Vector3(-0.62, 0.14, -0.1);

// ---------------------------------------------------------------- set

function rng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const SCENERY = ['broadleaf-tree', 'cone-pine', 'lamp', 'round-bush', 'mailbox'];

/** Roadside scenery along z, both sides, 12-20 m apart. Seeded, so every beat dresses the road the same way. */
function scatter(into: THREE.Group, z0: number, z1: number, seed: number): void {
  const rnd = rng(seed);
  for (const side of [-1, 1]) {
    for (let z = z0; z < z1; z += 12 + rnd() * 8) {
      const id = SCENERY[Math.floor(rnd() * SCENERY.length)];
      const prop = buildPrefab(id, { lights: false });
      prop.position.set(side * (7 + rnd() * 7), 0, z);
      prop.rotation.y = rnd() * TAU;
      into.add(prop);
    }
  }
}

/**
 * The set every chase beat shares: sky, low sun, ground, road and roadside. Everything that scrolls sits in the
 * returned `world` group; a shot moves that group when it wants the road to stream past.
 */
function chaseSet(scene: THREE.Scene, sky: [number, number], roadZ = 0): THREE.Group {
  const [top, bottom] = sky;
  skyDome(scene, top, bottom);
  addLights(scene, { sun: 0xffd9a0, sunIntensity: 2.4, sunDir: new THREE.Vector3(40, 22, 60) });
  ground(scene, 0x6aa84f, 1600);
  scene.fog = new THREE.Fog(bottom, 60, 400);
  const world = new THREE.Group();
  scene.add(world);
  const asphalt = road(scene, 1600, 9);
  asphalt.position.z = roadZ;
  world.add(asphalt);
  scatter(world, -200, 500, 7);
  return world;
}

// ---------------------------------------------------------------- cars

function getaway(tint?: number): THREE.Group {
  return tint === undefined
    ? buildPrefab('gta-getaway-car', { scale: CAR_SCALE })
    : buildPrefab('gta-getaway-car', { scale: CAR_SCALE, tint });
}

/** A red and a blue box on the roof, returned as their materials so a shot can flash them. */
function lightBar(car: THREE.Group): [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial] {
  const geo = new THREE.BoxGeometry(0.1, 0.07, 0.14);
  const red = new THREE.MeshBasicMaterial({ color: 0xff2a2a });
  const blue = new THREE.MeshBasicMaterial({ color: 0x2a5cff });
  const r = new THREE.Mesh(geo, red);
  r.position.set(-0.13, 0.9, 0);
  const b = new THREE.Mesh(geo, blue);
  b.position.set(0.13, 0.9, 0);
  car.add(r, b);
  return [red, blue];
}

interface Convoy {
  /** Moves as one. The hero car sits at the origin; the Hat Watch cars sit behind it. */
  group: THREE.Group;
  hero: THREE.Group;
  police: THREE.Group[];
  bars: [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial][];
}

function buildConvoy(scene: THREE.Scene, withPolice: boolean): Convoy {
  const group = new THREE.Group();
  const hero = getaway();
  group.add(hero);
  const police: THREE.Group[] = [];
  const bars: Convoy['bars'] = [];
  if (withPolice) {
    for (let i = 0; i < 2; i++) {
      const car = getaway(HAT_BLUE);
      group.add(car);
      police.push(car);
      bars.push(lightBar(car));
    }
  }
  scene.add(group);
  return { group, hero, police, bars };
}

/** Weave the Hat Watch cars (8-14 m back), flash their light bars 6 times a second. */
function tickPolice(c: Convoy, t: number): void {
  c.police.forEach((car, i) => {
    car.position.set((i === 0 ? -1.4 : 1.4) + 0.6 * Math.sin(t * 1.5 + i * 2.1), 0.03 * Math.sin(t * 20 + i), -9 - 4 * i);
    const on = Math.floor(t * 6) % 2 === 0;
    c.bars[i][0].color.setHex(on ? 0xff2a2a : 0x4a0a0a);
    c.bars[i][1].color.setHex(on ? 0x0a1a4a : 0x2a5cff);
  });
}

function spinWheels(car: THREE.Object3D, dt: number): void {
  for (let i = 0; i < 4; i++) {
    const w = car.getObjectByName(`wheel-${i}`);
    if (w) w.rotation.x += (SPEED / 0.35) * dt;
  }
}

/** The player's gnome, sitting in the car on the driver's side, leaning out of the window. */
function seatHero(car: THREE.Group, ctx: ShotCtx): GnomeModel {
  const model = heroGnome(ctx.look);
  model.object.scale.setScalar(1 / CAR_SCALE);
  model.object.position.copy(SEAT);
  model.rig.rotation.z = 0.25;
  if (model.legs) {
    model.legs.left.rotation.x = -1.4;
    model.legs.right.rotation.x = -1.4;
  }
  model.arms.left.rotation.x = -0.9;
  car.add(model.object);
  return model;
}

// ---------------------------------------------------------------- chase-road

function chaseRoad(ctx: ShotCtx): Shot {
  const { scene, camera, dur, variant, fx, sfx } = ctx;
  const world = chaseSet(scene, GOLDEN);
  const c = buildConvoy(scene, true);
  seatHero(c.hero, ctx);
  const z0 = -SPEED * dur * 0.5;
  // Variant 2 is a wheel-level side shot: the car stays put and the road streams past under it.
  const scrolls = variant === 2;
  if (variant === 0) fx.speedLines(scene, camera, dur);
  let screeched = false;
  return {
    update(t, dt) {
      const u = t / dur;
      if (variant === 0 && !screeched && u >= 0.05) {
        screeched = true;
        sfx('screech');
      }
      const cz = scrolls ? 0 : z0 + SPEED * t;
      world.position.z = scrolls ? -SPEED * t : 0;
      c.group.position.z = cz;
      tickPolice(c, t);
      c.hero.position.y = 0.03 * Math.sin(t * 20);
      spinWheels(c.hero, dt);
      if (variant === 1) {
        // Helicopter: 25 m up, 20 m to the side, tracking the convoy.
        camera.position.set(20, 25, cz);
        camera.lookAt(0, 1, cz);
      } else if (scrolls) {
        // Wheel-level, a few metres off the car: the road and scenery whip past behind it.
        camera.position.set(-4.4, 0.45, 0);
        camera.lookAt(0, 0.7, 0);
      } else {
        // Bumper height, just ahead of the hero car, looking back at it and the police behind.
        camera.position.set(Math.sin(t * 40) * 0.02, 0.6, cz + 6);
        camera.lookAt(0, 0.9, cz - 1.5);
      }
    },
  };
}

// ---------------------------------------------------------------- chase-gun

function chaseGun(ctx: ShotCtx): Shot {
  const { scene, camera, dur, variant, fx, sfx } = ctx;
  chaseSet(scene, GOLDEN);
  const c = buildConvoy(scene, true);
  const model = seatHero(c.hero, ctx);
  // Variant 1 turns the hero to face the camera (the pursuers), firing forward; otherwise he is twisted back and the
  // right arm points straight back at the pursuers.
  const reverse = variant === 1;
  const armBase = reverse ? -Math.PI / 2 : Math.PI / 2;
  model.rig.rotation.y = reverse ? Math.PI * 0.9 : -0.5;
  model.arms.right.rotation.x = armBase;
  const gun = buildHeld('gta-pistol', { scale: 2 });
  model.arms.right.add(gun);
  gun.position.set(0, -0.32, 0.02);
  // Barrel (prefab +y) flipped so it runs along the arm, out from the hand.
  gun.rotation.x = Math.PI;
  model.setEquipmentOverride?.('hand', true);

  const z0 = -SPEED * dur * 0.5;
  // Variant 2 is the montage: two quick shots. Otherwise five across the beat.
  const shotAt = (variant === 2 ? [0.25, 0.55] : [0.12, 0.27, 0.42, 0.6, 0.78]).map((f) => f * dur);
  const target = c.police[0];
  const tip = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const hood = new THREE.Vector3();
  const pending: number[] = [];
  let next = 0;
  let lastShot = -99;

  return {
    update(t, dt) {
      const cz = z0 + SPEED * t;
      c.group.position.z = cz;
      tickPolice(c, t);
      c.hero.position.y = 0.03 * Math.sin(t * 20);
      spinWheels(c.hero, dt);
      c.group.updateMatrixWorld(true);

      tip.copy(gun.localToWorld(new THREE.Vector3(0, 0.2, 0)));
      hood.copy(target.localToWorld(new THREE.Vector3(0, 0.5, 0.8)));
      dir.subVectors(hood, tip).normalize();

      while (next < shotAt.length && t >= shotAt[next]) {
        fx.muzzle(scene, tip.clone(), dir.clone());
        sfx('shot');
        pending.push(t + 0.08);
        lastShot = t;
        next++;
      }
      for (let i = pending.length - 1; i >= 0; i--) {
        if (t >= pending[i]) {
          // Rounds hit the bonnet and bumper only; the gnomes are never hit.
          fx.sparks(scene, hood.clone());
          sfx('hit');
          pending.splice(i, 1);
        }
      }
      // Arm recoil, kicked 0.3 rad and decaying after each shot.
      model.arms.right.rotation.x = armBase - 0.3 * Math.exp(-(t - lastShot) * 14);

      if (variant === 1) {
        // Reverse angle: from above the lead police car's bonnet (high enough to clear the hero's own roof), looking
        // forward at the hero firing back at us.
        camera.position.set(-2.6, 1.9, cz - 7);
        camera.lookAt(-0.6, 1.1, cz + 0.3);
      } else if (variant === 2) {
        // Tight on the gun hand and the hero's face.
        const head = model.object.localToWorld(new THREE.Vector3(0, 1.0, 0));
        const mid = tip.clone().lerp(head, 0.5);
        camera.position.set(mid.x - 1.4, mid.y + 0.3, mid.z + 1.0);
        camera.lookAt(mid);
      } else {
        // Over the shoulder: from beside and just ahead of the driver's side, looking back past him.
        camera.position.set(-3.4, 1.6, cz + 2.2);
        camera.lookAt(-0.4, 1.1, cz - 2.5);
      }
    },
  };
}

// ---------------------------------------------------------------- chase-jump

/** Time runs at full speed up to u 0.3, at 0.2x from 0.4 to 0.8, and back to full by 0.9. */
function slowMo(u: number): number {
  if (u < 0.3) return 1;
  if (u < 0.4) return 1 - 0.8 * ease((u - 0.3) / 0.1);
  if (u < 0.8) return 0.2;
  if (u < 0.9) return 0.2 + 0.8 * ease((u - 0.8) / 0.1);
  return 1;
}

function chaseJump(ctx: ShotCtx): Shot {
  const { scene, camera, dur, variant, fx, sfx } = ctx;
  const world = chaseSet(scene, GOLDEN, -800); // the road ends at z = 0
  const RAMP_Y = 0.62; // the lip of the ramp, at z = 0
  const RAMP_SLOPE = Math.tan(12 * DEG);
  const ramp = new THREE.Mesh(
    new THREE.BoxGeometry(8, 0.4, 3.2),
    new THREE.MeshStandardMaterial({ color: 0x8a8a90, roughness: 0.9 }),
  );
  ramp.rotation.x = -12 * DEG;
  ramp.position.set(0, 0.1, -1.5);
  world.add(ramp);

  const c = buildConvoy(scene, false);
  const hero = seatHero(c.hero, ctx);

  const FLY = 30; // metres covered in the air
  const H = 3.5; // extra height of the arc
  // Simulated seconds from launch (u 0.3) to landing (u 0.9).
  let air = 0;
  const N = 600;
  for (let i = 0; i < N; i++) air += slowMo(0.3 + ((i + 0.5) / N) * 0.6) * (0.6 / N);
  air *= dur;
  const launchSim = 0.3 * dur;

  let simT = 0;
  let landed = false;
  return {
    update(t, dt) {
      const u = t / dur;
      simT += dt * slowMo(u);
      let y = 0;
      let z = 0;
      let pitch = 0;
      let roll = 0;
      if (simT < launchSim) {
        // On the road, then up the ramp.
        z = SPEED * (simT - launchSim);
        if (z > -3.2) {
          y = Math.max(0, RAMP_Y + z * RAMP_SLOPE);
          pitch = z < 0 ? -12 * DEG : 0;
        }
      } else {
        const p = (simT - launchSim) / air;
        if (p < 1) {
          z = FLY * p;
          y = RAMP_Y * (1 - p) + 4 * H * p * (1 - p);
          const dy = -RAMP_Y + 4 * H * (1 - 2 * p);
          pitch = -Math.atan2(dy, FLY);
          roll = 0.08 * Math.sin(p * TAU);
        } else {
          z = FLY + SPEED * (simT - launchSim - air);
          y = 0;
          if (!landed) {
            landed = true;
            fx.puff(scene, new THREE.Vector3(0, 0, FLY), 3);
            sfx('hit');
          }
        }
      }
      c.group.position.set(0, y, z);
      c.group.rotation.set(pitch, 0, roll);
      spinWheels(c.hero, dt);

      // The hero, half out of the window, raises his left arm in a calm thumbs-up as the car leaves the ramp.
      const raise = ease((u - 0.2) / 0.25);
      hero.arms.left.rotation.x = -0.9 - 1.6 * raise;
      hero.arms.left.rotation.z = -0.3 * raise;

      if (variant === 1) {
        // From under the car as it flies overhead.
        camera.position.set(0.8, 0.12, FLY * 0.5);
        camera.lookAt(0, y + 0.4, z);
      } else {
        // Side-on, low, tracking.
        camera.position.set(-7, 1.0 + Math.max(0, y) * 0.6, z + 1);
        camera.lookAt(0, 0.9 + y * 0.9, z);
      }
    },
  };
}

// ---------------------------------------------------------------- chase-hero

function chaseHero(ctx: ShotCtx): Shot {
  const { scene, camera, dur, look, fx, sfx } = ctx;
  const world = chaseSet(scene, [0x6a4a8a, 0xff9a50]);
  const hero = heroGnome(look);
  scene.add(hero.object);
  // The getaway car, parked 8 m behind the hero's start point.
  const car = getaway();
  car.position.set(0, 0, -8);
  world.add(car);

  const WALK = 1.4; // m/s, a normal walk
  const STRIDE = TAU * 1.8; // stride cycles per second
  const BASE_DIST = 4.5;
  const boomAt = 0.15 * dur;
  let boomed = false;
  let nextFire = 0;
  const firePoint = (): THREE.Vector3 => car.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1, 0));

  return {
    update(t) {
      const u = Math.min(1, t / dur);
      // He walks toward the camera: the road, the roadside and the car slide back under him.
      world.position.z = -WALK * t;
      const ph = t * STRIDE;
      if (hero.legs) {
        hero.legs.left.rotation.x = Math.sin(ph) * 0.5;
        hero.legs.right.rotation.x = -Math.sin(ph) * 0.5;
      }
      hero.arms.left.rotation.x = -Math.sin(ph) * 0.45;
      hero.arms.right.rotation.x = Math.sin(ph) * 0.45;

      if (!boomed && t >= boomAt) {
        boomed = true;
        fx.explosion(scene, firePoint(), 5);
        sfx('boom');
        car.visible = false;
        nextFire = t + 0.6;
      }
      while (boomed && t >= nextFire) {
        fx.explosion(scene, firePoint(), 2);
        fx.puff(scene, firePoint(), 2);
        nextFire += 0.6;
      }

      // Low camera, pulling back as he comes; the lens narrows so he stays the same size in frame.
      const dist = BASE_DIST + 1.5 * u;
      camera.position.set(0, 0.7, dist);
      camera.lookAt(0, 0.75, 0);
      camera.fov = (2 * Math.atan((Math.tan(25 * DEG) * BASE_DIST) / dist)) / DEG;
      camera.updateProjectionMatrix();
    },
  };
}

// ---------------------------------------------------------------- export

export const CHASE_SHOTS: Record<ChaseShotId, ShotFactory> = {
  'chase-road': chaseRoad,
  'chase-gun': chaseGun,
  'chase-jump': chaseJump,
  'chase-hero': chaseHero,
};
