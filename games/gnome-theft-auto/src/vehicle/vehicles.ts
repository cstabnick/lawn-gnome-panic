import { clamp } from '../core/math';
// Mower models and driving / flying physics for Gnome Theft Auto. Damage, headlights, per-frame mesh sync and vehicle bumps
// live in vehicleDamage.ts, headlights.ts, vehicleSync.ts and vehicleCollide.ts; they are re-exported below.
import * as THREE from 'three';
import { buildPrefab, colorOf, getPrefab, setPrefabDamage } from '@lawn/prefabs';
import { FLY, GROUND_DRAG, MOWER_TINTS, VEHICLES } from '../config';
import { play } from '../engine/audio';
import { clampToWorld, sweepCapsuleBoxes, vehicleCapsule, wallBounce } from './collide';
import { seatPos } from './seats';
import { coverLift } from './seatCover';
import { surfaceAt } from '../terrain/surfaces';
import { aboveGround, groundAt, heightAt, normalAt } from '../terrain/terrain';
import { floatHeight, initBoat, stepBoat } from './boats';
import { checkSink } from './swim';
import { hopVelocity, SKIM, skimSurfaceAt, stepSkim } from './skim';
import { GLAZE_KINDS, isCraftKind } from './kinds';
import { initAir, PLANE_REVERSE_FRAC } from '../craft/flight';
import { stepAircraft } from '../craft/aircraft';
import { registerDriveControls } from './driveGrips';
import { waterlogSpeedMult } from './waterlog';
import { hideLostParts, stripLooseParts } from './debris';
import {
  attachLoadout, buildGlazeBody, defaultLoadout, normalizeLoadout, resolveBodyPrefab, type GlazeRig, type Loadout,
} from '@lawn/glaze';
import type { DriveControls, Vehicle, VehicleKind, World } from '../types';
import { buildHeadlights } from './headlights';
import { CRASH_MIN, CRASH_SCALE, damageVehicle, knockParts, pivotsById, capturePivots } from './vehicleDamage';
import { syncVehicleMesh } from './vehicleSync';
import { chassisOf } from './vehicleCollide';

export { CRASH_MIN, CRASH_SCALE, setDamageHook, setPartsHooks, knockParts, damageLevelFor, damageVehicle, explodeVehicle, mendVehicle, repairVehicle } from './vehicleDamage';
export type { PartsHooks } from './vehicleDamage';
export { HEADLIGHT_DUSK, headlightThreshold, setVehicleHeadlights, setDoorOpen } from './headlights';
export { beginVehicleFrame, syncVehicleMesh } from './vehicleSync';
export { setNpcChassisLookup, chassisOf, collideVehicles, stepKnock, removeVehicle } from './vehicleCollide';

// The Pay 'n' Glaze mounts and every vehicle's driving control (driveGrips.ts): body variants must exist before the first build.
registerDriveControls();

let nextId = 1;

/** Repaint a vehicle: rebuilds the prefab body with the new tint, preserving damage stage and pivots. */
export function repaintVehicle(v: Vehicle, tint: number): void {
  if (v.exploded) return;
  if (v.rig && v.look) {
    setVehicleLook(v, { ...v.look, paint: tint });
    return;
  }
  v.tint = tint;
  const oldBody = v.object.children[0] as THREE.Group | undefined;
  const old = pivotsById.get(v.id);
  if (oldBody) v.object.remove(oldBody);
  const body = buildPrefab(resolveBodyPrefab(v.spec.prefab), { scale: v.spec.scale, tint });
  if (v.damage > 0 && body.userData.damage !== undefined) {
    setPrefabDamage(body, v.damage);
    stripLooseParts(body);
  }
  body.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  v.object.add(body);
  // Keep the body the first child (code reads v.object.children[0]).
  v.object.children.splice(v.object.children.indexOf(body), 1);
  v.object.children.unshift(body);
  pivotsById.set(v.id, capturePivots(body, old?.rotorSpin ?? 0, old?.propSpin ?? 0));
}

/** Ground vehicles Pay 'n' Glaze dresses (GLAZE_KINDS). Flyers and boats keep the old build path. */
const dressed = (spec: Vehicle['spec']): boolean => GLAZE_KINDS.includes(spec.kind);

