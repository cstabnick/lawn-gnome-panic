// Stable seeded choice (weighted rendezvous hashing): every candidate gets its own score from (seed, key, candidate id),
// and the best score wins. Adding a candidate to a list only changes the slots the new one wins (about 1 in n+1),
// and removing one only changes the slots it held, so growing a catalog (archetypes, prefabs) leaves most of an
// existing world as it was. The list's order never matters. Pure, no Math.random.

export interface Weighted { readonly id: string; readonly weight?: number }

/** FNV-1a of a string, as an unsigned 32-bit integer. */
export function stableHash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function mix(a: number, b: number, c: number): number {
  let h = (Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca6b) ^ Math.imul(c | 0, 0xc2b2ae35)) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x7feb352d) >>> 0;
  h ^= h >>> 15;
  h = Math.imul(h, 0x846ca68b) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/** Uniform (0, 1] for one (seed, key, id): never 0, so -ln is finite. */
export function stableUnit(seed: number, key: number, id: string): number {
  return (mix(seed, key, stableHash(id)) + 1) / 4294967296;
}

/** Rendezvous score of one candidate: lower is better. Weight <= 0 never wins (Infinity). */
export function stableScore(seed: number, key: number, c: Weighted): number {
  const w = c.weight ?? 1;
  if (!(w > 0)) return Infinity;
  return -Math.log(stableUnit(seed, key, c.id)) / w;
}

/** The candidate with the best score for (seed, key), or undefined for an empty list (or all weights <= 0). Ties go to the smaller id. */
export function stablePick<T extends Weighted>(seed: number, key: number, cands: readonly T[]): T | undefined {
  let best: T | undefined;
  let bs = Infinity;
  for (const c of cands) {
    const s = stableScore(seed, key, c);
    if (s < bs || (s === bs && best !== undefined && s !== Infinity && c.id < best.id)) { best = c; bs = s; }
  }
  return best;
}

/** Every candidate with weight > 0, best first. Take the first k for "pick k without repeats". */
export function stableRank<T extends Weighted>(seed: number, key: number, cands: readonly T[]): T[] {
  return cands
    .map((c) => ({ c, s: stableScore(seed, key, c) }))
    .filter((e) => e.s !== Infinity)
    .sort((a, b) => a.s - b.s || (a.c.id < b.c.id ? -1 : a.c.id > b.c.id ? 1 : 0))
    .map((e) => e.c);
}
