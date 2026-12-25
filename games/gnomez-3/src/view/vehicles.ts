// E8.4 Vehicle view: prefab meshes with damage stages.
// Each Vehicle in view range gets one prefab body (built from VEHICLE_SPECS) under a group whose origin is at road level.
// The body is posed from the Vehicle (chassis quaternion, wheel spin, steer); its damage stage follows hp (and wreck).
import * as THREE from 'three';
import { buildPrefab, setPrefabDamage } from '@lawn/prefabs';
import { VEHICLE_SPECS, type Vehicle } from '../game/vehicles';

export interface VehiclesView {
  /** Add meshes for new vehicles, drop meshes of removed ones, pose all within `viewM` of `center` (scene-local), apply damage stages. */
  update(vehicles: readonly Vehicle[], center: { x: number; z: number }, viewM: number, dt: number): void;
  /** Object3D of a vehicle's body (the one with seat-local coordinates), or null if it has no mesh. */
  objectOf(id: number): THREE.Object3D | null;
  dispose(): void;
}

/** Meshes are dropped once a vehicle is this much farther than viewM (hysteresis, so edges do not flicker). */
const UNLOAD_MARGIN = 50;
/** New meshes built per update call (a prefab build is not free).*/
const MAX_CREATE_PER_UPDATE = 2;
const WHEEL_COUNT = 4;
const STEER_VISUAL = 0.5;
const Y_AXIS = new THREE.Vector3(0, 1, 0);

interface Entry {
  group: THREE.Group;
  body: THREE.Group;
  /** Damage stage last applied to the body. */
  stage: number;
  /** Named pivots of the current body (rebuilt by setPrefabDamage, so looked up again after every stage change). */
  wheels: (THREE.Object3D | null)[];
  steer: THREE.Object3D | null;
}

/** Damage stage 0..3 from condition: a wreck (or hp <= 0.25) always looks like a wreck. */
function stageOf(v: Vehicle): number {
  if (v.wreck || v.hp <= 0.25) return 3;
  if (v.hp > 0.75) return 0;
  if (v.hp > 0.5) return 1;
  return 2;
}

function refreshPivots(e: Entry): void {
  e.wheels = [];
  for (let i = 0; i < WHEEL_COUNT; i++) e.wheels.push(e.body.getObjectByName(`wheel-${i}`) ?? null);
  e.steer = e.body.getObjectByName('steer') ?? null;
}

export function createVehiclesView(scene: THREE.Scene, heightAt: (x: number, z: number) => number): VehiclesView {
  const entries = new Map<number, Entry>();

  function build(v: Vehicle): Entry {
    const spec = VEHICLE_SPECS[v.kind];
    const stage = stageOf(v);
    const body = spec.tinted
      ? buildPrefab(spec.prefab, { scale: spec.scale, tint: v.tint, damage: stage })
      : buildPrefab(spec.prefab, { scale: spec.scale, damage: stage });
    body.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = true;
    });
    const group = new THREE.Group();
    group.add(body);
    scene.add(group);
    const e: Entry = { group, body, stage, wheels: [], steer: null };
    refreshPivots(e);
    return e;
  }

  function applyStage(e: Entry, stage: number): void {
    setPrefabDamage(e.body, stage);
    e.stage = stage;
    refreshPivots(e);
  }

  function pose(e: Entry, v: Vehicle): void {
    // A parked vehicle sitting at y 0 is put on the ground under it.
    const y = v.y === 0 && v.driver < 0 ? heightAt(v.x, v.z) : v.y;
    e.group.position.set(v.x, y, v.z);
    if (v.qx === 0 && v.qy === 0 && v.qz === 0 && v.qw === 0) {
      e.group.quaternion.setFromAxisAngle(Y_AXIS, v.yaw);
    } else {
      e.group.quaternion.set(v.qx, v.qy, v.qz, v.qw);
    }
    for (const w of e.wheels) if (w) w.rotation.x = v.wheelSpin;
    if (e.steer) e.steer.rotation.y = v.steerVis * STEER_VISUAL;
  }

  function drop(id: number, e: Entry): void {
    // Prefab geometry and materials are cached and shared across vehicles: only detach the group, never dispose them.
    e.group.removeFromParent();
    entries.delete(id);
  }

  return {
    update(vehicles, center, viewM, dt) {
      void dt;
      const dist = (v: Vehicle) => Math.hypot(v.x - center.x, v.z - center.z);
      const byId = new Map<number, Vehicle>();
      for (const v of vehicles) byId.set(v.id, v);

      for (const [id, e] of [...entries]) {
        const v = byId.get(id);
        if (!v || dist(v) > viewM + UNLOAD_MARGIN) drop(id, e);
      }

      let created = 0;
      for (const v of vehicles) {
        if (dist(v) > viewM) continue;
        let e = entries.get(v.id);
        if (!e) {
          if (created >= MAX_CREATE_PER_UPDATE) continue;
          e = build(v);
          entries.set(v.id, e);
          created++;
        }
        const stage = stageOf(v);
        if (stage !== e.stage) applyStage(e, stage);
        pose(e, v);
      }
    },
    objectOf(id) {
      return entries.get(id)?.body ?? null;
    },
    dispose() {
      for (const [id, e] of [...entries]) drop(id, e);
    },
  };
}
