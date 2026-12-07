// Vehicle damage, hit-point repair and the part-knock hooks (moved verbatim from vehicles.ts). Pivot capture lives here too:
// the body's named pivots are read by vehicleSync.ts, headlights.ts and vehicles.ts.
import * as THREE from 'three';
import { getPrefab, prefabDamageLevels, setPrefabDamage } from '@lawn/prefabs';
import { clearWaterlog } from './waterlog';
import { forgetLostParts, hideLostParts, restoreLostParts, stripLooseParts } from './debris';
import type { Vehicle } from '../types';

/** Named pivots of one vehicle's body (any may be missing for a given prefab). */
export interface Pivots {
  /** wheel-0 .. wheel-3 (index 2 and 3 are the front wheels). */
  wheels: (THREE.Object3D | undefined)[];
  blade?: THREE.Object3D;
  handle?: THREE.Object3D;
  steer?: THREE.Object3D;
  reel?: THREE.Object3D;
  /** The Dewdrop's clear ball: rolls with the distance driven while the seat frame stays upright. */
  ball?: THREE.Object3D;
  rotor?: THREE.Object3D;
  tailRotor?: THREE.Object3D;
  /** A fixed-wing plane's propeller (spins about its local z axis). */
  prop?: THREE.Object3D;
  /** Closed vehicles' door hinges, by pivot name (door-left, door-right). */
  doors: Partial<Record<string, THREE.Object3D>>;
  /** Main rotor spin, rad/s; eases to 0 after the pilot leaves and the flyer lands. */
  rotorSpin: number;
  /** Propeller spin, rad/s. */
  propSpin: number;
}

export const pivotsById = new Map<number, Pivots>();

export const ROTOR_SPIN = 30;
/** Rotor slows from ROTOR_SPIN to 0 over 2 s. */
export const ROTOR_SPIN_DOWN = ROTOR_SPIN / 2;
/** Propeller spins up to PROP_SPIN and winds down to 0 over 2 s. */
export const PROP_SPIN = 40;
export const PROP_SPIN_DOWN = PROP_SPIN / 2;
export const WHEEL_RADIUS = 0.3;
/** The Dewdrop's ball radius in world metres (prefab 0.73 x scale 1.5), so the roll matches the distance driven. */
export const BALL_ROLL_RADIUS = 1.1;
/** A wall hit below this speed (units/s) does no damage; above it, each unit of speed over costs 1/CRASH_SCALE of the hit points. */
export const CRASH_MIN = 5;
export const CRASH_SCALE = 45;

/** A named pivot group (a prefab pivot is a Group; a plain part that shares the name, like the teacup's 'handle' ring, is a Mesh and must not turn). */
function pivotNamed(body: THREE.Object3D, name: string): THREE.Object3D | undefined {
  const o = body.getObjectByName(name);
  return o && !(o as THREE.Mesh).isMesh ? o : undefined;
}

export function capturePivots(body: THREE.Object3D, rotorSpin: number, propSpin: number): Pivots {
  const handle = pivotNamed(body, 'handle');
  const steer = pivotNamed(body, 'steer');
  // driverHands.ts reads the pivot the driver's control turns on from here (picked up again after every rebuild).
  body.userData.controlPivot = steer ?? handle;
  // A damage stage may have bent the control (a morph): poseControl turns it on top of that rest pose.
  for (const o of [steer, handle]) if (o && !o.userData.restQ) o.userData.restQ = o.quaternion.clone();
  return {
    wheels: ['wheel-0', 'wheel-1', 'wheel-2', 'wheel-3'].map((n) => body.getObjectByName(n)),
    blade: body.getObjectByName('blade'),
    handle,
    steer,
    reel: body.getObjectByName('reel'),
    ball: body.getObjectByName('ball'),
    rotor: body.getObjectByName('rotor'),
    tailRotor: body.getObjectByName('tail-rotor'),
    prop: body.getObjectByName('prop'),
    doors: { 'door-left': body.getObjectByName('door-left'), 'door-right': body.getObjectByName('door-right') },
    rotorSpin,
    propSpin,
  };
}

// ---- Damage: hit points drive the prefab's damage level (see PrefabDef.damage in @lawn/prefabs). ---------------------
type DamageHook = (v: Vehicle, level: number, stageName: string) => void;
let damageHook: DamageHook | null = null;
/** Called when a vehicle reaches a new damage level (the game toasts it for the player's own mower). */
export function setDamageHook(h: DamageHook | null): void { damageHook = h; }

