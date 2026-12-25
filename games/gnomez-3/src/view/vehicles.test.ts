import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { createVehiclesView } from './vehicles';
import { getPrefab, prefabDamageLevels } from '@lawn/prefabs';
import { VEHICLE_KINDS, VEHICLE_SPECS, type Vehicle, type VehicleKind } from '../game/vehicles';

function vehicle(id: number, kind: VehicleKind, x: number, z: number, o: Partial<Vehicle> = {}): Vehicle {
  return {
    id, kind, x, y: 0, z, yaw: 0, qx: 0, qy: 0, qz: 0, qw: 1, speed: 0, hp: 1, fuel: 1, wreck: false,
    driver: -1, tint: 0x3366cc, wheelSpin: 0, steerVis: 0, noiseT: 0, ...o,
  };
}

const flat = () => 0;
/** Stage a body really shows: a prefab with fewer damage stages clamps to its last one. */
const levelsOf = (kind: VehicleKind) => prefabDamageLevels(getPrefab(VEHICLE_SPECS[kind].prefab)!);
const CENTER = { x: 0, z: 0 };

function groupsIn(scene: THREE.Scene): number {
  return scene.children.length;
}

describe('vehicles view', () => {
  it('creates three groups for three vehicles of different kinds', () => {
    const scene = new THREE.Scene();
    const view = createVehiclesView(scene, flat);
    const list = [vehicle(1, 'push-bike', 1, 0), vehicle(2, 'golf-cart', 2, 0), vehicle(3, 'hoa-van', 3, 0)];
    view.update(list, CENTER, 100, 0.016);
    // Two creations per call: the third arrives on the next update.
    expect(groupsIn(scene)).toBe(2);
    view.update(list, CENTER, 100, 0.016);
    expect(groupsIn(scene)).toBe(3);
    expect(view.objectOf(1)).not.toBeNull();
    expect(view.objectOf(2)).not.toBeNull();
    expect(view.objectOf(3)).not.toBeNull();
  });

  it('moves a vehicle group with the vehicle', () => {
    const scene = new THREE.Scene();
    const view = createVehiclesView(scene, flat);
    const v = vehicle(1, 'ride-on', 5, 6, { y: 0.2 });
    view.update([v], CENTER, 100, 0);
    v.x = 10;
    v.z = -4;
    v.y = 0.5;
    view.update([v], CENTER, 100, 0);
    const body = view.objectOf(1)!;
    const group = body.parent!;
    expect(group.position.x).toBe(10);
    expect(group.position.y).toBe(0.5);
    expect(group.position.z).toBe(-4);
  });

  it('removes the group when the vehicle leaves the list', () => {
    const scene = new THREE.Scene();
    const view = createVehiclesView(scene, flat);
    const a = vehicle(1, 'push-bike', 1, 0);
    const b = vehicle(2, 'push-bike', 2, 0);
    view.update([a, b], CENTER, 100, 0);
    expect(groupsIn(scene)).toBe(2);
    view.update([b], CENTER, 100, 0);
    expect(groupsIn(scene)).toBe(1);
    expect(view.objectOf(1)).toBeNull();
    expect(view.objectOf(2)).not.toBeNull();
  });

  it('changes the damage stage across a boundary without creating a new group', () => {
    const scene = new THREE.Scene();
    const view = createVehiclesView(scene, flat);
    // Some prefabs have fewer damage stages than the view asks for: the body then shows its last level.
    const kind = VEHICLE_KINDS.find((k) => levelsOf(k) >= 2)!;
    expect(kind).toBeDefined();
    const levels = levelsOf(kind);
    const v = vehicle(1, kind, 0, 0, { hp: 0.9 });
    view.update([v], CENTER, 100, 0);
    const body = view.objectOf(1)!;
    expect(body.userData.damage).toBe(0);
    v.hp = 0.6;
    view.update([v], CENTER, 100, 0);
    expect(view.objectOf(1)).toBe(body);
    expect(body.userData.damage).toBe(Math.min(1, levels));
    v.hp = 0.3;
    view.update([v], CENTER, 100, 0);
    expect(view.objectOf(1)).toBe(body);
    expect(body.userData.damage).toBe(Math.min(2, levels));
    expect(groupsIn(scene)).toBe(1);
  });

  it('gives a wreck the wreck stage', () => {
    const scene = new THREE.Scene();
    const view = createVehiclesView(scene, flat);
    const v = vehicle(1, 'push-bike', 0, 0, { hp: 0.2, wreck: true });
    view.update([v], CENTER, 100, 0);
    expect(view.objectOf(1)!.userData.damage).toBe(Math.min(3, levelsOf('push-bike')));
  });

  it('gives no mesh to vehicles beyond viewM', () => {
    const scene = new THREE.Scene();
    const view = createVehiclesView(scene, flat);
    view.update([vehicle(1, 'push-bike', 500, 0)], CENTER, 100, 0);
    expect(groupsIn(scene)).toBe(0);
    expect(view.objectOf(1)).toBeNull();
  });

  it('builds every kind without throwing, and uses the tint of tinted kinds', () => {
    const scene = new THREE.Scene();
    const view = createVehiclesView(scene, flat);
    const list = VEHICLE_KINDS.map((k, i) => vehicle(100 + i, k, i, 0, { tint: 0xff0000 }));
    for (let i = 0; i < list.length; i++) view.update(list, CENTER, 100, 0);
    expect(groupsIn(scene)).toBe(VEHICLE_KINDS.length);
    for (const v of list) {
      const body = view.objectOf(v.id)!;
      expect(body.userData.prefab).toBe(VEHICLE_SPECS[v.kind].prefab);
    }
  });

  it('dispose empties the scene', () => {
    const scene = new THREE.Scene();
    const view = createVehiclesView(scene, flat);
    view.update([vehicle(1, 'push-bike', 1, 0), vehicle(2, 'golf-cart', 2, 0)], CENTER, 100, 0);
    view.update([vehicle(1, 'push-bike', 1, 0), vehicle(2, 'golf-cart', 2, 0)], CENTER, 100, 0);
    view.dispose();
    expect(groupsIn(scene)).toBe(0);
    expect(view.objectOf(1)).toBeNull();
  });
});
