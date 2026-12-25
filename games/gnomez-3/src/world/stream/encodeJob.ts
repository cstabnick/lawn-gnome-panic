// One chunk-eviction delta encode, as plain data so it can run on the main thread or in encodeWorker.ts.
import type { RegionTiles } from '../types';
import { encodeDelta } from './delta';
import type { ChunkDelta, ChunkId, ChunkPlanes } from './types';

export interface EncodeJob {
  id: ChunkId;
  tick: number;
  base: RegionTiles;
  live: ChunkPlanes;
  bases: Uint8Array;
  factions: number[];
  /** Snapshot of the faction ledger: slotToWid[slot] (slots outside the array map to -1). */
  slotToWid: Int32Array;
}

export function runEncodeJob(job: EncodeJob): ChunkDelta {
  const map = job.slotToWid;
  return encodeDelta(job.base, job.live, {
    id: job.id,
    tick: job.tick,
    slotToWid: (slot) => (slot >= 0 && slot < map.length ? map[slot] : -1),
    bases: job.bases,
    factions: job.factions,
  });
}