/** The four kinds the game always tinted with the caller's colour; the other dressed kinds keep their prefab's own colours, whatever tint a caller passes (it was never drawn for them). */
const TINTED_KINDS: readonly string[] = ['push-bike', 'ride-on', 'zero-turn', 'lowrider', 'golf-cart', 'dirt-bike'];

/** The paint a dressed vehicle starts in: the tinted kinds wear the caller's tint (else the first mower tint); the rest wear their prefab's own tint, so they look exactly as before. */
function stockPaint(spec: Vehicle['spec'], tint?: number): number {
  if (TINTED_KINDS.includes(spec.kind)) return tint ?? MOWER_TINTS[0];
  const t = getPrefab(spec.prefab)?.tint;
  return typeof t === 'number' ? t : t === undefined ? 0xffffff : colorOf(t);
}

export function createVehicle(scene: THREE.Scene, kind: VehicleKind, x: number, z: number, yaw: number, tint?: number): Vehicle {
  const spec = VEHICLES[kind];
  const object = new THREE.Group();
  const isDressed = dressed(spec);
  let colour: number;
  let look: Loadout | undefined;
  let body: THREE.Group;
  if (isDressed) {
    // v.tint keeps its old meaning (the caller's colour, or the first mower tint); the look starts in what the model really wears.
    colour = tint ?? MOWER_TINTS[0];
    look = defaultLoadout(stockPaint(spec, tint));
    body = buildGlazeBody(spec.prefab, { scale: spec.scale });
  } else {
    colour = tint ?? MOWER_TINTS[0];
    // resolveBodyPrefab: the body variant with the driver's control (driveGrips.ts), when the kind has one.
    const id = resolveBodyPrefab(spec.prefab);
    body = TINTED_KINDS.includes(spec.kind)
      ? buildPrefab(id, { scale: spec.scale, tint: colour })
      : buildPrefab(id, { scale: spec.scale });
  }
  body.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  let rig: GlazeRig | undefined;
  if (look) {
    rig = attachLoadout(body, spec.prefab, look, { pulse: kind === 'lowrider' });
    // The rig's own meshes cast shadows too.
    body.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = true;
    });
  }
  object.add(body);
  // A dressed vehicle's lamps live in its rig (inside the body shell); the others get the stock headlight group.
  const headlights = rig ? rig.lights : spec.flies ? undefined : buildHeadlights(spec.radius);
  if (!rig && headlights) object.add(headlights);
  scene.add(object);

  const id = nextId++;
  pivotsById.set(id, capturePivots(body, 0, 0));

  const v: Vehicle = {
    id, kind, spec, x, y: heightAt(x, z), z, yaw, speed: 0, vy: 0, driver: 'none', tint: colour, object,
    rider: null, riderLook: null, wheelSpin: 0, steerVis: 0, hp: 1, damage: 0, lastHit: 0,
    boost: 100, slideX: 0, slideZ: 0, headlights, home: { x, z, yaw },
  };
  if (look && rig) {
    v.look = look;
    v.rig = rig;
  }
  // Every ground mower's engine has its own note, a few percent either way (fleet.ts variants set a wider one).
  if (!spec.flies && !spec.boat) v.enginePitch = 0.93 + Math.random() * 0.14;
  if (spec.boat) {
    // Boats float on the water (boats.ts), not on the bed.
    v.boat = initBoat(v);
    v.y = floatHeight(v) ?? v.y;
  }
  if (spec.air) v.air = initAir();
  syncVehicleMesh(v, 0);
  return v;
}

