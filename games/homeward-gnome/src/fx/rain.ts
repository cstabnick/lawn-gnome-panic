// Rain streaks around the camera, slanted by the wind. Hidden when it is not raining.
import * as THREE from 'three';
import type { ViewCtx, ViewSystem } from '../view/types';

const BOX = 30;            // the drop box is BOX x BOX metres around the camera
const BELOW = 10;          // box floor: 10 m under the camera
const ABOVE = 20;          // box top: 20 m over the camera
const FALL = 9;            // m/s
const WIND_DRIFT = 3;      // m/s of sideways drift per unit of wind strength
const STREAK = 0.6;        // streak length in metres
const COUNT_BY_QUALITY = [400, 1200, 2500];

export function createRain(v: ViewCtx): ViewSystem {
  const max = COUNT_BY_QUALITY[COUNT_BY_QUALITY.length - 1];
  const pts = new Float32Array(max * 6);
  // drop state: x, y, z for each drop
  const drops = new Float32Array(max * 3);
  for (let i = 0; i < max; i++) {
    drops[i * 3] = (Math.random() - 0.5) * BOX;
    drops[i * 3 + 1] = -BELOW + Math.random() * (BELOW + ABOVE);
    drops[i * 3 + 2] = (Math.random() - 0.5) * BOX;
  }
  const geo = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(pts, 3);
  attr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', attr);
  geo.setDrawRange(0, 0);
  const mat = new THREE.LineBasicMaterial({
    color: 0xaab4c0, transparent: true, opacity: 0.5, depthWrite: false,
  });
  const lines = new THREE.LineSegments(geo, mat);
  lines.name = 'rain';
  lines.frustumCulled = false;
  lines.visible = false;
  v.scene.add(lines);

  const wrap = (d: number) => ((d % BOX) + BOX) % BOX;

  return {
    update(dt) {
      const rain = v.sim.env.rainNow;
      lines.visible = rain > 0;
      if (rain <= 0) return;
      const count = Math.min(max, Math.round(rain * (COUNT_BY_QUALITY[v.quality] ?? COUNT_BY_QUALITY[1])));
      geo.setDrawRange(0, count * 2);

      const cam = v.camera.position;
      const wx = v.sim.env.wind[0] * WIND_DRIFT;
      const wz = v.sim.env.wind[1] * WIND_DRIFT;
      // velocity of a drop; the streak runs back along it
      const vx = wx, vy = -FALL, vz = wz;
      const k = STREAK / FALL;
      const floor = cam.y - BELOW;

      for (let i = 0; i < count; i++) {
        const o = i * 3;
        let x = drops[o] + vx * dt;
        let y = drops[o + 1] + vy * dt;
        let z = drops[o + 2] + vz * dt;
        if (y < floor) {
          y += ABOVE + BELOW;
          x = cam.x + (Math.random() - 0.5) * BOX;
          z = cam.z + (Math.random() - 0.5) * BOX;
        }
        // keep the box around the camera
        const wxp = cam.x + wrap(x - cam.x + BOX / 2) - BOX / 2;
        const wzp = cam.z + wrap(z - cam.z + BOX / 2) - BOX / 2;
        drops[o] = wxp; drops[o + 1] = y; drops[o + 2] = wzp;
        const t = i * 6;
        pts[t] = wxp; pts[t + 1] = y; pts[t + 2] = wzp;
        pts[t + 3] = wxp - vx * k; pts[t + 4] = y - vy * k; pts[t + 5] = wzp - vz * k;
      }
      attr.needsUpdate = true;
    },
  };
}
