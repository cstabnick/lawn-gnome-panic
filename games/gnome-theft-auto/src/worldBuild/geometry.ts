import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { flatLayer } from '@lawn/depth';
import { type GroundKind, TILE, groundTexture, planarUv } from '../terrain/textures';
import { TILE_W, TILE_H } from './worldConsts';

/** 'vert': road at x = v running along z. 'horz': road at z = v running along x. */
export type Axis = 'vert' | 'horz';

export function strip(into: THREE.BufferGeometry[], axis: Axis, v: number, off: number, width: number, a: number, b: number, y: number): void {
  const g = axis === 'vert' ? new THREE.PlaneGeometry(width, b - a) : new THREE.PlaneGeometry(b - a, width);
  g.rotateX(-Math.PI / 2);
  if (axis === 'vert') g.translate(v + off, y, (a + b) / 2);
  else g.translate((a + b) / 2, y, v + off);
  into.push(g);
}

/** A flat bar of `width` from (ax, az) to (bx, bz) lying on the ground at height y. */
export function bar(into: THREE.BufferGeometry[], ax: number, az: number, bx: number, bz: number, width: number, y: number): void {
  const dx = bx - ax, dz = bz - az;
  const len = Math.hypot(dx, dz);
  // Three.js rotation.y maps +x to (cos, 0, -sin), so the bar's direction (dx, dz) needs yaw atan2(-dz, dx).
  const g = new THREE.PlaneGeometry(len, width)
    .rotateX(-Math.PI / 2)
    .rotateY(Math.atan2(-dz, dx))
    .translate((ax + bx) / 2, y, (az + bz) / 2);
  into.push(g);
}

/** Merged flat ground geometry on a draw layer (LAYER in @lawn/depth), so overlapping ground pieces never z-fight. */
export function merged(geos: THREE.BufferGeometry[], color: number, layer: number, kind?: GroundKind): THREE.Mesh | null {
  if (geos.length === 0) return null;
  const geo = mergeGeometries(geos, false);
  if (!geo) return null;
  if (kind) planarUv(geo, TILE[kind]);
  const mesh = new THREE.Mesh(geo, flatLayer(new THREE.MeshStandardMaterial({
    color: kind ? 0xffffff : color, ...(kind ? { map: groundTexture(kind), roughness: 1 } : {}),
  }), layer));
  mesh.receiveShadow = true;
  return mesh;
}

/** One merged mesh of geometries sharing a material (casts and receives shadows). */
export function addMerged(scene: THREE.Scene, geos: THREE.BufferGeometry[], material: THREE.Material): void {
  if (geos.length === 0) return;
  const geo = mergeGeometries(geos, false);
  if (!geo) return;
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
}

/** A flat ground polygon at height y (any simple polygon, either winding), triangulated, facing up. */
export function groundPoly(pts: [number, number][], y: number): THREE.BufferGeometry {
  const tris = THREE.ShapeUtils.triangulateShape(pts.map(([x, z]) => new THREE.Vector2(x, z)), []);
  const p: number[] = [];
  const n: number[] = [];
  for (const [ia, ib, ic] of tris) {
    const a = pts[ia], b = pts[ib], c = pts[ic];
    // Wind each triangle so it faces +y (a downward-facing triangle renders almost black, see the ground block below).
    const up = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    const order = up > 0 ? [a, c, b] : [a, b, c];
    for (const [x, z] of order) {
      p.push(x, y, z);
      n.push(0, 1, 0);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  return g;
}

/**
 * Scale a box's UVs so one window tile covers TILE_W x TILE_H units whatever the box size (window size stays the same).
 * BoxGeometry builds its faces in the order px, nx, py, ny, pz, nz, four vertices each.
 */
export function scaleUvs(g: THREE.BoxGeometry, w: number, h: number, d: number): THREE.BoxGeometry {
  const uv = g.getAttribute('uv') as THREE.BufferAttribute;
  const sx = [d, d, w, w, w, w].map((v) => v / TILE_W);
  const sy = [h, h, d, d, h, h].map((v) => v / TILE_H);
  for (let f = 0; f < 6; f++) {
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      uv.setXY(i, uv.getX(i) * sx[f], uv.getY(i) * sy[f]);
    }
  }
  uv.needsUpdate = true;
  return g;
}