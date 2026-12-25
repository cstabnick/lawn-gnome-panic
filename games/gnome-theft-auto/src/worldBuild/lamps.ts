// Street lamps: placement (instanced poles and colliders) and the knock-down runtime (flying lamps, resets). Moved verbatim
// from world.ts (epic 6). The unseeded Math.random draws stay in the knock-down, as before.
import * as THREE from 'three';
import { buildPrefab } from '@lawn/prefabs';
import { ROAD_LINES, SIDEWALK_WIDTH } from '../config';
import { roundBox } from '../vehicle/collide';
import { deckContactsAt, deckSamples, skywayDefs } from '../highways/deck';
import type { Box, Fx, Sfx, Vehicle } from '../types';
import { type Axis } from './geometry';
import { instanceParts } from './prefabTools';
import { CITY_SEG, HALF_ROAD, crossCuts, inSegs, isPromenade, subtract } from './roadGrid';

/** One lamp on the grid: its pole base, its round collider, and whether it stands (a knocked lamp resets later). */
export interface LampSpot {
  x: number;
  z: number;
  index: number;
  intact: boolean;
  resetT: number;
  baseMatrix: THREE.Matrix4;
  /** The pole's round collider (CX1): stands while the lamp does, parked below the floor while it is knocked down. */
  box: Box;
}

/** A knocked lamp in the air: it falls, bounces and is removed when its life runs out. */
export interface FlyingLamp {
  mesh: THREE.Group;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  life: number;
}

/** The lamp runtime of one world: the lamp spots, their instanced parts, and the flying lamps. */
export interface LampRuntime {
  scene: THREE.Scene;
  spots: LampSpot[];
  meshes: THREE.InstancedMesh[];
  partMatrices: THREE.Matrix4[];
  flying: FlyingLamp[];
}

const LAMP_POLE_TOP = 1.5;
const LAMP_POLE_GONE = -1000; // a box whose top is below every floor stops nobody
const LAMP_HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const lampRestoreMat = new THREE.Matrix4();

/** Place every street lamp along the sidewalks (colliders into `boxes`), one instanced mesh per lamp part. */
export function placeLamps(scene: THREE.Scene, boxes: Box[]): LampRuntime {
  const lampTemplate = buildPrefab('mushroom-lamp', { scale: 1.4, lights: false });
  // Where a skyway crack drops a car or a body: no pole stands there (highways/deck.test.ts keeps the landing strip clear).
  const landings: { x: number; z: number }[] = [];
  for (const def of skywayDefs()) {
    for (const c of def.cracks ?? []) {
      const ss = deckSamples(def.id, 1);
      for (let a = c.along - c.length / 2 - 1; a <= c.along + c.length / 2 + 1; a += 1) {
        const q = ss.reduce((p, r) => (Math.abs(r.along - a) < Math.abs(p.along - a) ? r : p));
        for (let out = 0; out <= 9; out += 1) {
          landings.push({ x: q.x + c.side * q.dirZ * (def.width / 2 + out), z: q.z - c.side * q.dirX * (def.width / 2 + out) });
        }
      }
    }
  }
  // Lamps that stage walks and marks pass through (bus-stop commuter, brenda-throne approach and getaway): left walk-through.
  const STAGE_LAMPS: [number, number][] = [[-7.5, 12.5], [-7.5, 162.5], [-7.5, 212.5],
    [-12.5, -7.5], [7.5, -12.5], [-87.5, 67.5], [7.5, 187.5], [12.5, -67.5], [-87.5, 7.5], [7.5, -87.5], [-37.5, -127.5], [-67.5, -112.5]];
  const inLanding = (x: number, z: number): boolean => STAGE_LAMPS.some(([lx, lz]) => Math.hypot(lx - x, lz - z) < 0.5)
    || landings.some((l) => Math.hypot(l.x - x, l.z - z) < 0.9)
    // ...nor inside a ramp's embankment or under the low part of a deck (the skyway's own walls and columns stand there).
    || [0, 1.5, -1.5].some((dx) => [0, 1.5, -1.5].some((dz) => deckContactsAt(x + dx, z + dz).some((c) => c.solid || c.surfaceY - c.land < 5.8)));
  const lampPlacements: THREE.Matrix4[] = [];
  const lampSpots: LampSpot[] = [];
  for (const axis of ['vert', 'horz'] as Axis[]) {
    for (const v of ROAD_LINES) {
      const clear = subtract([CITY_SEG], crossCuts());
      for (const side of [-1, 1]) {
        for (let k = 0; k < 18; k++) {
          const t = -212.5 + 25 * k;
          if (!inSegs(t, clear) || isPromenade(axis, v, t)) continue;
          const off = v + side * (HALF_ROAD + SIDEWALK_WIDTH);
          const x = axis === 'vert' ? off : t;
          const z = axis === 'vert' ? t : off;
          const baseMatrix = new THREE.Matrix4().makeTranslation(x, 0, z);
          const box = roundBox(x, z, 0.12, LAMP_POLE_TOP);
          if (!inLanding(x, z)) boxes.push(box);
          lampSpots.push({
            x,
            z,
            index: lampPlacements.length,
            intact: true,
            resetT: 0,
            baseMatrix,
            box,
          });
          lampPlacements.push(baseMatrix);
        }
      }
    }
  }
  const { meshes: lampMeshes, partMatrices: lampPartMatrices } = instanceParts(scene, lampTemplate, lampPlacements);
  return { scene, spots: lampSpots, meshes: lampMeshes, partMatrices: lampPartMatrices, flying: [] };
}