/** Parts coming off (fleetRuntime.ts wires these to debris.ts, so a broken-off wheel is a real object that falls and rests on the ground). */
export interface PartsHooks {
  /** A damage level is about to RISE from `fromLevel` to `toLevel`: `body` (the prefab root) still has every part of `fromLevel`. */
  beforeDamage(v: Vehicle, body: THREE.Group, fromLevel: number, toLevel: number): void;
  /** v was just blown up (explodeVehicle), before its materials are charred. */
  exploded(v: Vehicle): void;
  /** A hard hit on v's side (nx, nz), a unit direction from the vehicle centre toward the hit, at `impact` m/s. */
  knock?(v: Vehicle, nx: number, nz: number, impact: number): void;
}
let partsHooks: PartsHooks | null = null;
export function setPartsHooks(h: PartsHooks | null): void { partsHooks = h; }

/** A hard hit on v's side (nx, nz) toward the hit: a loose part may come off there (the hooks decide). Exploded wrecks skip it. */
export function knockParts(v: Vehicle, nx: number, nz: number, impact: number): void {
  if (v.exploded) return;
  partsHooks?.knock?.(v, nx, nz, impact);
}

/** Damage level for a hit-point fraction: with n stages, hp 1 is level 0 and the levels split the rest evenly (0 hp = wrecked). */
export function damageLevelFor(hp: number, stages: number): number {
  if (hp <= 0) return stages;
  return Math.min(stages, Math.floor((1 - hp) * (stages + 1)));
}

function applyDamageLevel(v: Vehicle, level: number): void {
  const body = v.object.children[0] as THREE.Group | undefined;
  if (!body || body.userData.damage === undefined) return;
  const old = pivotsById.get(v.id);
  if (level > v.damage) partsHooks?.beforeDamage(v, body, v.damage, level);
  setPrefabDamage(body, level);
  // Parts a stage only lays beside the model (a fallen tyre) would ride along with it: debris.ts throws real ones instead.
  stripLooseParts(body);
  // setPrefabDamage rebuilt the body's children: dress them again.
  v.rig?.apply();
  // Parts knocked off earlier stay off through the rebuild.
  hideLostParts(v);
  v.damage = level;
  // The rebuilt model has new pivot objects: pick them up again (keeping the rotor and propeller spin).
  pivotsById.set(v.id, capturePivots(body, old?.rotorSpin ?? 0, old?.propSpin ?? 0));
  body.traverse((o) => { if (o instanceof THREE.Mesh) o.castShadow = true; });
  const name = getPrefab(v.spec.prefab)?.damage?.[level - 1]?.name;
  if (level > 0 && name) damageHook?.(v, level, name);
}

/** Take hit points off (0..1 scale: 1 = a whole new mower). Swaps the model when a damage level is crossed. */
export function damageVehicle(v: Vehicle, amount: number): void {
  if (amount <= 0) return;
  const stages = prefabDamageLevels(getPrefab(v.spec.prefab)!);
  if (stages === 0) return;
  v.hp = Math.max(0, v.hp - amount);
  const level = damageLevelFor(v.hp, stages);
  if (level !== v.damage) applyDamageLevel(v, level);
}

/** Shot to pieces: every material goes charcoal black, the driver is gone and the wreck stays put (the game adds the fire). */
export function explodeVehicle(v: Vehicle): void {
  if (v.exploded) return;
  v.exploded = true;
  partsHooks?.exploded(v);
  v.hp = 0;
  v.speed = 0;
  v.driver = 'none';
  if (v.rider) {
    v.object.remove(v.rider.object);
    v.rider = null;
    v.riderLook = null;
  }
  v.object.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    const charred = mats.map((mat) => {
      const c = mat.clone() as THREE.MeshStandardMaterial;
      if (c.color) c.color.setHex(0x151515);
      if (c.emissive) c.emissive.setHex(0x000000);
      if ('map' in c) c.map = null;
      c.transparent = false;
      c.opacity = 1;
      return c;
    });
    m.material = Array.isArray(m.material) ? charred : charred[0];
  });
}

/** Mend some hit points (0..1 scale), capped at 1; the model steps back down the damage levels it no longer has (E08 Rust Oil). */
export function mendVehicle(v: Vehicle, amount: number): void {
  if (amount <= 0 || v.exploded) return;
  v.hp = Math.min(1, v.hp + amount);
  const stages = prefabDamageLevels(getPrefab(v.spec.prefab)!);
  if (stages === 0) return;
  const level = damageLevelFor(v.hp, stages);
  if (level !== v.damage) applyDamageLevel(v, level);
}

/** Back to new: full hit points and the undamaged model. */
export function repairVehicle(v: Vehicle): void {
  v.hp = 1;
  clearWaterlog(v);
  // Knocked-off parts come back on repair: show them (a repair at damage 0 does not rebuild), then forget them.
  restoreLostParts(v);
  forgetLostParts(v);
  if (v.damage !== 0) applyDamageLevel(v, 0);
}
