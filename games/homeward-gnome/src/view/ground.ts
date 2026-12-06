// Ground mesh and its paint: grass, soil, mud, gravel, rock and water tints. Built from heightAt over MAP in 12 chunks.
import * as THREE from 'three';
import { LAYER, flatLayer } from '@lawn/depth';
import type { ViewCtx, ViewSystem } from './types';
import { GROUND, GROUND_NAMES, type GroundName } from '../types';
import { MAP, MUD_WET } from '../config';
import { wetnessAt } from '../rules/wet';

const COLS = 4;
const ROWS = 3;
const WET_DARKEN = 0.45;              // colour x (1 - WET_DARKEN * wetness)
const NIGHT_MIX = 0.7;                // share of the night tint at night
const REPAINT_S = 1;                  // seconds between recolours

const HEX: Partial<Record<GroundName, number>> = {
  grass: 0x6f9a4a, longgrass: 0x5d8a3c, soil: 0x7a5c3e, gravel: 0x9a9284, rock: 0x8a8a86, moss: 0x4f7a3a,
};
const BASE: THREE.Color[] = GROUND_NAMES.map((n) => new THREE.Color(HEX[n] ?? HEX.grass ?? 0x6f9a4a));
const MUD = new THREE.Color(0x4e3a28);
const NIGHT = new THREE.Color(0x2a3328);

interface Chunk { geo: THREE.BufferGeometry; kinds: Uint8Array }

export function createGroundView(v: ViewCtx): ViewSystem {
  const step = v.quality === 2 ? 1 : v.quality === 1 ? 1.5 : 2;
  const cw = MAP.w / COLS, cd = MAP.d / ROWS;
  const nx = Math.round(cw / step), nz = Math.round(cd / step);
  const material = flatLayer(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }), LAYER.ground);
  const group = new THREE.Group();
  group.name = 'ground';
  v.scene.add(group);

  const chunks: Chunk[] = [];
  for (let cj = 0; cj < ROWS; cj++) {
    for (let ci = 0; ci < COLS; ci++) {
      const x0 = MAP.minX + ci * cw, z0 = MAP.minZ + cj * cd;
      const sx = cw / nx, sz = cd / nz;
      const vc = (nx + 1) * (nz + 1);
      const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), col = new Float32Array(vc * 3);
      const kinds = new Uint8Array(vc);
      for (let j = 0; j <= nz; j++) {
        for (let i = 0; i <= nx; i++) {
          const x = x0 + i * sx, z = z0 + j * sz;
          const k = j * (nx + 1) + i;
          const y = v.terrain.heightAt(x, z);
          const n = v.terrain.normalAt(x, z);
          pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
          nor[k * 3] = n[0]; nor[k * 3 + 1] = n[1]; nor[k * 3 + 2] = n[2];
          kinds[k] = v.terrain.groundAt(x, z);
        }
      }
      const idx: number[] = [];
      for (let j = 0; j < nz; j++) {
        for (let i = 0; i < nx; i++) {
          const a = j * (nx + 1) + i, b = a + 1, c = a + (nx + 1), d = c + 1;
          idx.push(a, c, b, b, c, d);
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      geo.setIndex(idx);
      const mesh = new THREE.Mesh(geo, material);
      mesh.receiveShadow = true;
      group.add(mesh);
      chunks.push({ geo, kinds });
    }
  }

  const tmp = new THREE.Color();
  const paint = (): void => {
    const night = v.sim.env.phase === 'night';
    for (const ch of chunks) {
      const pos = ch.geo.getAttribute('position').array as Float32Array;
      const colAttr = ch.geo.getAttribute('color');
      const col = colAttr.array as Float32Array;
      for (let k = 0; k < ch.kinds.length; k++) {
        const w = wetnessAt(v.sim.world, pos[k * 3], pos[k * 3 + 2]);
        const kind = ch.kinds[k] ?? GROUND.grass;
        tmp.copy(kind === GROUND.soil && w > MUD_WET ? MUD : (BASE[kind] ?? BASE[GROUND.grass] ?? tmp));
        tmp.multiplyScalar(1 - WET_DARKEN * w);
        if (night) tmp.lerp(NIGHT, NIGHT_MIX);
        col[k * 3] = tmp.r; col[k * 3 + 1] = tmp.g; col[k * 3 + 2] = tmp.b;
      }
      colAttr.needsUpdate = true;
    }
  };

  paint();
  let acc = 0;
  return {
    update(dt) {
      acc += dt;
      if (acc < REPAINT_S) return;
      acc = 0;
      paint();
    },
  };
}
