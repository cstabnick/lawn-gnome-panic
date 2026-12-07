// Test terrain for the slope probe (W4-4): replaces the real terrain.ts height functions with one analytic profile, so a
// 15-degree strip is exact. Only used by *.test.ts through vi.mock('../terrain/terrain', ...).
import type { GroundProbe } from '@lawn/vehicle';

/** The ground height at (x, z); swap `fn` per scenario. */
export const slopeWorld: { fn: (x: number, z: number) => number } = { fn: () => 0 };

const D = 0.5;
function normal(x: number, z: number): { x: number; y: number; z: number } {
  const dx = (slopeWorld.fn(x + D, z) - slopeWorld.fn(x - D, z)) / (2 * D);
  const dz = (slopeWorld.fn(x, z + D) - slopeWorld.fn(x, z - D)) / (2 * D);
  const l = Math.hypot(dx, 1, dz);
  return { x: -dx / l, y: 1 / l, z: -dz / l };
}

/** Ray march then bisect, the same way terrain.ts LAND_PROBE finds the ground. */
const probe: GroundProbe = {
  cast(o, d, maxDist) {
    const h = (t: number) => o.y + d.y * t - slopeWorld.fn(o.x + d.x * t, o.z + d.z * t);
    const hit = (t: number) => {
      const p = { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t };
      return { distance: t, normal: normal(p.x, p.z), point: p };
    };
    if (h(0) <= 0) return d.y < 0 ? hit(0) : null;
    let lo = 0;
    for (let t = 0.5; ; t += 0.5) {
      const tt = Math.min(t, maxDist);
      if (h(tt) <= 0) {
        let hi = tt;
        for (let k = 0; k < 12; k++) {
          const mid = (lo + hi) / 2;
          if (h(mid) > 0) lo = mid; else hi = mid;
        }
        return hit(hi);
      }
      if (tt >= maxDist) return null;
      lo = tt;
    }
  },
};

/** vi.mock('../terrain/terrain', async (orig) => (await import('./slopeTerrain')).mockTerrain(await orig())) */
export function mockTerrain<T extends object>(orig: T): T {
  return {
    ...orig,
    terrainFlat: () => false,
    heightAt: (x: number, z: number) => slopeWorld.fn(x, z),
    groundAt: (x: number, z: number) => slopeWorld.fn(x, z),
    aboveGround: (x: number, y: number, z: number) => y - slopeWorld.fn(x, z),
    normalAt: (x: number, z: number) => normal(x, z),
    terrainProbe: () => probe,
  };
}

export const SLOPE = Math.tan((15 * Math.PI) / 180);

export interface Scenario {
  fn: (x: number, z: number) => number;
  x: number; z: number; yaw: number; seconds: number;
}
const TOP = 30; // length of the ramp (m, along x)
/** A flat approach, a 15-degree ramp of TOP metres, a flat top: the kinks are where a chassis bounces. */
const ramp = (x: number): number => SLOPE * Math.max(0, Math.min(TOP, x));
/** The test hill's shape with its steepest flank at 15 degrees (sigma 25 m): a smooth up-and-over. */
const SIGMA = 25;
const hill = (x: number): number => ((SLOPE * SIGMA) / Math.exp(-0.5)) * Math.exp(-(x * x) / (2 * SIGMA * SIGMA));

/** Every probe and regression scenario. Heading yaw: 0 = +z, pi/2 = +x. */
export const SCENARIOS: Record<string, Scenario> = {
  flat: { fn: () => 0, x: 0, z: 0, yaw: Math.PI / 2, seconds: 14 },
  up: { fn: (x) => SLOPE * x, x: 0, z: 0, yaw: Math.PI / 2, seconds: 14 },
  down: { fn: (x) => SLOPE * x, x: 300, z: 0, yaw: -Math.PI / 2, seconds: 14 },
  across: { fn: (x) => SLOPE * x, x: 0, z: 0, yaw: 0, seconds: 14 },
  rampUp: { fn: ramp, x: -50, z: 0, yaw: Math.PI / 2, seconds: 14 },
  rampDown: { fn: ramp, x: 80, z: 0, yaw: -Math.PI / 2, seconds: 14 },
  hill: { fn: hill, x: -90, z: 0, yaw: Math.PI / 2, seconds: 24 },
};
