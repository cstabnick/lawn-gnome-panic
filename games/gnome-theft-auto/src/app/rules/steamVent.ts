// The Compost Steam Vent (moved verbatim out of app.ts frameBody, epic 4 wave A): a ground vehicle crossing the vent at
// (-255, -60) is thrown into the air, with a 2.5 s cooldown.
import type { Vehicle } from '../../types';

export interface SteamVentDeps {
  hopLowrider(v: Vehicle): boolean;
  airBlast(x: number, y: number, z: number, dx: number, dz: number): void;
  play(sound: string): void;
  toast(text: string): void;
}

export interface SteamVent {
  update(dt: number, v: Vehicle | null): void;
}

export const STEAM_VENT = { x: -255, z: -60, range: 7, cooldown: 2.5 } as const;

export function createSteamVent(deps: SteamVentDeps): SteamVent {
  let cooldown = 0;
  return {
    update(dt, v) {
      cooldown = Math.max(0, cooldown - dt);
      if (!(v && !v.spec.flies && cooldown <= 0 && Math.hypot(v.x - STEAM_VENT.x, v.z - STEAM_VENT.z) <= STEAM_VENT.range)) return;
      cooldown = STEAM_VENT.cooldown;
      if (!deps.hopLowrider(v)) v.vy = Math.max(v.vy, 9);
      deps.airBlast(STEAM_VENT.x, 0.5, STEAM_VENT.z, 0, 0);
      deps.play('bump');
      deps.toast('Compost Steam Vent!');
    },
  };
}
