// Frame driver: feeds the cars that wear underglow to the light pool (pool.ts). Cars outside the pool keep only the
// emissive glow drawn by @lawn/glaze (fittings.ts).
import type * as THREE from 'three';
import type { Vehicle } from '../types';
import type { Tier } from '../engine/quality';
import { createLightPool, POOL_SIZE, type LightPool, type LightSource } from './pool';
import { flag } from '../core/flags';

export interface UnderglowLights {
  update(vehicles: readonly Vehicle[], camX: number, camZ: number, night: number, tier: Tier, t: number): void;
  pool: LightPool;
}

/** Soft pulse for lowriders only; every other car glows steadily. */
export function glowPulse(kind: string, t: number): number {
  return kind === 'lowrider' ? 1 + 0.2 * Math.sin(t * 3) : 1;
}

export function createUnderglowLights(scene: THREE.Scene, tier: Tier): UnderglowLights {
  const sizeFor = (t: Tier): number => { const o = Number(flag('glowlights', { doc: 'max underglow light pool size (capped at the high tier)', kind: 'dev' })); return Number.isFinite(o) && o > 0 ? Math.min(o, POOL_SIZE.high) : POOL_SIZE[t]; };
  const pool = createLightPool(scene, sizeFor(tier));
  let curTier = tier;
  const sources: LightSource[] = [];
  return {
    pool,
    update(vehicles, camX, camZ, night, tierNow, t) {
      if (tierNow !== curTier) { curTier = tierNow; pool.setSize(sizeFor(tierNow)); }
      sources.length = 0;
      for (const v of vehicles) {
        const c = v.look?.underglow;
        if (c === null || c === undefined) continue;
        sources.push({ id: v.id, x: v.x, y: v.y, z: v.z, color: c, pulse: glowPulse(v.kind, t) });
      }
      pool.update(sources, camX, camZ, night);
    },
  };
}
