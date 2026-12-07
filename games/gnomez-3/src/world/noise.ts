// f64 port of the kernel's noise (assembly/sim.ts: hash2, valueNoise, fbm, ridged, and the
// waterStyle shaping in the topography pass). Owned by the E0 foundation.
import { hash2 } from './rng';
import { REGION_SIZE } from './tiles';
import type { WorldSpec } from './types';

export function valueNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  return (a * (1 - ux) + b * ux) * (1 - uy) + (c * (1 - ux) + d * ux) * uy;
}

export function fbm(x: number, y: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < 4; i++) {
    sum += valueNoise(x * freq, y * freq, (seed + i * 97) >>> 0) * amp;
    freq *= 2.03;
    amp *= 0.5;
  }
  return sum;
}

export function ridged(x: number, y: number, seed: number): number {
  let sum = 0;
  let amp = 0.55;
  let freq = 1;
  for (let i = 0; i < 3; i++) {
    const n = valueNoise(x * freq, y * freq, (seed + i * 131) >>> 0);
    const r = 1 - Math.abs(n * 2 - 1);
    sum += r * r * amp;
    freq *= 2.1;
    amp *= 0.5;
  }
  return sum;
}

/** Noise is sampled at world tile / scale, where scale = regions*REGION_SIZE/18 (world-size-relative, as the kernel's grid/18). */
export function terrainField(
  spec: WorldSpec,
  wx: number,
  wy: number,
): { elev: number; moisture: number; waterLevel: number } {
  const worldSize = spec.regions * REGION_SIZE;
  // Capped at 16 regions so larger worlds get more continents, not bigger ones.
  const scale = (Math.min(spec.regions, 16) * REGION_SIZE) / 18;
  const nx = wx / scale;
  const ny = wy / scale;
  const seed = spec.seed >>> 0;
  let elev = fbm(nx, ny, seed) * 0.65 + ridged(nx * 0.85, ny * 0.85, (seed + 313) >>> 0) * 0.35;
  const moisture = fbm(nx * 1.4 + 17.3, ny * 1.4 + 9.1, (seed + 777) >>> 0);

  let waterLevel = 0.3;
  if (spec.waterStyle === 0) {
    // Coastal Mainland: sea along the south and east edges.
    const southDist = worldSize - 1 - wy;
    const eastDist = worldSize - 1 - wx;
    const coastDist = Math.min(southDist, eastDist) + (elev - 0.5) * 42;
    if (coastDist < 22) elev *= 0.25;
    waterLevel = 0.27;
  } else if (spec.waterStyle === 1) {
    waterLevel = 0.34; // River Valleys
  } else if (spec.waterStyle === 2) {
    waterLevel = 0.48; // Archipelago
  } else {
    waterLevel = 0.2; // Arid Basin
  }
  return { elev, moisture: Math.min(1, Math.max(0, moisture)), waterLevel };
}
