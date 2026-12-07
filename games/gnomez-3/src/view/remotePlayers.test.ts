import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { PlayerWire } from '../net/protocol';
import { VEHICLE_SPECS, type VehicleKind } from '../game/vehicles';
import { createRemotePlayersView, driverSceneY, worldToScene } from './remotePlayers';

const flat = () => 3;

function wire(over: Partial<PlayerWire> & { id: number }): PlayerWire {
  return { uid: 1, alive: 1, light: 0, x: 0, y: 3, z: 0, yaw: 0, vx: 0, vz: 0, speed: 0, stance: 0, veh: -1, loadKg: 0, ...over };
}

function cam(): THREE.PerspectiveCamera {
  const c = new THREE.PerspectiveCamera();
  c.position.set(0, 0, 0);
  c.updateMatrixWorld(true);
  return c;
}

function ctx(over: Record<string, unknown> = {}) {
  return { originX: 0, originY: 0, dt: 0.1, camera: cam(), vehicleKind: () => null, ...over };
}

const roots = (scene: THREE.Scene) => scene.children.filter((c) => c.userData.playerId !== undefined);
const rootOf = (scene: THREE.Scene, id: number) => roots(scene).find((c) => c.userData.playerId === id) as THREE.Group;

describe('createRemotePlayersView', () => {
  it('adds models for players and removes them 2 s after they leave', () => {
    const scene = new THREE.Scene();
    const view = createRemotePlayersView(scene, flat);
    view.update([wire({ id: 1, x: 5, z: 5 }), wire({ id: 2, x: 8, z: 5 })], ctx());
    expect(roots(scene).length).toBe(2);
    view.update([wire({ id: 1, x: 5, z: 5 })], ctx({ dt: 1 }));
    expect(roots(scene).length).toBe(2);
    expect(rootOf(scene, 2).visible).toBe(false);
    view.update([wire({ id: 1, x: 5, z: 5 })], ctx({ dt: 1.5 }));
    expect(roots(scene).length).toBe(1);
    view.dispose();
    expect(roots(scene).length).toBe(0);
  });

  it('converts world metres to scene metres with a window origin', () => {
    expect(worldToScene(100, 20)).toBe(60);
    const scene = new THREE.Scene();
    const view = createRemotePlayersView(scene, flat);
    view.update([wire({ id: 1, x: 100, z: 50 })], ctx({ originX: 20, originY: 10 }));
    const body = rootOf(scene, 1).children[0];
    expect(body.position.x).toBeCloseTo(60);
    expect(body.position.z).toBeCloseTo(30);
    expect(body.position.y).toBeCloseTo(3);
    view.dispose();
  });

  it('sinks a driver and hides it for a closed cabin', () => {
    expect(driverSceneY(10, true, 0)).toBeCloseTo(9.78);
    expect(driverSceneY(10, false, 4)).toBe(4);
    const scene = new THREE.Scene();
    const view = createRemotePlayersView(scene, flat);
    const open = ctx({ vehicleKind: () => 'push-bike' });
    view.update([wire({ id: 1, y: 7, veh: 4 })], open);
    let body = rootOf(scene, 1).children[0];
    expect(body.position.y).toBeCloseTo(6.78);
    expect(body.visible).toBe(true);
    const closedKind = (Object.keys(VEHICLE_SPECS) as VehicleKind[]).find((k) => VEHICLE_SPECS[k].closed)!;
    expect(closedKind).toBeDefined();
    view.update([wire({ id: 1, y: 7, veh: 4 })], ctx({ vehicleKind: () => closedKind }));
    body = rootOf(scene, 1).children[0];
    expect(body.visible).toBe(false);
    view.dispose();
  });

  it('does not draw dead players', () => {
    const scene = new THREE.Scene();
    const view = createRemotePlayersView(scene, flat);
    view.update([wire({ id: 1, alive: 0 })], ctx());
    expect(roots(scene).length).toBe(0);
    view.dispose();
  });

  it('keeps the model count right across roster changes', () => {
    const scene = new THREE.Scene();
    const view = createRemotePlayersView(scene, flat);
    view.update([wire({ id: 1 }), wire({ id: 2 })], ctx());
    view.setRoster([{ id: 1, name: 'Ann', character: 'x', color: 0xff0000 }]);
    view.update([wire({ id: 1 }), wire({ id: 2 })], ctx());
    expect(roots(scene).length).toBe(2);
    expect(rootOf(scene, 1).children.length).toBeGreaterThan(0);
    view.dispose();
  });
});
