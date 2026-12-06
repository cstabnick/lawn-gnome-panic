// STUB (E0). Real implementation: E6c. Signatures are final.
import type { ChunkStore, WindowState } from '../world/stream/types';
import type { StreamKernel } from './kernelStream';

export interface SynthCounts { humans: number; zombies: number; infected: number; deer: number; wolves: number; boars: number }

export function synthesizeRecords(
  _k: StreamKernel,
  _counts: SynthCounts,
  _x0: number,
  _y0: number,
  _w: number,
  _h: number,
  _seed: number,
  _chunkId: number,
  _epoch: number,
): Uint8Array {
  return new Uint8Array(0);
}

export function emigrate(_k: StreamKernel, _store: ChunkStore, _regions: number, _win: WindowState, _tick: number): void {}

export function immigrate(_k: StreamKernel, _store: ChunkStore, _regions: number, _win: WindowState, _tick: number, _seed: number): void {}
