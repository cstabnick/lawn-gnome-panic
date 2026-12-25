// Kiln-Shield fraud (moved verbatim out of app.ts frameBody, epic 4 wave A): a fast NPC vehicle that touches the player
// on foot hurts them (a hard hit knocks them flat) and the Kiln-Shield policy pays out.
import type { Vehicle } from '../../types';

export interface FraudDeps {
  player: {
    x: number; z: number; airborne: boolean; ragdolling: boolean;
    hurt(amount: number): void; ragdoll(vx: number, vy: number, vz: number): void;
  };
  playerRadius: number;
  setWeaponsVisible(visible: boolean): void;
  onRagdollImpact(speed: number, x: number, z: number): number;
  play(sound: string): void;
  toast(text: string, ms?: number): void;
}

export interface Fraud {
  /** `onFoot` is true when the player drives nothing; `dead` while the death sequence runs. */
  update(dt: number, vehicles: readonly Vehicle[], onFoot: boolean, dead: boolean): void;
}

export const FRAUD_COOLDOWN = 2;

export function createFraud(deps: FraudDeps): Fraud {
  let cooldown = 0;
  return {
    update(dt, vehicles, onFoot, dead) {
      const { player } = deps;
      cooldown = Math.max(0, cooldown - dt);
      if (!(onFoot && !player.airborne && !player.ragdolling && !dead && cooldown <= 0)) return;
      for (const veh of vehicles) {
        if (veh.driver !== 'npc' || Math.abs(veh.speed) <= 4) continue;
        const dx = player.x - veh.x;
        const dz = player.z - veh.z;
        const dist = Math.hypot(dx, dz);
        if (dist <= veh.spec.radius + deps.playerRadius + 0.3) {
          cooldown = FRAUD_COOLDOWN;
          const nx = dist > 0.01 ? dx / dist : 1;
          const nz = dist > 0.01 ? dz / dist : 0;
          player.x += nx * 0.8;
          player.z += nz * 0.8;
          player.hurt(0.12);
          // A proper hit (not a nudge) knocks the gnome flat: thrown along the vehicle's travel and up, then it gets up.
          const hitSpeed = Math.abs(veh.speed);
          if (hitSpeed > 8) {
            const dir = Math.sign(veh.speed) || 1;
            const f = Math.min(hitSpeed, 25);
            player.ragdoll(Math.sin(veh.yaw) * dir * f * 0.8 + nx * 2, 3 + f * 0.3, Math.cos(veh.yaw) * dir * f * 0.8 + nz * 2);
            deps.setWeaponsVisible(false);
          }
          deps.play('bump');
          const payout = deps.onRagdollImpact(Math.abs(veh.speed), player.x, player.z);
          if (payout > 0) deps.toast(`KILN-SHIELD FRAUD: +${payout} Acorns!`, 4000);
          break;
        }
      }
    },
  };
}
