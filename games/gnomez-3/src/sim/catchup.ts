// Catch-up (E12.2): when a saved world is loaded again, run the world tier for the days that passed. STUB: the E12.2
// issue fills the bodies and keeps these signatures.
import type { ChunkId, ChunkStore, WindowState } from '../world/stream/types';
import { CHUNK, SWEEP_TICKS } from '../world/stream/types';
import { sweepDue, sweepSummaries } from '../world/stream/summary';
import type { MacroWorld } from '../world/types';

export interface CatchUpOpts {
  store: ChunkStore;
  world: MacroWorld;
  regions: number;
  /** Chunks resident in a window (the sweep must skip them), as `SharedWorld.warm`/residency say; default none. */
  skipIds?: ReadonlySet<number>;
  fromTick: number;
  toTick: number;
  /** Most days to run, default 14. */
  maxDays?: number;
  /** Called between sweeps with 0..1; the loop yields to the event loop at least every 50 ms. */
  onProgress?(done01: number): void;
}

export interface CatchUpResult {
  /** Ticks the world tier actually covered (<= toTick - fromTick, capped by maxDays). */
  ticks: number;
  days: number;
  sweeps: number;
  /** True when the cap cut the span short. */
  capped: boolean;
}

const TICKS_PER_DAY = 1440;
const DEFAULT_MAX_DAYS = 14;
const YIELD_MS = 50;
const NO_SKIP: ReadonlySet<ChunkId> = new Set();
// A window far outside the world: no chunk is resident in it, so only skipIds excludes chunks (same trick as the parked streamer).
const FAR_WINDOW: WindowState = { originX: -8 * CHUNK, originY: -8 * CHUNK };

/** Real seconds since `savedAtMs` as world ticks (1 tick per second), 0 when savedAtMs is in the future. */
export function elapsedTicks(savedAtMs: number, nowMs: number): number {
  return Math.max(0, Math.floor((nowMs - savedAtMs) / 1000));
}

function now(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export async function catchUp(opts: CatchUpOpts): Promise<CatchUpResult> {
  const maxDays = opts.maxDays ?? DEFAULT_MAX_DAYS;
  const span = Math.max(0, opts.toTick - opts.fromTick);
  const cap = Math.max(0, Math.floor(maxDays * TICKS_PER_DAY));
  const capped = span > cap;
  const ticks = Math.min(span, cap);
  if (ticks === 0) return { ticks: 0, days: 0, sweeps: 0, capped };

  const skip = opts.skipIds ?? NO_SKIP;
  const first = Math.floor(opts.fromTick / SWEEP_TICKS);
  const last = Math.floor((opts.fromTick + ticks) / SWEEP_TICKS);
  const total = last - first + 1;
  let sweeps = 0;
  let sliceStart = now();
  for (let idx = first; idx <= last; idx++) {
    const tick = idx * SWEEP_TICKS;
    const due = sweepDue(opts.regions, FAR_WINDOW, tick, skip);
    sweepSummaries(opts.store, opts.world, tick, due);
    sweeps++;
    if (idx < last && now() - sliceStart >= YIELD_MS) {
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
      opts.onProgress?.((idx - first + 1) / total);
      sliceStart = now();
    }
  }
  return { ticks, days: ticks / TICKS_PER_DAY, sweeps, capped };
}
