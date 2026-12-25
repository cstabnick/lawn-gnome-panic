// What every kernel window of one world shares (E11): ONE chunk store, one chunk source, one residency registry (a chunk is
// resident in at most one window), one warm-record set. Owned by E11.2 (streamer and session): the interfaces below are the
// contract the other E11 issues compile against; the bodies are filled in there.
import type { ChunkId, ChunkSource, ChunkStore } from '../world/stream/types';
import type { ShapePreset } from '../game/types';

export interface ResidencyRegistry {
  /** Marks `chunks` resident in window `owner`. Returns false (and changes nothing) if any is another window's. */
  claim(owner: number, chunks: readonly ChunkId[]): boolean;
  /** Everything `owner` holds is released (window evicted or disposed). */
  release(owner: number): void;
  /** Window id holding the chunk, or -1. */
  ownerOf(id: ChunkId): number;
  chunksOf(owner: number): ChunkId[];
}

export interface SharedWorld {
  store: ChunkStore;
  source: ChunkSource;
  registry: ResidencyRegistry;
  /** Chunk ids whose agents sit in the store as warm records (shared by all streamers so the sweep skips them). */
  warm: Set<ChunkId>;
  seed: number;
  preset: ShapePreset;
  regions: number;
  /** Window id (Session.id) that runs the world-tier sweep; the others only emigrate and immigrate. */
  sweepOwner: number;
  /** Next secondary window id (Session.id); createWindowSession takes it and bumps it. Starts at 1. */
  nextWindowId?: number;
  /** Faction world-id counter shared by every window's ledger. */
  widCounter?: { next: number };
  /** The world params every window of this world was built with (createWindowSession reuses them). */
  simParams?: import('./bridge').SimParams;
}

export function createResidencyRegistry(): ResidencyRegistry {
  const owner = new Map<ChunkId, number>();
  return {
    claim(who, chunks) {
      for (const c of chunks) { const o = owner.get(c); if (o !== undefined && o !== who) return false; }
      for (const c of chunks) owner.set(c, who);
      return true;
    },
    release(who) { for (const [c, o] of owner) if (o === who) owner.delete(c); },
    ownerOf(id) { return owner.get(id) ?? -1; },
    chunksOf(who) { const out: ChunkId[] = []; for (const [c, o] of owner) if (o === who) out.push(c); return out; },
  };
}