export function stepVehicle(v: Vehicle, c: DriveControls, dt: number, world: World): void {
  if (v.exploded) {
    // A wreck sits where it blew up (a flyer drops to the ground).
    v.speed = 0;
    v.vy = 0;
    v.boostActive = false;
    if (v.headlights) v.headlights.visible = false;
    const g = groundAt(v.x, v.z, v.y);
    if (v.y > g) v.y = Math.max(g, v.y - 18 * dt);
    return;
  }
  // Conked out in deep water (swim.ts stepSunk brings it back later).
  if (v.sunk) { v.speed = 0; v.vy = 0; v.boostActive = false; return; }
  if (v.hopT && v.hopT > 0) v.hopT = Math.max(0, v.hopT - dt);
  if (v.slickCooldown && v.slickCooldown > 0) v.slickCooldown = Math.max(0, v.slickCooldown - dt);
  if (v.hornCooldown && v.hornCooldown > 0) v.hornCooldown = Math.max(0, v.hornCooldown - dt);
  if (v.spec.boat) {
    // Boats (boats.ts) move, float and collide themselves.
    stepBoat(v, c, dt, world);
    v.steerVis += (c.steer - v.steerVis) * Math.min(1, 8 * dt);
    return;
  }
  if (v.spec.air) {
    // Aircraft fly on craft/flight.ts (through craft/aircraft.ts).
    stepAircraft(v, c, dt, world, damageVehicle);
    v.steerVis += (c.steer - v.steerVis) * Math.min(1, 8 * dt);
    return;
  }
  if (v.spec.fixedWing && v.driver === 'player') stepPilotedPlane(v, c, dt);
  else stepOther(v, c, dt, world);
  moveVehicle(v, dt, world);
  checkSink(v);
  v.steerVis += (c.steer - v.steerVis) * Math.min(1, 8 * dt);
}

/** A piloted Crop Duster: it needs airspeed to lift off and to stay up, and stalls and sinks when too slow. */
function stepPilotedPlane(v: Vehicle, c: DriveControls, dt: number): void {
  const spec = v.spec;
  // VEHICLES.plane.stallSpeed; a fixed-wing spec always sets it.
  const stall = spec.stallSpeed ?? 22;
  const ceiling = spec.ceiling ?? FLY.ceiling;
  const g = groundAt(v.x, v.z, v.y);
  const air = v.y - g > 0.05;

  // Throttle. In the air planes never reverse; on the ground, nearly stopped, the brake backs them up slowly.
  const backMax = PLANE_REVERSE_FRAC * spec.maxSpeed;
  if (c.throttle > 0) v.speed = Math.min(spec.maxSpeed, v.speed + spec.accel * c.throttle * dt);
  else if (c.throttle < 0) {
    if (!air && v.speed <= 1) v.speed = Math.max(-backMax, v.speed - 0.15 * spec.accel * -c.throttle * dt);
    else v.speed = Math.max(0, v.speed - 1.5 * spec.accel * dt);
  } else v.speed *= Math.pow(air ? 0.93 : 0.5, dt);

  // Vertical. Lift authority grows from 0 at 0.7 stall to full at stall.
  const auth = clamp((v.speed - 0.7 * stall) / (0.3 * stall), 0, 1);
  let target = 0;
  if (c.lift > 0) target = c.lift * FLY.planeClimb * auth;
  else if (c.lift < 0 && air) target = c.lift * FLY.planeClimb;
  // On the ground a plane only lifts off once it is at stall speed.
  if (!air && v.speed < stall) target = 0;
  // Below stall in the air the nose drops and the plane sinks.
  if (air && v.speed < stall) target = Math.min(target, -FLY.stallSink * (1 - v.speed / stall));
  v.vy += (target - v.vy) * Math.min(1, 2.5 * dt);

  v.y += v.vy * dt;
  if (v.y <= g) {
    // Hard landing: lose most of the speed and bump.
    if (air && Math.abs(v.vy) > 9) {
      v.speed *= 0.4;
      play('bump');
    }
    v.y = g;
    v.vy = 0;
  } else if (v.y >= Math.max(ceiling, g + 5)) {
    v.y = Math.max(ceiling, g + 5);
    v.vy = 0;
  }

  // Steering: no turning while nearly stopped, and none on the ground below speed 3.
  const aSpeed = Math.abs(v.speed);
  const gate = !air ? (aSpeed >= 3 ? clamp(aSpeed / stall, 0, 1) : aSpeed > 0.3 ? 0.35 : 0) : clamp(v.speed / stall, 0, 1);
  v.yaw -= c.steer * spec.turnRate * dt * gate * (v.speed < 0 ? -1 : 1);
}

/** Arcade ground vehicles in the air (ramp jumps, hops): downward pull in m/s^2. Landing snaps to the ground, no bounce. */
export const ARCADE_AIR = { gravity: 30 };

