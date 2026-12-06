// Deterministic randomness for the rules: mulberry32 on sim.rng. Never Math.random in src/rules.
export function nextRandom(state: { rng: number }): number {
  let t = (state.rng = (state.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const rand = (sim: { rng: number }): number => nextRandom(sim);
/** Symmetric noise in -1..1. */
export const noise = (sim: { rng: number }): number => nextRandom(sim) * 2 - 1;
