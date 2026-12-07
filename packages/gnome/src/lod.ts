// Crowd level of detail: a cheap stand-in for createGnomeModel. One merged vertex-coloured mesh, ~170 triangles.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GnomeLook } from './types';

/** Height of a LOD gnome in metres (same as a full model scaled to GNOME_HEIGHT). */
export const GNOME_LOD_HEIGHT = 1.7;

export interface GnomeLod {
  /** Feet at y = 0, facing +Z, GNOME_LOD_HEIGHT tall. */
  object: THREE.Object3D;
  /** speed in m/s: a cheap bob / sway only. */
  update(speed: number, dt: number): void;
  dispose(): void;
}

/** The hatless (moss) tint: every colour is moved halfway to this grey-green. */
export const GNOME_LOD_MOSS = 0x7d8a6a;

let sharedMaterial: THREE.MeshLambertMaterial | null = null;
/** One material for every LOD gnome in the page. Never disposed by an instance. */
function lodMaterial(): THREE.MeshLambertMaterial {
  return (sharedMaterial ??= new THREE.MeshLambertMaterial({ vertexColors: true }));
}

const _c = new THREE.Color();
const _moss = new THREE.Color(GNOME_LOD_MOSS);

function part(
  src: THREE.BufferGeometry,
  hex: number,
  x: number,
  y: number,
  z: number,
  rx = 0,
  rz = 0,
): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src;
  if (g !== src) src.dispose();
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  }
  g.rotateX(rx);
  g.rotateZ(rz);
  g.translate(x, y, z);
  _c.setHex(hex);
  const n = g.getAttribute('position').count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = _c.r;
    col[i * 3 + 1] = _c.g;
    col[i * 3 + 2] = _c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

/** A merged-geometry gnome in the look's colours. `hatless`: no hat, mossy grey-green tint. */
export function createGnomeLod(look: GnomeLook, opts?: { hatless?: boolean }): GnomeLod {
  const hatless = opts?.hatless === true;
  const tint = (hex: number): number => (hatless ? _c.setHex(hex).lerp(_moss, 0.5).getHex() : hex);
  const pants = tint(look.pants);
  const boots = tint(look.boots);
  const shirt = tint(look.shirt);
  const skin = tint(look.skin);

  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
  const armTilt = hatless ? 0.5 : 0.08; // radians the arms reach forward (toward +Z)
  const parts: THREE.BufferGeometry[] = [
    // legs 0..0.62, boots 0..0.12
    part(box(0.16, 0.5, 0.16), pants, 0.12, 0.37, 0),
    part(box(0.16, 0.5, 0.16), pants, -0.12, 0.37, 0),
    part(box(0.18, 0.12, 0.26), boots, 0.12, 0.06, 0.04),
    part(box(0.18, 0.12, 0.26), boots, -0.12, 0.06, 0.04),
    // body 0.6..1.15, tapered
    part(new THREE.CylinderGeometry(0.2, 0.27, 0.58, 8), shirt, 0, 0.88, 0),
    // arms hang from the shoulders at y 1.12; forward tilt swings the hands toward +Z
    part(box(0.11, 0.5, 0.11).translate(0, -0.25, 0), shirt, 0.34, 1.12, 0, -armTilt),
    part(box(0.11, 0.5, 0.11).translate(0, -0.25, 0), shirt, -0.34, 1.12, 0, -armTilt),
    // head 1.15..1.4
    part(new THREE.SphereGeometry(0.2, 6, 4), skin, 0, 1.3, 0),
  ];
  if (look.beard !== null && look.beard !== undefined) {
    parts.push(part(new THREE.ConeGeometry(0.18, 0.34, 6), tint(look.beard), 0, 1.12, 0.09, Math.PI));
  }
  if (hatless) {
    // two tiny moss clumps on the head instead of a hat
    const m = new THREE.Color(GNOME_LOD_MOSS).multiplyScalar(0.8).getHex();
    parts.push(part(new THREE.IcosahedronGeometry(0.07, 0), m, 0.07, 1.5, 0.02));
    parts.push(part(new THREE.IcosahedronGeometry(0.06, 0), m, -0.08, 1.49, -0.04));
  } else {
    // hat cone: base at y 1.38, tip at 1.7
    parts.push(part(new THREE.ConeGeometry(0.24, 0.32, 8), look.hat, 0, 1.54, -0.01));
  }

  const geometry = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!geometry) throw new Error('createGnomeLod: merge failed');
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  const mesh = new THREE.Mesh(geometry, lodMaterial());
  const object = new THREE.Group();
  object.add(mesh);

  let phase = 0;
  return {
    object,
    update(speed: number, dt: number) {
      const s = Math.min(1, Math.max(0, speed) / 5.5);
      phase += dt * Math.max(0, speed) * 2.2;
      object.position.y = Math.abs(Math.sin(phase)) * 0.03 * s;
      mesh.rotation.z = Math.sin(phase * 0.5) * 0.05 * s;
    },
    dispose() {
      geometry.dispose();
    },
  };
}