/** Every vehicle that is not a piloted plane: ground vehicles, the Whirligig, and unpiloted flyers. */
function stepOther(v: Vehicle, c: DriveControls, dt: number, world: World): void {
  const spec = v.spec;
  const flying = spec.flies;
  const onGround = !flying && aboveGround(v.x, v.y, v.z) <= 0.15;
  const surf = onGround ? surfaceAt(v.x, v.z, world, v.kind) : null;
  const boostOn = !!v.boostActive && !flying && v.driver === 'player';
  const maxSpd = spec.maxSpeed * (surf?.speedMult ?? 1) * (boostOn ? 1.32 : 1) * waterlogSpeedMult(v);
  const acc = spec.accel * (surf?.accelMult ?? 1) * (boostOn ? 1.6 : 1);
  const turnRate = spec.turnRate * (surf?.turnMult ?? 1);
  let g = groundAt(v.x, v.z, v.y);

  // Skimming across deep water at speed (skim.ts): the water surface is the floor, no engine drive, speed bleeds, hops.
  let skimming = false;
  if (!flying && !v.sunk && !v.exploded) {
    skimming = stepSkim(v, Math.abs(v.speed), v.y, Math.abs(v.speed) * dt, dt);
    if (skimming) {
      g = Math.max(g, skimSurfaceAt(v.x, v.z) ?? g);
      if (v.skim?.event === 'bounce') { v.vy = hopVelocity(v.speed); v.speed *= SKIM.hopKeep; }
      v.speed *= SKIM.dragPerS ** dt;
    }
  }

  // Vertical (flyers only).
  if (flying) {
    if (v.driver === 'player') v.vy += (c.lift * FLY.climb - v.vy) * Math.min(1, 3 * dt);
    else v.vy -= FLY.gravity * dt;
    v.y += v.vy * dt;
    const ceiling = Math.max(spec.ceiling ?? FLY.ceiling, g + 5);
    if (v.y <= g) { v.y = g; v.vy = 0; }
    else if (v.y >= ceiling) { v.y = ceiling; v.vy = 0; }
  } else if (v.y > g || v.vy > 0) {
    // Lowrider hydraulic hop / trip-mine fling arc on ground vehicles.
    v.vy -= ARCADE_AIR.gravity * dt;
    v.y += v.vy * dt;
    if (v.y <= g) {
      v.y = g;
      v.vy = 0;
    }
  } else {
    v.y = g;
    v.vy = 0;
  }

  // Gentle gravity down a slope for a driven ground vehicle on the ground (exactly 0 on level ground).
  if (onGround && v.driver !== 'none') {
    const n = normalAt(v.x, v.z);
    v.speed += 9.8 * 0.5 * (n.x * Math.sin(v.yaw) + n.z * Math.cos(v.yaw)) * dt;
  }

  // Forward / reverse / coasting. A flyer only gets its throttle above the pad (it can lift off from the pad, nothing more).
  const drag = flying ? FLY.drag : GROUND_DRAG;
  const canDrive = !flying || aboveGround(v.x, v.y, v.z) > 0.3;
  if (skimming && c.throttle >= 0) {
    // No engine drive and no coasting drag on the water: only the skim drag above slows it.
  } else if (c.throttle > 0 || boostOn) {
    const th = boostOn ? Math.max(0.85, c.throttle) : c.throttle;
    if (canDrive) v.speed = Math.min(maxSpd, v.speed + acc * th * dt);
  } else if (c.throttle < 0) {
    if (v.speed > 0.5) v.speed = Math.max(0, v.speed - 2 * acc * dt);
    else if (canDrive) v.speed = Math.max(-0.4 * maxSpd, v.speed - acc * -c.throttle * dt);
  } else {
    v.speed *= Math.pow(drag, dt);
    if (v.speed > maxSpd) v.speed += (maxSpd - v.speed) * Math.min(1, 3 * dt);
  }
  // An unpiloted plane falls and bleeds its speed.
  if (spec.fixedWing) v.speed *= Math.pow(0.5, dt);

  // Steering: the yaw rate needs grip from rolling speed, except the zero-turn and flyers, which always have it.
  const grip = spec.kind === 'zero-turn' || flying ? 1 : Math.min(1, Math.abs(v.speed) / 4);
  v.yaw -= c.steer * turnRate * dt * grip * (skimming ? SKIM.steer : 1) * Math.sign(v.speed || 1);

  // Lateral surface slide on ice, snow, or loose sand when turning at speed.
  if (surf && surf.lateralGrip < 0.95 && Math.abs(v.speed) > 4 && Math.abs(c.steer) > 0.1) {
    const slidePush = c.steer * v.speed * (1 - surf.lateralGrip) * 0.55 * dt;
    v.slideX = (v.slideX ?? 0) + Math.cos(v.yaw) * slidePush;
    v.slideZ = (v.slideZ ?? 0) - Math.sin(v.yaw) * slidePush;
  }
  const latDecay = Math.exp(-(surf?.lateralGrip ?? 1) * 7 * dt);
  v.slideX = (v.slideX ?? 0) * latDecay;
  v.slideZ = (v.slideZ ?? 0) * latDecay;
}

