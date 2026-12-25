// Seeded, deterministic randomness for src/world. No Math.random, no Date.now.

export interface Rng {
  next(): number; // [0,1)
  int(n: number): number; // 0..n-1
  range(a: number, b: number): number; // [a,b)
  chance(p: number): boolean;
  pick<T>(a: readonly T[]): T;
  fork(tag: number): Rng;
}

/** mulberry32: small, fast, good enough for layout. */
export function makeRng(seed: number): Rng {
  let s = seed >>> 0;
  const next = (): number => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rng: Rng = {
    next,
    int: (n) => Math.floor(next() * n),
    range: (a, b) => a + next() * (b - a),
    chance: (p) => next() < p,
    pick: <T>(a: readonly T[]): T => a[Math.floor(next() * a.length)],
    fork: (tag) => makeRng(mixSeed(seed, tag)),
  };
  return rng;
}

/** Same integer hash as the kernel's hash2 (assembly/sim.ts). Stateless, returns [0,1). */
export function hash2(ix: number, iy: number, seed: number): number {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed >>> 0, 1442695041)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return (h & 0xffff) / 65535;
}

/** Combines integers into one unsigned 32-bit seed. */
export function mixSeed(...n: number[]): number {
  let h = 0x811c9dc5;
  for (const v of n) {
    h = Math.imul(h ^ (v | 0), 0x01000193) >>> 0;
    h = (h ^ (h >>> 16)) >>> 0;
  }
  return h >>> 0;
}
