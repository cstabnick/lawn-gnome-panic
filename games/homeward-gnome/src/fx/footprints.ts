// Footprints in mud and wet ground: a ring of fading decal quads (docs/roadmaps/homeward-gnome/E1-areas.md F1).
import * as THREE from 'three';
import { flatLayer, LAYER } from '@lawn/depth';
import type { ViewCtx, ViewSystem } from '../view/types';
import { GROUND } from '../types';
import { wetnessAt } from '../rules/wet';

const CAP = 60;            // prints alive at once (ring buffer)
const FADE_S = 120;        // seconds from placed to gone (shrinks to 0)
const PRINT_W = 0.12;
const PRINT_L = 0.2;
const SIDE = 0.1;          // offset from the centre line to the foot's side
const LIFT = 0.01;         // above the ground, on top of the decal layer
const WET_MIN = 0.3;       // wetness above which grass, long grass and soil take a print

export function createFootprints(v: ViewCtx): ViewSystem {
  const geo = new THREE.PlaneGeometry(PRINT_W, PRINT_L).rotateX(-Math.PI / 2);
  const mat = flatLayer(new THREE.MeshBasicMaterial({ color: 0x3b2a1a }), LAYER.decal);
  const mesh = new THREE.InstancedMesh(geo, mat, CAP);
  mesh.frustumCulled = false;
  const pos: THREE.Vector3[] = [];
  const quat: THREE.Quaternion[] = [];
  const born: number[] = [];
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < CAP; i++) {
    mesh.setMatrixAt(i, hidden);
    pos.push(new THREE.Vector3());
    quat.push(new THREE.Quaternion());
    born.push(-Infinity);
  }
  v.scene.add(mesh);

  const up = new THREE.Vector3(0, 1, 0);
  const yawQ = new THREE.Quaternion();
  const alignQ = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  const m = new THREE.Matrix4();
  let next = 0;
  let now = 0;

  v.bus.on('footstep', (e) => {
    const wet = e.ground === GROUND.mud
      || ((e.ground === GROUND.grass || e.ground === GROUND.longgrass || e.ground === GROUND.soil)
        && wetnessAt(v.sim.world, e.x, e.z) > WET_MIN);
    if (!wet) return;
    const f = v.sim.carrier.facing;
    // foot 0 = left (gnome left is (cos f, 0, -sin f)), foot 1 = right
    const side = e.foot === 0 ? 1 : -1;
    const x = e.x + side * Math.cos(f) * SIDE;
    const z = e.z - side * Math.sin(f) * SIDE;
    const y = v.terrain.heightAt(x, z) + LIFT;
    const n = v.terrain.normalAt(x, z);
    const i = next;
    next = (next + 1) % CAP;
    pos[i].set(x, y, z);
    alignQ.setFromUnitVectors(up, new THREE.Vector3(n[0], n[1], n[2]).normalize());
    yawQ.setFromAxisAngle(up, f);
    quat[i].copy(alignQ).multiply(yawQ);
    born[i] = now;
  });

  return {
    update(dt: number) {
      now += dt;
      for (let i = 0; i < CAP; i++) {
        const age = now - born[i];
        const s = born[i] === -Infinity ? 0 : Math.max(0, 1 - age / FADE_S);
        scale.set(s, s, s);
        m.compose(pos[i], quat[i], scale);
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
