// The near-miss detector (moved verbatim out of app.ts frameBody, epic 4 wave A): threading past moving NPC traffic at
// speed awards Acorns and boost, with a growing streak.
import type { Vehicle } from '../../types';

export interface NearMissDeps {
  aboveGround(x: number, y: number, z: number): number;
  earn(amount: number, reason: string): void;
  callout?(title: string, sub: string): void;
}

export interface NearMiss {
  update(dt: number, v: Vehicle | null, vehicles: readonly Vehicle[]): void;
}

export function createNearMiss(deps: NearMissDeps): NearMiss {
  let streak = 0;
  let resetT = 0;
  const cooldowns = new Map<number, number>();
  return {
    update(dt, v, vehicles) {
      if (resetT > 0) {
        resetT -= dt;
        if (resetT <= 0) streak = 0;
      }
      for (const [id, cd] of cooldowns) {
        if (cd - dt <= 0) cooldowns.delete(id);
        else cooldowns.set(id, cd - dt);
      }
      if (!(v && !v.spec.flies && deps.aboveGround(v.x, v.y, v.z) <= 0.5 && Math.abs(v.speed) >= 18)) return;
      for (const ov of vehicles) {
        if (ov === v || ov.driver !== 'npc' || ov.exploded || cooldowns.has(ov.id)) continue;
        const d = Math.hypot(v.x - ov.x, v.z - ov.z);
        const minGap = v.spec.radius + ov.spec.radius;
        if (d > minGap && d < minGap + 2.4) {
          cooldowns.set(ov.id, 4);
          streak++;
          resetT = 4.5;
          const bonus = 15 * Math.min(4, streak);
          deps.earn(bonus, 'Near Miss');
          v.boost = Math.min(100, (v.boost ?? 100) + 12);
          deps.callout?.('NEAR MISS!', streak > 1 ? `x${streak} (+${bonus} Acorns)` : `+${bonus} Acorns`);
          break;
        }
      }
    },
  };
}
