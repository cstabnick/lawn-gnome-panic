// Chunk source (E5): serves 512x512 RegionTiles from an LRU cache or a module Web Worker.
// Sync mode (opts.sync, or no Worker global) materializes on the main thread on a microtask.
// Chunks are shared: callers must treat the returned RegionTiles as read-only.
import { materializeChunk } from '../materialize';
import { buildMacroWorld } from '../macro';
import type { RegionTiles, WorldSpec, MacroWorld } from '../types';
import { chunksPerSide, type ChunkSource } from './types';
import type { FromWorker, ToWorker } from './chunkWorker';

const MAX_IN_FLIGHT = 2;
const KEY_STRIDE = 65536;

interface Entry {
  cx: number;
  cy: number;
  promise: Promise<RegionTiles>;
  resolve: (tiles: RegionTiles) => void;
  reject: (err: Error) => void;
}

export function createChunkSource(
  spec: WorldSpec,
  opts?: { sync?: boolean; world?: MacroWorld; maxCached?: number; onMaterialize?: (cx: number, cy: number) => void },
): ChunkSource {
  const maxCached = Math.max(1, opts?.maxCached ?? 12);
  const side = chunksPerSide(spec.regions);
  const keyOf = (cx: number, cy: number): number => cy * KEY_STRIDE + cx;
  const inRange = (cx: number, cy: number): boolean =>
    Number.isInteger(cx) && Number.isInteger(cy) && cx >= 0 && cy >= 0 && cx < side && cy < side;

  const cache = new Map<number, RegionTiles>();
  const entries = new Map<number, Entry>(); // every unsettled request, queued or running
  const queue: number[] = []; // keys waiting to start, FIFO
  const active = new Set<number>(); // keys started (posted to the worker, or running sync)

  let disposed = false;
  let syncMode = opts?.sync === true || typeof Worker === 'undefined';
  let world: MacroWorld | null = opts?.world ?? null;
  let worker: Worker | null = null;
  let workerReady = false;

  const cacheSet = (key: number, tiles: RegionTiles): void => {
    cache.delete(key);
    cache.set(key, tiles);
    while (cache.size > maxCached) {
      const oldest = cache.keys().next().value as number;
      cache.delete(oldest);
    }
  };

  const finish = (key: number, tiles: RegionTiles): void => {
    const e = entries.get(key);
    entries.delete(key);
    if (!e) return;
    cacheSet(key, tiles);
    opts?.onMaterialize?.(e.cx, e.cy);
    e.resolve(tiles);
  };

  const fail = (key: number, err: unknown): void => {
    const e = entries.get(key);
    entries.delete(key);
    if (!e) return;
    e.reject(err instanceof Error ? err : new Error(String(err)));
  };

  const runSync = (key: number): void => {
    active.delete(key);
    const e = entries.get(key);
    if (!e || disposed) return;
    try {
      world ??= buildMacroWorld(spec);
      finish(key, materializeChunk(world, e.cx, e.cy));
    } catch (err) {
      fail(key, err);
    }
    pump();
  };

  const pump = (): void => {
    if (disposed) return;
    if (!syncMode && !workerReady) return;
    while (active.size < MAX_IN_FLIGHT && queue.length > 0) {
      const key = queue.shift() as number;
      const e = entries.get(key);
      if (!e) continue;
      active.add(key);
      if (syncMode) {
        void Promise.resolve().then(() => runSync(key));
      } else {
        const msg: ToWorker = { t: 'chunk', cx: e.cx, cy: e.cy };
        worker?.postMessage(msg);
      }
    }
  };

  // Worker failed: everything started or queued is re-run on the main thread from now on.
  const fallbackToSync = (reason: string): void => {
    if (syncMode) return;
    syncMode = true;
    workerReady = false;
    const w = worker;
    worker = null;
    if (w) {
      w.onmessage = null;
      w.onerror = null;
      w.terminate();
    }
    console.warn('chunk worker unavailable, materializing chunks on the main thread:', reason);
    const requeue = [...active].filter((k) => entries.has(k));
    active.clear();
    queue.unshift(...requeue);
    pump();
  };

  const startWorker = (): Worker | null => {
    try {
      const w = new Worker(new URL('./chunkWorker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (ev: MessageEvent<FromWorker>) => {
        if (disposed || worker !== w) return;
        const msg = ev.data;
        if (msg.t === 'ready') {
          workerReady = true;
          pump();
          return;
        }
        if (msg.t === 'chunk') {
          const key = keyOf(msg.cx, msg.cy);
          if (!active.has(key)) return;
          active.delete(key);
          finish(key, msg.tiles);
          pump();
          return;
        }
        fallbackToSync(msg.message);
      };
      w.onerror = (ev: ErrorEvent) => {
        if (disposed || worker !== w) return;
        fallbackToSync(ev.message || 'chunk worker error');
      };
      const init: ToWorker = { t: 'init', spec };
      w.postMessage(init);
      return w;
    } catch {
      return null;
    }
  };

  if (!syncMode) {
    worker = startWorker();
    if (!worker) syncMode = true;
  }

  const request = (cx: number, cy: number): Promise<RegionTiles> => {
    if (!inRange(cx, cy)) {
      return Promise.reject(new Error(`chunk (${cx},${cy}) is outside the world (${side}x${side} chunks)`));
    }
    const key = keyOf(cx, cy);
    const cached = cache.get(key);
    if (cached) {
      cache.delete(key);
      cache.set(key, cached);
      return Promise.resolve(cached);
    }
    const existing = entries.get(key);
    if (existing) return existing.promise;
    let resolve!: (tiles: RegionTiles) => void;
    let reject!: (err: Error) => void;
    const promise = new Promise<RegionTiles>((res, rej) => {
      resolve = res;
      reject = rej;
    });
    entries.set(key, { cx, cy, promise, resolve, reject });
    queue.push(key);
    pump();
    return promise;
  };

  return {
    request,
    peek(cx, cy) {
      if (!inRange(cx, cy)) return null;
      const key = keyOf(cx, cy);
      const cached = cache.get(key);
      if (!cached) return null;
      cache.delete(key);
      cache.set(key, cached);
      return cached;
    },
    prefetch(cx, cy) {
      if (!inRange(cx, cy)) return;
      const key = keyOf(cx, cy);
      if (cache.has(key) || entries.has(key)) return;
      void request(cx, cy).catch(() => {});
    },
    dispose() {
      // Pending promises are never resolved after dispose (nothing rejects either).
      disposed = true;
      if (worker) {
        worker.onmessage = null;
        worker.onerror = null;
        worker.terminate();
        worker = null;
      }
      cache.clear();
      entries.clear();
      queue.length = 0;
      active.clear();
    },
  };
}
