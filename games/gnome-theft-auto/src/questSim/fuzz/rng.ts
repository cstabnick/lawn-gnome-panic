// Quest fuzzer: a small seeded random source, so a fuzz run can be replayed from its seed.
import { mulberry32 } from '../../core/math';

export { mulberry32 };

/** One element of `list`, chosen with `rng`. */
export function pick<T>(rng: () => number, list: readonly T[]): T {
  return list[Math.min(list.length - 1, Math.floor(rng() * list.length))];
}