/** Move along forward, collide with boxes (flyers above a box pass over it), then keep inside the world. */
function moveVehicle(v: Vehicle, dt: number, world: World): void {
  // A ground vehicle that is not airborne (before the move) follows the hill after it.
  const grounded = !v.spec.flies && !v.skim?.active && v.vy <= 0 && aboveGround(v.x, v.y, v.z) <= 0.15;
  const x0 = v.x, z0 = v.z;
  // Move along forward + any lateral surface slide. y stays where the vertical step left it.
  v.x += (Math.sin(v.yaw) * v.speed + (v.slideX ?? 0)) * dt;
  v.z += (Math.cos(v.yaw) * v.speed + (v.slideZ ?? 0)) * dt;

  // Collide with boxes along the whole move (flyers above a box pass over it), then keep inside the world.
  const sw = sweepCapsuleBoxes(x0, z0, v.x, v.z, v.yaw, vehicleCapsule(v.spec), world.boxes, v.y);
  v.x = sw.x;
  v.z = sw.z;
  if (sw.hit) {
    const vel = { x: Math.sin(v.yaw) * v.speed + (v.slideX ?? 0), z: Math.cos(v.yaw) * v.speed + (v.slideZ ?? 0) };
    // The Dewdrop is a rubbery ball: it rebounds off walls and kerbs keeping about 45% of the speed.
    const b = v.kind === 'bubble-mobile' ? wallBounce(vel.x, vel.z, sw.nx, sw.nz, 0.45, 0.2) : wallBounce(vel.x, vel.z, sw.nx, sw.nz);
    v.speed = b.vx * Math.sin(v.yaw) + b.vz * Math.cos(v.yaw);
    v.slideX = 0;
    v.slideZ = 0;
    if (v.driver === 'player' && b.impact > 6) play('bump');
    if (b.impact > CRASH_MIN) damageVehicle(v, (b.impact - CRASH_MIN) / CRASH_SCALE);
    knockParts(v, -sw.nx, -sw.nz, b.impact);
  }
  const kept = clampToWorld(v.x, v.z, world.half, v.spec.radius);
  v.x = kept.x;
  v.z = kept.z;
  if (kept.hit) v.speed *= 0.5;
  if (grounded) v.y = groundAt(v.x, v.z, v.y);
}

/** World position of a seat (rider feet): 0 = the driver's, 1.. = a passenger seat. A lifted or slammed body moves the seat with it. */
export function seatWorld(v: Vehicle, out: THREE.Vector3, seat = 0): THREE.Vector3 {
  v.object.updateMatrixWorld();
  const [x, y, z] = seatPos(v.spec, seat);
  return v.object.localToWorld(out.set(x, y + (v.rig?.seatLift ?? 0) + coverLift(v, seat), z));
}

/** Where a gnome stands after getting off: beside the driver's left side, on the ground. */
export function exitPoint(v: Vehicle): { x: number; z: number } {
  const d = v.spec.radius + 0.8;
  return { x: v.x + Math.cos(v.yaw) * d, z: v.z - Math.sin(v.yaw) * d };
}