/** Knock a lamp down: it flies off with (vx, vy, vz), its instance hides, and its pole stops being a collider. */
export function knockLamp(rt: LampRuntime, lamp: LampSpot, vx: number, vy: number, vz: number, fx?: Fx, play?: (sfx: Sfx) => void): void {
  const { scene, meshes: lampMeshes, flying: flyingLamps } = rt;
  lamp.intact = false;
  lamp.resetT = 35;
  lamp.box.h = LAMP_POLE_GONE;
  for (const inst of lampMeshes) {
    inst.setMatrixAt(lamp.index, LAMP_HIDDEN);
    inst.instanceMatrix.needsUpdate = true;
  }
  play?.('smash');
  fx?.smash?.(lamp.x, 1.0, lamp.z, 0xd93636);
  if (flyingLamps.length >= 16) {
    const oldest = flyingLamps.shift();
    if (oldest) scene.remove(oldest.mesh);
  }
  const mesh = buildPrefab('mushroom-lamp', { scale: 1.4, lights: false });
  mesh.position.set(lamp.x, 0, lamp.z);
  scene.add(mesh);
  flyingLamps.push({
    mesh,
    vx,
    vy,
    vz,
    spinX: (Math.random() - 0.5) * 14,
    spinY: (Math.random() - 0.5) * 14,
    spinZ: (Math.random() - 0.5) * 14,
    life: 5.5,
  });
}

/** Per frame: flying lamps fall, knocked lamps reset once the player is far off, and vehicles knock standing lamps. */
export function updateLampRuntime(rt: LampRuntime, dt: number, vehicles: Vehicle[], playerX: number, playerZ: number, fx?: Fx, play?: (sfx: Sfx) => void): void {
  const { scene, spots: lampSpots, meshes: lampMeshes, partMatrices: lampPartMatrices, flying: flyingLamps } = rt;
  for (let i = flyingLamps.length - 1; i >= 0; i--) {
    const f = flyingLamps[i];
    f.life -= dt;
    f.vy -= 20 * dt;
    f.mesh.position.x += f.vx * dt;
    f.mesh.position.y += f.vy * dt;
    f.mesh.position.z += f.vz * dt;
    f.mesh.rotation.x += f.spinX * dt;
    f.mesh.rotation.y += f.spinY * dt;
    f.mesh.rotation.z += f.spinZ * dt;
    if (f.mesh.position.y < 0.25) {
      f.mesh.position.y = 0.25;
      f.vy = Math.abs(f.vy) * 0.42;
      f.vx *= 0.78;
      f.vz *= 0.78;
      f.spinX *= 0.7;
      f.spinY *= 0.7;
      f.spinZ *= 0.7;
    }
    if (f.life <= 0) {
      scene.remove(f.mesh);
      flyingLamps.splice(i, 1);
    }
  }

  for (const lamp of lampSpots) {
    if (!lamp.intact) {
      lamp.resetT -= dt;
      if (lamp.resetT <= 0 && Math.hypot(playerX - lamp.x, playerZ - lamp.z) > 80) {
        lamp.intact = true;
        lamp.box.h = LAMP_POLE_TOP;
        for (let p = 0; p < lampMeshes.length; p++) {
          lampRestoreMat.multiplyMatrices(lamp.baseMatrix, lampPartMatrices[p]);
          lampMeshes[p].setMatrixAt(lamp.index, lampRestoreMat);
          lampMeshes[p].instanceMatrix.needsUpdate = true;
        }
      }
      continue;
    }
    for (const v of vehicles) {
      if (v.y >= 2.2 || Math.abs(v.speed) <= 3.5) continue;
      const dx = lamp.x - v.x;
      const dz = lamp.z - v.z;
      const reach = v.spec.radius + 0.55;
      if (dx * dx + dz * dz > reach * reach) continue;
      const d = Math.hypot(dx, dz) || 1;
      const spd = Math.abs(v.speed);
      const fwdX = Math.sin(v.yaw) * v.speed;
      const fwdZ = Math.cos(v.yaw) * v.speed;
      knockLamp(
        rt,
        lamp,
        (dx / d) * Math.max(4.5, spd * 0.65) + fwdX * 0.5 + (Math.random() - 0.5) * 2.5,
        4.5 + Math.min(7.5, spd * 0.24),
        (dz / d) * Math.max(4.5, spd * 0.65) + fwdZ * 0.5 + (Math.random() - 0.5) * 2.5,
        fx,
        play,
      );
      break;
    }
  }
}

/** A hit at (x, y, z): knocks the first standing lamp within reach. */
export function hitLampRuntime(rt: LampRuntime, x: number, y: number, z: number, fx?: Fx, play?: (sfx: Sfx) => void): boolean {
  const { spots: lampSpots } = rt;
  if (y > 2.4) return false;
  for (const lamp of lampSpots) {
    if (!lamp.intact) continue;
    const dx = lamp.x - x;
    const dz = lamp.z - z;
    if (dx * dx + dz * dz <= 0.65 * 0.65) {
      knockLamp(
        rt,
        lamp,
        (Math.random() - 0.5) * 6,
        5.5,
        (Math.random() - 0.5) * 6,
        fx,
        play,
      );
      return true;
    }
  }
  return false;
}
