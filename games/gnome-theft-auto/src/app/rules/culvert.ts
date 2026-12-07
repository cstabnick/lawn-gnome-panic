// The Under-Deck Culvert shortcut (moved verbatim out of app.ts frameBody, epic 4 wave A): stepping within 4.5 m of one
// portal carries the player (and the vehicle they drive) to the other, with a 4 s cooldown.
import type { Vehicle } from '../../types';

export interface CulvertPortals { readonly downtown: { readonly x: number; readonly z: number }; readonly canal: { readonly x: number; readonly z: number } }

export interface CulvertDeps {
  portals: CulvertPortals;
  player: { x: number; z: number; yaw: number; airborne: boolean; respawn(x: number, z: number, yaw: number): void; updateRiding(a: number, b: number): void };
  syncVehicleMesh(v: Vehicle, dt: number): void;
  play(sound: string): void;
  toast(text: string): void;
}

export interface Culvert {
  /** Call once per frame: `v` is the vehicle the player drives (null on foot), `dead` is true while the death sequence runs. */
  update(dt: number, v: Vehicle | null, dead: boolean): void;
}

export const CULVERT_RANGE = 4.5;
export const CULVERT_COOLDOWN = 4;

export function createCulvert(deps: CulvertDeps): Culvert {
  let cooldown = 0;
  return {
    update(dt, v, dead) {
      const { player, portals } = deps;
      cooldown = Math.max(0, cooldown - dt);
      if (player.airborne || dead || cooldown > 0 || (v && v.spec.flies)) return;
      const dtDist = Math.hypot(player.x - portals.downtown.x, player.z - portals.downtown.z);
      const cnDist = Math.hypot(player.x - portals.canal.x, player.z - portals.canal.z);
      if (dtDist > CULVERT_RANGE && cnDist > CULVERT_RANGE) return;
      cooldown = CULVERT_COOLDOWN;
      const dest = dtDist <= CULVERT_RANGE ? portals.canal : portals.downtown;
      const nx = dest.x + 6;
      const nz = dest.z + 6;
      if (v) {
        v.x = nx; v.z = nz; v.speed *= 0.4;
        deps.syncVehicleMesh(v, 0);
        player.updateRiding(0, 0);
      } else {
        player.respawn(nx, nz, player.yaw);
      }
      deps.play('door');
      deps.toast('Under-Deck Culvert: shortcut through the storm drain!');
    },
  };
}
