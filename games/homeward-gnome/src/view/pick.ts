import * as THREE from 'three';
import type { Terrain, Vec3 } from '../types';

const ray = new THREE.Raycaster();
/** March a ray from the camera through (ndcX, ndcY) to the terrain; null if it misses within 120 m. */
export function pickGround(camera: THREE.Camera, t: Terrain, ndcX: number, ndcY: number): Vec3 | null {
  ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), camera);
  const o = ray.ray.origin, d = ray.ray.direction;
  let prev = 0;
  for (let s = 0.25; s < 120; s += 0.25) {
    const x = o.x + d.x * s, y = o.y + d.y * s, z = o.z + d.z * s;
    if (y <= t.heightAt(x, z)) {
      let lo = prev, hi = s;
      for (let i = 0; i < 12; i++) {
        const m = (lo + hi) / 2;
        if (o.y + d.y * m <= t.heightAt(o.x + d.x * m, o.z + d.z * m)) hi = m; else lo = m;
      }
      const px = o.x + d.x * hi, pz = o.z + d.z * hi;
      return [px, t.heightAt(px, pz), pz];
    }
    prev = s;
  }
  return null;
}