// ---- Special vehicle gimmicks (Issue 3B) ---------------------------------------------------------------------------
/** Trigger a smooth hydraulic hop on the Ride-On Lowrider. Returns true if it hopped. */
export function hopLowrider(v: Vehicle): boolean {
  if (v.kind !== 'lowrider' || aboveGround(v.x, v.y, v.z) > 0.08 || (v.hopT ?? 0) > 0) return false;
  v.hopT = 0.65;
  v.shockAbsorb = true;
  v.vy = 7.5;
  if (v.sim) v.sim.ctrl.body.vel.y += 5.5;
  return true;
}

interface MulchSlick {
  mesh: THREE.Mesh;
  x: number;
  z: number;
  ownerId: number;
  life: number;
}

const slicks: MulchSlick[] = [];
const SLICK_GEO = new THREE.CylinderGeometry(1.7, 1.85, 0.08, 12);
const SLICK_MAT = new THREE.MeshLambertMaterial({ color: 0x4a3319 });

/** Drop a 6-second compost slick behind a Mulch-Spreader Mower. */
export function dropMulchSlick(scene: THREE.Scene, v: Vehicle): boolean {
  if (v.kind !== 'mulch-spreader' || (v.slickCooldown ?? 0) > 0) return false;
  v.slickCooldown = 1.0;
  const x = v.x - Math.sin(v.yaw) * (v.spec.radius + 0.8);
  const z = v.z - Math.cos(v.yaw) * (v.spec.radius + 0.8);
  const mesh = new THREE.Mesh(SLICK_GEO, SLICK_MAT);
  mesh.position.set(x, heightAt(x, z) + 0.04, z);
  scene.add(mesh);
  slicks.push({ mesh, x, z, ownerId: v.id, life: 6 });
  return true;
}

/** Tick active compost slicks and spin out any non-owner ground vehicle crossing them. */
export function updateMulchSlicks(dt: number, vehicles: Vehicle[]): void {
  for (let i = slicks.length - 1; i >= 0; i--) {
    const s = slicks[i];
    s.life -= dt;
    if (s.life <= 0) {
      s.mesh.removeFromParent();
      slicks.splice(i, 1);
      continue;
    }
    if (s.life < 1) s.mesh.scale.setScalar(Math.max(0.05, s.life));
    for (const v of vehicles) {
      if (v.id === s.ownerId || v.spec.flies || aboveGround(v.x, v.y, v.z) > 0.5 || v.exploded) continue;
      if (Math.hypot(v.x - s.x, v.z - s.z) <= 2.2) {
        const sign = (v.id % 2 === 0 ? 1 : -1) * 3.5;
        const sd = chassisOf(v);
        if (sd) {
          sd.ctrl.body.angVel.y = Math.max(-4, Math.min(4, sd.ctrl.body.angVel.y + sign * dt * 8));
        } else {
          const k = v.knock ?? (v.knock = { x: 0, z: 0, spin: 0 });
          k.spin = sign;
          k.x += -Math.cos(v.yaw) * 2.5;
          k.z += Math.sin(v.yaw) * 2.5;
        }
      }
    }
  }
}

/** Dress a vehicle in `look` (paint, wheels, lamps, ride height...). Ground vehicles drive their @lawn/glaze rig; flyers and boats only record it. Keeps `v.tint === look.paint`. */
export function setVehicleLook(v: Vehicle, look: Loadout): void {
  const before = v.tint;
  const next = normalizeLoadout(look, v.tint);
  if (v.exploded) return;
  v.look = next;
  v.tint = next.paint;
  if (!v.rig) {
    // Boats and aircraft have no glaze rig: a new paint re-tints the prefab body.
    if (isCraftKind(v.kind) && next.paint !== before) repaintVehicle(v, next.paint);
    hideLostParts(v);
    return;
  }
  v.rig.set(next);
  // The rig keeps the wheel groups but moves the shell, so pick the pivots up again.
  const body = v.object.children[0] as THREE.Group | undefined;
  if (body) {
    const old = pivotsById.get(v.id);
    pivotsById.set(v.id, capturePivots(body, old?.rotorSpin ?? 0, old?.propSpin ?? 0));
  }
  // A re-dress must not bring back parts knocked off.
  hideLostParts(v);
}
