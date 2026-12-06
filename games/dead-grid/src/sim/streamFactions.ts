// STUB (E0). Real implementation: E6d. Signatures are final.
import type { ChunkDelta, ChunkStore } from '../world/stream/types';
import type { StreamKernel } from './kernelStream';

export interface FactionLedger {
  slotToWid(slot: number): number; // -1 unknown
  widToSlot(wid: number): number; // -1 not resident
  sync(k: StreamKernel): void; // register newly founded slots: new wid from a counter, keyed by (slot, founded tick)
}

export function createLedger(): FactionLedger {
  return { slotToWid: () => -1, widToSlot: () => -1, sync: () => {} };
}

export function freezeStrip(
  _k: StreamKernel,
  _led: FactionLedger,
  _store: ChunkStore,
  _rect: { x0: number; y0: number; x1: number; y1: number },
): { bases: Uint8Array; factions: number[] } {
  return { bases: new Uint8Array(0), factions: [] };
}

export function reattachAllegiances(_k: StreamKernel, _led: FactionLedger, _store: ChunkStore): void {}

export function restoreStrip(
  _k: StreamKernel,
  _led: FactionLedger,
  _store: ChunkStore,
  _delta: ChunkDelta | null,
  _chunkOx: number,
  _chunkOy: number,
): void {}
