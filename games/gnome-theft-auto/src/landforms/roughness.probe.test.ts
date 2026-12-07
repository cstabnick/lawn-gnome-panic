// Baseline probe: how rough is the world terrain? Samples heightAt on a square grid (8 m step) over the whole world and
// prints one JSON line (prefixed ROUGHNESS_PROBE). Writes the same JSON (pretty) to $PROBE_OUT when set. Asserts only
// that the numbers are finite and that all n*n samples were taken. Run it by hand; it builds the whole world grid.
//   PROBE_OUT=../../docs/roadmaps/gta-world-fill/wave3/w3-1/baseline.json npx vitest run src/landforms/roughness.probe.test.ts
// (from games/gnome-theft-auto). The game's tsconfig has no node types, so node modules load untyped (as terrainMap.probe.test.ts does).
import { describe, expect, it } from 'vitest';
import { heightAt } from '../terrain/terrain';
import { WORLD_HALF } from '../config';

const NODE = { fs: 'node:fs', path: 'node:path' };
const STEP = 8;
const CREASE_M = 0.5;
const STEEP_DEG = 35;

/** A crease on one axis: this second difference and the previous sample's are both over 0.5 m and of opposite sign. */
function isCrease(cur: number, prev: number): boolean {
  if (Math.abs(cur) <= CREASE_M || Math.abs(prev) <= CREASE_M) return false;
  return Math.sign(cur) !== Math.sign(prev);
}

function edgeSlopeDeg(dh: number): number {
  return (Math.atan(Math.abs(dh) / STEP) * 180) / Math.PI;
}

describe('terrain roughness probe', () => {
  it('measures the world terrain roughness', async () => {
    const n = Math.round((2 * WORLD_HALF) / STEP) + 1;
    const h = new Float64Array(n * n);
    for (let j = 0; j < n; j++) {
      const z = -WORLD_HALF + j * STEP;
      for (let i = 0; i < n; i++) {
        h[j * n + i] = heightAt(-WORLD_HALF + i * STEP, z);
      }
    }

    // (a) roughness: mean |second difference| over interior cells, both axes.
    const ax = new Float64Array(n * n);
    const az = new Float64Array(n * n);
    let sumAbs2 = 0;
    let countAbs2 = 0;
    for (let j = 1; j < n - 1; j++) {
      for (let i = 1; i < n - 1; i++) {
        const c = j * n + i;
        ax[c] = h[c - 1] - 2 * h[c] + h[c + 1];
        az[c] = h[c - n] - 2 * h[c] + h[c + n];
        sumAbs2 += Math.abs(ax[c]) + Math.abs(az[c]);
        countAbs2 += 2;
      }
    }
    const roughness = countAbs2 > 0 ? sumAbs2 / countAbs2 : 0;

    // (b) creases: interior samples where the x or z second difference is a crease (see isCrease) against the previous
    // sample along the same axis. The sample is counted once even if both axes fire.
    let creases = 0;
    for (let j = 2; j < n - 2; j++) {
      for (let i = 2; i < n - 2; i++) {
        const c = j * n + i;
        if (isCrease(ax[c], ax[c - 1]) || isCrease(az[c], az[c - n])) creases++;
      }
    }

    // (c) steep share and 99th-percentile slope over all grid edges (x and z neighbours, 8 m apart).
    const slopes = new Float64Array(2 * n * (n - 1));
    let k = 0;
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const c = j * n + i;
        if (i + 1 < n) slopes[k++] = edgeSlopeDeg(h[c + 1] - h[c]);
        if (j + 1 < n) slopes[k++] = edgeSlopeDeg(h[c + n] - h[c]);
      }
    }
    let steep = 0;
    for (let q = 0; q < k; q++) if (slopes[q] > STEEP_DEG) steep++;
    const sorted = slopes.subarray(0, k).slice().sort();
    const slopeP99Deg = k ? sorted[Math.min(k - 1, Math.floor(0.99 * (k - 1)))] : 0;
    const steepShare = k ? steep / k : 0;

    // (d) height range.
    let maxHeight = -Infinity;
    let minHeight = Infinity;
    for (const v of h) {
      if (v > maxHeight) maxHeight = v;
      if (v < minHeight) minHeight = v;
    }

    const result = {
      worldHalf: WORLD_HALF,
      stepM: STEP,
      n,
      samples: n * n,
      roughnessM: roughness,
      creases,
      creaseThresholdM: CREASE_M,
      steepShare,
      steepThresholdDeg: STEEP_DEG,
      slopeP99Deg,
      maxHeight,
      minHeight,
    };

    console.log('ROUGHNESS_PROBE ' + JSON.stringify(result));
    const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
    const out = env.PROBE_OUT;
    if (out) {
      const fs = (await import(/* @vite-ignore */ NODE.fs)) as {
        mkdirSync(p: string, o: { recursive: boolean }): void;
        writeFileSync(p: string, d: string): void;
      };
      const path = (await import(/* @vite-ignore */ NODE.path)) as { dirname(p: string): string };
      fs.mkdirSync(path.dirname(out), { recursive: true });
      fs.writeFileSync(out, JSON.stringify(result, null, 2) + '\n');
    }

    expect(h.length).toBe(n * n);
    for (const v of [roughness, creases, steepShare, slopeP99Deg, maxHeight, minHeight]) {
      expect(Number.isFinite(v)).toBe(true);
    }
  }, 120000);
});
