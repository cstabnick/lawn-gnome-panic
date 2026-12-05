// Third-person follow camera behind the carrier, with the orbit input. Stub until V12 (docs/roadmaps/homeward-gnome/E1-areas.md).
import { CAM } from '../config';
import type { CameraInput, CameraRig, CarrierView, ViewCtx } from './types';

export function createCamera(v: ViewCtx, cv: CarrierView, cam: CameraInput): CameraRig {
  return {
    update(dt) {
      const [x, y, z] = v.sim.carrier.pos;
      const f = v.sim.carrier.facing;
      v.camera.position.set(x - Math.sin(f) * CAM.back, y + CAM.up, z - Math.cos(f) * CAM.back);
      v.camera.lookAt(x, y + 0.8, z);
      cam.dx = 0; cam.dy = 0; cam.zoom = 0;
    },
    yaw() {
      return v.sim.carrier.facing;
    },
  };
}
