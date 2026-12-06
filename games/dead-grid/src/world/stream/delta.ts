// STUB (E0). Real implementation: E4b.
import type { RegionTiles } from '../types';
import type { ChunkDelta, ChunkPlanes, ChunkId } from './types';

export function rleEncode(a: Uint8Array): Uint8Array {
  return a.slice();
}
export function rleDecode(a: Uint8Array, _outLen: number): Uint8Array {
  return a.slice();
}
export function encodeDelta(_base: RegionTiles, _live: ChunkPlanes, meta: { id: ChunkId; tick: number; slotToWid: (slot: number) => number; bases: Uint8Array; factions: number[] }): ChunkDelta {
  return { v: 1, id: meta.id, tick: meta.tick, tileDiff: new Uint8Array(0), roadCond: new Uint8Array(0), loot: new Uint8Array(0), claim: new Uint8Array(0), claimWids: [], bases: meta.bases, factions: meta.factions };
}
export function applyDeltaTiles(_base: RegionTiles, _d: ChunkDelta, _out: ChunkPlanes, _widToSlot: (wid: number) => number): void {}
export function applyDeltaLoot(_seeded: { lootFood: Uint8Array; lootWater: Uint8Array; lootGear: Uint8Array }, _d: ChunkDelta): void {}
