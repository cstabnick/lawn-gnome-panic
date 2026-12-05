// Grass blades on longgrass ground: one InstancedMesh, swaying in the wind and parting around the carrier.
// Built per docs/roadmaps/homeward-gnome/E1-areas.md (V3); thinned by settings.grass.
import * as THREE from 'three';
import type { ViewCtx, ViewSystem } from './types';
import { GRASS_PER_M2, QUALITY_GRASS, MAP } from '../config';
import { GROUND } from '../types';

const MAX_BLADES = 60000;
const PART_RADIUS = 0.7;

/** Deterministic hash in [0, 1) from integer inputs. */
function hash(a: number, b: number, c: number): number {
  let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Two-triangle tapered blade: base at y 0, tip at y 1 (instances scale it to 0.15-0.5 m). */
function bladeGeometry(): THREE.BufferGeometry {
  const hw = 0.035;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([
    -hw, 0, 0,  hw, 0, 0,  hw * 0.35, 1, 0,  -hw * 0.35, 1, 0,
  ], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.computeVertexNormals();
  return g;
}

export function createGrass(v: ViewCtx): ViewSystem {
  const uniforms = {
    uTime: { value: 0 },
    uWind: { value: new THREE.Vector2() },
    uCarrier: { value: new THREE.Vector2() },
  };
  const group = new THREE.Group();
  group.name = 'grass';
  v.scene.add(group);
  let mesh: THREE.InstancedMesh | null = null;
  let built = -1;
  let time = 0;

  function build(grade: 0 | 1 | 2): void {
    if (mesh) {
      group.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh = null;
    }
    built = grade;
    const t = v.terrain;
    const perCell = GRASS_PER_M2 * QUALITY_GRASS[grade];
    // Pass 1: cells on longgrass, and the total blade count they would take.
    const cells: [number, number][] = [];
    for (let x = MAP.minX; x < MAP.maxX; x++) {
      for (let z = MAP.minZ; z < MAP.maxZ; z++) {
        const cx = x + 0.5, cz = z + 0.5;
        if (t.groundAt(cx, cz) === GROUND.longgrass) cells.push([cx, cz]);
      }
    }
    const want = cells.length * perCell;
    const scale = want > MAX_BLADES ? MAX_BLADES / want : 1;
    const each = perCell * scale;
    const whole = Math.floor(each), frac = each - whole;
    // Pass 2: scatter blades per cell.
    const places: { x: number; z: number; y: number; yaw: number; h: number; shade: number }[] = [];
    cells.forEach(([cx, cz], ci) => {
      const n = whole + (hash(ci, 0, 99) < frac ? 1 : 0);
      for (let k = 0; k < n; k++) {
        const x = cx - 0.5 + hash(ci, k, 1);
        const z = cz - 0.5 + hash(ci, k, 2);
        places.push({
          x, z, y: t.heightAt(x, z),
          yaw: hash(ci, k, 3) * Math.PI * 2,
          h: 0.15 + 0.35 * hash(ci, k, 4),
          shade: hash(ci, k, 5),
        });
      }
    });
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide });
    mat.customProgramCacheKey = () => 'hg-grass-v1';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.uniforms.uWind = uniforms.uWind;
      shader.uniforms.uCarrier = uniforms.uCarrier;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
uniform float uTime;
uniform vec2 uWind;
uniform vec2 uCarrier;`)
        .replace('#include <project_vertex>', `vec4 mvPosition = vec4( transformed, 1.0 );
  vec4 wp = instanceMatrix * mvPosition;
  vec2 root = wp.xz;
  float bt = clamp( transformed.y, 0.0, 1.0 );
  bt = bt * bt;
  vec2 sway = uWind * 0.25 * ( 0.6 + 0.4 * sin( uTime * 1.8 + root.x * 0.7 + root.y * 0.9 ) );
  vec2 pd = root - uCarrier;
  float pdl = max( length( pd ), 0.001 );
  float push = max( 0.0, 1.0 - pdl / ${PART_RADIUS.toFixed(2)} );
  vec2 part = ( pd / pdl ) * push * 0.3;
  wp.xz += ( sway + part ) * bt;
  mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;`);
    };
    const m = new THREE.InstancedMesh(bladeGeometry(), mat, Math.max(1, places.length));
    m.count = places.length;
    m.castShadow = false;
    m.receiveShadow = false;
    m.name = 'grass-blades';
    const dummy = new THREE.Object3D();
    const col = new THREE.Color();
    places.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.yaw, 0);
      dummy.scale.set(1, p.h, 1);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      col.setHSL(0.22 + p.shade * 0.05, 0.45, 0.2 + p.shade * 0.12);
      m.setColorAt(i, col);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    mesh = m;
    group.add(m);
  }

  return {
    update(dt) {
      if (v.settings.grass !== built) build(v.settings.grass);
      time += dt;
      uniforms.uTime.value = time;
      uniforms.uWind.value.set(v.sim.env.wind[0], v.sim.env.wind[1]);
      uniforms.uCarrier.value.set(v.sim.carrier.pos[0], v.sim.carrier.pos[2]);
    },
  };
}
