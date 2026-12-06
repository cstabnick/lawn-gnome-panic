// STUB (E0): sync-only source over materializeChunk. Real implementation: E5 (worker + cache).
import { materializeChunk } from '../materialize';
import { buildMacroWorld } from '../macro';
import type { RegionTiles, WorldSpec, MacroWorld } from '../types';
import type { ChunkSource } from './types';

export function createChunkSource(spec: WorldSpec, opts?: { sync?: boolean; world?: MacroWorld; maxCached?: number; onMaterialize?: (cx: number, cy: number) => void }): ChunkSource {
  const world = opts?.world ?? buildMacroWorld(spec);
  const cache = new Map<string, RegionTiles>();
  const get = (cx: number, cy: number): RegionTiles => {
    const k = cx + ',' + cy;
    let r = cache.get(k);
    if (!r) {
      r = materializeChunk(world, cx, cy);
      cache.set(k, r);
      opts?.onMaterialize?.(cx, cy);
    }
    return r;
  };
  return {
    request: async (cx, cy) => get(cx, cy),
    peek: (cx, cy) => cache.get(cx + ',' + cy) ?? null,
    prefetch: (cx, cy) => { get(cx, cy); },
    dispose: () => cache.clear(),
  };
}
