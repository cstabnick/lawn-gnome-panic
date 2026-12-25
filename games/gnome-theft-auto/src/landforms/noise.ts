// Small deterministic noise and shape helpers for the landform generators. Pure and fast; same output on every load.
import { clamp, distToSeg, smoothstep } from '@lawn/level';

export { clamp, distToSeg, smoothstep };

const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

// 16 fixed unit gradients (no sin/cos at run time, so the Wasm kernel computes the very same numbers).
const GX = [0.980785, 0.83147, 0.55557, 0.19509, -0.19509, -0.55557, -0.83147, -0.980785, -0.980785, -0.83147, -0.55557, -0.19509, 0.19509, 0.55557, 0.83147, 0.980785];
const GZ = [0.19509, 0.55557, 0.83147, 0.980785, 0.980785, 0.83147, 0.55557, 0.19509, -0.19509, -0.55557, -0.83147, -0.980785, -0.980785, -0.83147, -0.55557, -0.19509];

function gradHash(ix: number, iz: number, seed: number): number {
  let h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iz | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b9);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 28;
}

/**
 * Smooth 2D gradient (Perlin) noise in [-1, 1], one feature per unit: scale the input (valueNoise(x / 80, z / 80, 3)).
 * (The name is kept from the value-noise version so every caller works; gradient noise has no lattice-shaped bumps.)
 */
export function valueNoise(x: number, z: number, seed = 0): number {
  const flx = Math.floor(x), flz = Math.floor(z);
  const ix = flx | 0, iz = flz | 0;
  const dx = x - flx, dz = z - flz;
  const fx = fade(dx), fz = fade(dz);
  const g00 = gradHash(ix, iz, seed), g10 = gradHash(ix + 1, iz, seed), g01 = gradHash(ix, iz + 1, seed), g11 = gradHash(ix + 1, iz + 1, seed);
  const n00 = GX[g00] * dx + GZ[g00] * dz;
  const n10 = GX[g10] * (dx - 1) + GZ[g10] * dz;
  const n01 = GX[g01] * dx + GZ[g01] * (dz - 1);
  const n11 = GX[g11] * (dx - 1) + GZ[g11] * (dz - 1);
  const top = n00 + (n10 - n00) * fx, bot = n01 + (n11 - n01) * fx;
  return (top + (bot - top) * fz) * 1.25;
}

/**
 * Fractal gradient noise, about [-1, 1]: the input is warped twice by low-frequency noise (so features curve), then up to
 * 3 octaves (each `lacunarity` times finer and `gain` times weaker; the finer octaves taper a little more), each on its
 * own rotated and offset lattice (Perlin is 0 on every lattice point, so nested lattices must not line up).
 */
export function fbm(x: number, z: number, seed = 0, octaves = 3, gain = 0.5, lacunarity = 2): number {
  const wx = x + 0.25 * valueNoise(x * 0.5 + 11.3, z * 0.5 + 5.7, seed + 9001);
  const wz = z + 0.25 * valueNoise(x * 0.5 + 3.1, z * 0.5 + 17.9, seed + 9002);
  const px = wx + 0.06 * valueNoise(wx * 1.3 + 7.7, wz * 1.3 + 2.3, seed + 9003);
  const pz = wz + 0.06 * valueNoise(wx * 1.3 + 13.9, wz * 1.3 + 9.1, seed + 9004);
  const n = octaves > 3 ? 3 : octaves;
  let sum = 0, amp = 1, norm = 0, f = 1;
  for (let o = 0; o < n; o++) {
    const rx = (px * 0.28 - pz * 0.96) * f + o * 19.17, rz = (px * 0.96 + pz * 0.28) * f + o * 7.31;
    sum += amp * valueNoise(rx, rz, seed + o * 101);
    norm += amp;
    amp *= o === 0 ? gain : gain * 0.6;
    f *= lacunarity;
  }
  return sum / norm;
}

/** Small-amplitude fine detail in [-1, 1] (one octave, ~1/6 of the relief's finest scale): added only where the ground is meant to be rough. */
export function detail(x: number, z: number, seed = 0): number {
  return valueNoise(x * 0.8 - z * 0.6 + 41.3, x * 0.6 + z * 0.8 + 23.9, seed + 7001);
}

/** Ridged noise in [0, 1]: rounded crests (1) along winding lines, wide troughs. The crest is a smooth |n|, so shoulders round off. */
export function ridged(x: number, z: number, seed = 0, octaves = 3): number {
  let sum = 0, amp = 1, norm = 0, f = 1;
  const e = 0.15, top = Math.sqrt(1 + e * e) - e;
  for (let o = 0; o < octaves; o++) {
    const v = valueNoise((x * 0.8 - z * 0.6) * f + o * 13.7, (x * 0.6 + z * 0.8) * f + o * 5.3, seed + o * 131);
    const n = 1 - (Math.sqrt(v * v + e * e) - e) / top;
    sum += amp * n * n;
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return sum / norm;
}

/** Distance from (x, z) to a polyline (a single point is a point). */
export function distToPolyline(x: number, z: number, points: readonly (readonly [number, number])[]): number {
  if (points.length === 1) return Math.hypot(x - points[0][0], z - points[0][1]);
  let best = Infinity;
  for (let i = 0; i + 1 < points.length; i++) {
    const d = distToSeg(x, z, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]);
    if (d < best) best = d;
  }
  return best;
}

/** The nearest point of a polyline: distance `d`, metres along it `s`, and its total length `len`. */
export function nearestOnPolyline(x: number, z: number, points: readonly (readonly [number, number])[]): { d: number; s: number; len: number } {
  let best = Infinity, bestS = 0, acc = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    const [ax, az] = points[i], [bx, bz] = points[i + 1];
    const vx = bx - ax, vz = bz - az;
    const l2 = vx * vx + vz * vz;
    const l = Math.sqrt(l2);
    const t = l2 > 0 ? clamp(((x - ax) * vx + (z - az) * vz) / l2, 0, 1) : 0;
    const d = Math.hypot(x - (ax + vx * t), z - (az + vz * t));
    if (d < best) { best = d; bestS = acc + t * l; }
    acc += l;
  }
  if (points.length === 1) best = Math.hypot(x - points[0][0], z - points[0][1]);
  return { d: best, s: bestS, len: acc };
}
