import { describe, expect, it } from 'vitest';
import { fbm, ridged, terrainField } from './noise';
import type { WorldSpec } from './types';

const spec = (regions: number, waterStyle: 0 | 1 | 2 | 3 = 0): WorldSpec => ({
  seed: 4242,
  regions,
  regionSize: 1024,
  metersPerTile: 4,
  waterStyle,
});

/** The pre-cap formula: scale = worldSize / 18 for every world size. */
function oldTerrain(s: WorldSpec, wx: number, wy: number): { elev: number; moisture: number; waterLevel: number } {
  const worldSize = s.regions * 1024;
  const scale = worldSize / 18;
  const nx = wx / scale;
  const ny = wy / scale;
  const seed = s.seed >>> 0;
  let elev = fbm(nx, ny, seed) * 0.65 + ridged(nx * 0.85, ny * 0.85, (seed + 313) >>> 0) * 0.35;
  const moisture = fbm(nx * 1.4 + 17.3, ny * 1.4 + 9.1, (seed + 777) >>> 0);
  let waterLevel = 0.3;
  if (s.waterStyle === 0) {
    const southDist = worldSize - 1 - wy;
    const eastDist = worldSize - 1 - wx;
    const coastDist = Math.min(southDist, eastDist) + (elev - 0.5) * 42;
    if (coastDist < 22) elev *= 0.25;
    waterLevel = 0.27;
  } else if (s.waterStyle === 1) {
    waterLevel = 0.34;
  } else if (s.waterStyle === 2) {
    waterLevel = 0.48;
  } else {
    waterLevel = 0.2;
  }
  return { elev, moisture: Math.min(1, Math.max(0, moisture)), waterLevel };
}

/** Deterministic sample points spread over a 64-region world. */
function samplePoints(count: number): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let i = 0; i < count; i++) {
    const x = ((i * 7919) % 16000) + 37.5;
    const y = ((i * 104729) % 16000) + 11.25;
    out.push([x, y]);
  }
  return out;
}

describe('terrainField scale cap', () => {
  it('16 regions keeps the old worldSize/18 scale', () => {
    for (const style of [0, 1, 2, 3] as const) {
      const s = spec(16, style);
      for (const [x, y] of samplePoints(20)) {
        const got = terrainField(s, x, y);
        const want = oldTerrain(s, x, y);
        expect(got.elev).toBe(want.elev);
        expect(got.moisture).toBe(want.moisture);
        expect(got.waterLevel).toBe(want.waterLevel);
      }
    }
  });

  it('64 regions uses the 16-region scale (same elevation and moisture at the same coords, waterStyle 1)', () => {
    for (const [x, y] of samplePoints(20)) {
      const big = terrainField(spec(64, 1), x, y);
      const small = terrainField(spec(16, 1), x, y);
      expect(big.elev).toBe(small.elev);
      expect(big.moisture).toBe(small.moisture);
    }
  });
});
