// STUB (E0). Real implementation: E4b.
import type { MacroWorld } from '../types';
import type { ChunkDelta, ChunkId, ChunkStore, ChunkSummary, PopulationDensity } from './types';
import { baselineSummary } from './summary';

export function createChunkStore(world: MacroWorld, density: PopulationDensity, _opts?: { capBytes?: number; warmChunks?: number }): ChunkStore {
  const touched = new Map<ChunkId, ChunkSummary>();
  const deltas = new Map<ChunkId, ChunkDelta>();
  const warm = new Map<ChunkId, Uint8Array>();
  const factions = new Map<number, Uint8Array>();
  const allegiance = new Map<number, number>();
  return {
    summary: (id) => ({ ...(touched.get(id) ?? baselineSummary(world, id, density)) }),
    baseline: (id) => baselineSummary(world, id, density),
    setSummary: (s) => { touched.set(s.id, { ...s, touched: true }); },
    touchedIds: () => [...touched.keys()].sort((a, b) => a - b),
    putDelta: (d) => { deltas.set(d.id, d); },
    delta: (id) => deltas.get(id) ?? null,
    putWarm: (id, recs) => { warm.set(id, recs); },
    takeWarm: (id) => { const r = warm.get(id) ?? null; warm.delete(id); return r; },
    putFaction: (wid, rec) => { factions.set(wid, rec); },
    faction: (wid) => factions.get(wid) ?? null,
    dropFaction: (wid) => { factions.delete(wid); },
    putAllegiance: (uid, wid) => { allegiance.set(uid, wid); },
    takeAllegiance: (uid) => { const w = allegiance.get(uid); allegiance.delete(uid); return w; },
    bytes: () => 0,
    serialize: () => new Uint8Array(0),
  };
}

export function deserializeChunkStore(_bytes: Uint8Array, world: MacroWorld, density: PopulationDensity): ChunkStore {
  return createChunkStore(world, density);
}
