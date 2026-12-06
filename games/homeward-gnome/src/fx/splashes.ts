// Splashes where the feet and the load hit water, mud flecks in mud, and dust on a fall on land.
// One Points pool of 300 particles; each burst takes the next slots (oldest overwritten when full).
import * as THREE from 'three';
import type { ViewCtx, ViewSystem } from '../view/types';
import { GROUND } from '../types';

const POOL = 300;
const LIFE = 0.8;                         // seconds
const GRAVITY = 6;                        // m/s^2
const SPRITE_PX = 64;
const SIZE_WATER = 0.10;                  // metres (world size, scaled by distance in the shader)
const SIZE_MUD = 0.07;
const SIZE_DUST = 0.13;
const COL_WATER: Vec3c = [0.82, 0.92, 1];
const COL_MUD: Vec3c = [0.36, 0.25, 0.14];
const COL_DUST: Vec3c = [0.62, 0.62, 0.6];

type Vec3c = [number, number, number];

function clamp01(x: number): number {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

/** A round soft sprite, drawn once. */
function spriteTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = SPRITE_PX;
  c.height = SPRITE_PX;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(SPRITE_PX / 2, SPRITE_PX / 2, 0, SPRITE_PX / 2, SPRITE_PX / 2, SPRITE_PX / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.8)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, SPRITE_PX, SPRITE_PX);
  return new THREE.CanvasTexture(c);
}

export function createSplashes(v: ViewCtx): ViewSystem {
  const tex = spriteTexture();
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: tex }, uScale: { value: 400 } },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      attribute vec3 aColor;
      uniform float uScale;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vAlpha = aAlpha;
        vColor = aColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uScale / max(-mv.z, 0.1);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uMap;
      varying float vAlpha;
      varying vec3 vColor;
      void main() {
        vec4 t = texture2D(uMap, gl_PointCoord);
        float a = t.a * vAlpha;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vColor, a);
      }`,
    transparent: true,
    depthWrite: false,
  });

  const pos = new Float32Array(POOL * 3);
  const vel = new Float32Array(POOL * 3);
  const col = new Float32Array(POOL * 3);
  const size = new Float32Array(POOL);
  const size0 = new Float32Array(POOL);
  const alpha = new Float32Array(POOL);
  const life = new Float32Array(POOL);
  const floorY = new Float32Array(POOL);

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geom.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geom.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  geom.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
  const points = new THREE.Points(geom, mat);
  points.frustumCulled = false;
  v.scene.add(points);

  let next = 0;

  /** Spawn `count` particles around (x, y, z); they fall back to the floor at height `y`. */
  function burst(x: number, y: number, z: number, count: number, rgb: Vec3c, base: number, spread: number): void {
    for (let n = 0; n < count; n++) {
      const i = next;
      next = (next + 1) % POOL;
      const ang = Math.random() * Math.PI * 2;
      const out = 0.6 + Math.random() * 1.0;
      const up = 1.2 + Math.random() * 1.4;
      const r = Math.random() * spread;
      pos[i * 3] = x + Math.cos(ang) * r;
      pos[i * 3 + 1] = y + 0.05;
      pos[i * 3 + 2] = z + Math.sin(ang) * r;
      vel[i * 3] = Math.cos(ang) * out;
      vel[i * 3 + 1] = up;
      vel[i * 3 + 2] = Math.sin(ang) * out;
      col[i * 3] = rgb[0];
      col[i * 3 + 1] = rgb[1];
      col[i * 3 + 2] = rgb[2];
      size0[i] = base * (0.7 + 0.6 * Math.random());
      size[i] = size0[i];
      alpha[i] = 1;
      life[i] = LIFE;
      floorY[i] = y;
    }
  }

  /** Water surface under (x, z), or the ground when dry. */
  function waterY(x: number, z: number): { y: number; wet: boolean } {
    const w = v.terrain.waterAt(x, z, v.sim.env.creekLevel);
    if (w.depth > 0) return { y: w.surfaceY, wet: true };
    return { y: v.terrain.heightAt(x, z), wet: false };
  }

  v.bus.on('footstep', (p) => {
    if (p.ground === GROUND.shallow || p.ground === GROUND.wade) {
      burst(p.x, p.y, p.z, 20 + Math.round(20 * clamp01(p.speed / 4)), COL_WATER, SIZE_WATER, 0.3);
    } else if (p.ground === GROUND.mud) {
      burst(p.x, p.y, p.z, 8, COL_MUD, SIZE_MUD, 0.25);
    }
  });

  v.bus.on('splash', (p) => {
    const { y } = waterY(p.x, p.z);
    burst(p.x, y, p.z, 20 + Math.round(20 * clamp01(p.size)), COL_WATER, SIZE_WATER, 0.35);
  });

  v.bus.on('fell', () => {
    const c = v.sim.carrier.pos;
    const { y, wet } = waterY(c[0], c[2]);
    if (wet) burst(c[0], y, c[2], 40, COL_WATER, SIZE_WATER, 0.4);
    else burst(c[0], y, c[2], 12, COL_DUST, SIZE_DUST, 0.4);
  });

  return {
    update(dt: number) {
      const h = v.renderer.domElement.height;
      mat.uniforms.uScale.value = h / (2 * Math.tan(THREE.MathUtils.degToRad(v.camera.fov) / 2));
      for (let i = 0; i < POOL; i++) {
        if (life[i] <= 0) {
          alpha[i] = 0;
          size[i] = 0;
          continue;
        }
        life[i] -= dt;
        if (life[i] <= 0) {
          alpha[i] = 0;
          size[i] = 0;
          continue;
        }
        vel[i * 3 + 1] -= GRAVITY * dt;
        pos[i * 3] += vel[i * 3] * dt;
        pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
        pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        if (pos[i * 3 + 1] < floorY[i]) {
          // Land: stop falling and slide to a halt.
          pos[i * 3 + 1] = floorY[i];
          vel[i * 3 + 1] = 0;
          const drag = Math.pow(0.02, dt);
          vel[i * 3] *= drag;
          vel[i * 3 + 2] *= drag;
        }
        const t = 1 - life[i] / LIFE;
        size[i] = size0[i] * (1 - 0.4 * t);
        alpha[i] = clamp01(life[i] / LIFE);
      }
      (geom.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      (geom.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
      (geom.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
      (geom.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
    },
  };
}
