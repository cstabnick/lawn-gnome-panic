// Third-person follow camera behind the carrier, with the orbit input. Pulls back on open ground, in on ledges,
// never clips into the ground or camBlock scenery (docs/roadmaps/homeward-gnome/E1-areas.md V12).
import * as THREE from 'three';
import { CAM, CAM_TILT } from '../config';
import type { CameraInput, CameraRig, CarrierView, ViewCtx } from './types';

const PITCH0 = 0.35;
const PITCH_MIN = 0.1;
const PITCH_MAX = 1.2;
const ORBIT_HOLD = 2;          // s without orbit input before the yaw eases back behind the facing
const OPEN_SLOPE = 8;          // deg
const LEDGE_SLOPE = 20;        // deg
const OPEN_SPEED = 0.5;        // m/s
const ZOOM_MIN = 0.5;
const ZOOM_MAX = 1.8;
const GROUND_CLEAR = 0.3;      // m above the ground the camera may not go
const CAM_FLOOR = 0.4;         // m above heightAt the camera stays at least at
const WALL_CLEAR = 0.3;        // m in front of a camBlock hit
const DIST_RATE = 2;           // 1/s, distance ease toward the target
const PULL_RATE = 12;          // 1/s, pull in (clip avoidance) is fast
const RELAX_RATE = 2;          // 1/s, ease back out
const YAW_RATE = 1.5;          // 1/s, yaw eases back behind the facing
const ROLL_RATE = 6;           // 1/s, tilt roll eases
const BLOCKER_REFRESH = 1;     // s between camBlock scans
const MARCH_STEPS = 8;
// The meadow rect (30, -20, 60, 40) from the Spillford setting.
const MEADOW = { x0: 30, z0: -20, x1: 90, z1: 20 };

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function wrap(a: number): number {
  return Math.atan2(Math.sin(a), Math.cos(a));
}

export function createCamera(v: ViewCtx, cv: CarrierView, cam: CameraInput): CameraRig {
  const car0 = v.sim.carrier;
  let yaw = car0.facing;         // view direction = (sin yaw, cos yaw)
  let pitch = PITCH0;
  let zoomMul = 1;
  let dist = CAM.back;           // eased target distance
  let distEff = CAM.back;        // distance after clip avoidance
  let roll = 0;
  let idle = 0;                  // s since the last orbit input
  let blockers: THREE.Object3D[] = [];
  let blockT = 0;
  const ray = new THREE.Raycaster();
  const look = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const fwd = new THREE.Vector3();

  function findBlockers(): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    v.scene.traverse((o) => { if (o.userData.camBlock) out.push(o); });
    return out;
  }

  return {
    update(dt) {
      const car = v.sim.carrier;
      const [x, y, z] = car.pos;
      const speed = Math.hypot(car.vel[0], car.vel[2]);

      // orbit input (input.ts fills cam; consumed here)
      if (cam.dx !== 0 || cam.dy !== 0 || cam.zoom !== 0) idle = 0;
      else idle += dt;
      yaw -= cam.dx * 0.005 * v.settings.camSens;
      pitch = clamp(pitch + cam.dy * 0.004, PITCH_MIN, PITCH_MAX);
      zoomMul = clamp(zoomMul * (1 + cam.zoom * 0.1), ZOOM_MIN, ZOOM_MAX);
      cam.dx = 0; cam.dy = 0; cam.zoom = 0;

      if (idle > ORBIT_HOLD && speed > 0.5) {
        yaw += wrap(car.facing - yaw) * (1 - Math.exp(-dt * YAW_RATE));
      }

      // distance target: open ground pulls back, ledges and climbs close in
      const slope = Math.abs(v.terrain.slopeDeg(x, z));
      const onLedge = slope > LEDGE_SLOPE || car.mode === 'climb' || car.mode === 'haul';
      const inMeadow = x >= MEADOW.x0 && x <= MEADOW.x1 && z >= MEADOW.z0 && z <= MEADOW.z1;
      const open = !onLedge && slope < OPEN_SLOPE && speed > OPEN_SPEED
        && (v.terrain.zoneAt(x, z) === 'soaks' || inMeadow);
      const base = onLedge ? CAM.ledge : open ? CAM.open : CAM.back;
      const want = clamp(base * zoomMul, CAM.min, CAM.max);
      dist += (want - dist) * (1 - Math.exp(-dt * DIST_RATE));

      // look point and the unit direction from the look point out to the camera
      look.set(x, y + 0.8, z);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);
      dir.set(-Math.sin(yaw) * cp, sp, -Math.cos(yaw) * cp);

      // anti-clip: march toward the ideal camera spot, then ask the camBlock objects
      let d = dist;
      for (let i = 1; i <= MARCH_STEPS; i++) {
        const s = (dist * i) / MARCH_STEPS;
        const px = look.x + dir.x * s;
        const py = look.y + dir.y * s;
        const pz = look.z + dir.z * s;
        if (py < v.terrain.heightAt(px, pz) + GROUND_CLEAR) {
          d = Math.max(0.8, s - 0.5);
          break;
        }
      }
      blockT -= dt;
      if (blockT <= 0) { blockers = findBlockers(); blockT = BLOCKER_REFRESH; }
      if (blockers.length > 0) {
        ray.set(look, dir);
        const hit = ray.intersectObjects(blockers, true)[0];
        if (hit && hit.distance - WALL_CLEAR < d) d = Math.max(0.8, hit.distance - WALL_CLEAR);
      }
      const rate = d < distEff ? PULL_RATE : RELAX_RATE;
      distEff += (d - distEff) * (1 - Math.exp(-dt * rate));

      // place, keep above the ground, roll with the wobble when not steady
      const px = look.x + dir.x * distEff;
      const pz = look.z + dir.z * distEff;
      const floor = v.terrain.heightAt(px, pz) + CAM_FLOOR;
      const py = Math.max(look.y + dir.y * distEff, floor);
      v.camera.position.set(px, py, pz);

      const targetRoll = car.zone === 'steady' ? 0 : CAM_TILT * car.tilt[1];
      roll += (targetRoll - roll) * (1 - Math.exp(-dt * ROLL_RATE));
      v.camera.up.set(0, 1, 0);
      if (roll !== 0) {
        fwd.copy(dir).negate();
        v.camera.up.applyAxisAngle(fwd, roll);
      }
      v.camera.lookAt(look);
    },
    yaw() {
      const cam = v.camera.position;
      const fx = look.x - cam.x;
      const fz = look.z - cam.z;
      if (Math.hypot(fx, fz) < 1e-6) return yaw;
      return Math.atan2(fx, fz);
    },
  };
}
