// src/world/stream/types.ts (E0; read-only for workers). Positions in records and deltas are CHUNK-LOCAL (0..511), never window-local, never world.
import type { Lot, MacroWorld, RegionTiles, WorldSpec } from '../types';

export const CHUNK = 1024, WINDOW = 2048, BAND = 32, SWEEP_TICKS = 64;
export const AGENT_REC_BYTES = 56, BASE_REC_BYTES = 24, FACTION_REC_BYTES = 192; // NOT 40: an agent is 53 bytes (49 SoA fields + uid) padded to 56
export const LOOT_BLOCK = 16, LOOT_BLOCKS = 64; // delta.loot = 3 planes (food,water,gear) x 64*64 block means (u8)
export const KIND_HUMAN = 1, KIND_ZOMBIE = 2, KIND_ANIMAL = 3; // AG_KIND values; animal subkinds: 0 deer, 1 wolf, 2 boar

export type ChunkId = number; // cy * (regions*2) + cx

export function chunksPerSide(regions: number): number {
  return regions * 2;
}
export function chunkIdOf(cx: number, cy: number, regions: number): ChunkId {
  return cy * chunksPerSide(regions) + cx;
}
export function chunkXY(id: ChunkId, regions: number): { cx: number; cy: number } {
  const side = chunksPerSide(regions);
  return { cx: id % side, cy: Math.floor(id / side) };
}

export interface WindowState { originX: number; originY: number } // world tiles, multiples of 512, window = [origin, origin+1024)
export interface PopulationDensity { humans: number; zombies: number; animals: number } // initial counts per 1024x1024 region
export interface ChunkSummary {
  id: ChunkId; humans: number; zombies: number; infected: number; deer: number; wolves: number; boars: number;
  food: number; water: number; gear: number; factions: Array<{ fid: number; pop: number }> /*max 2*/; lastSweep: number; touched: boolean;
}
export interface ChunkPlanes { tile: Uint8Array; roadCond: Uint8Array; lootFood: Uint8Array; lootWater: Uint8Array; lootGear: Uint8Array; claim: Uint8Array } // each 512*512, chunk-local
export interface ChunkDelta {
  v: 1; id: ChunkId; tick: number;
  tileDiff: Uint8Array; // rle(xor(base.tile, live.tile)) over 512*512
  roadCond: Uint8Array; // sparse entries (u32 LE index, u8 value) for ROAD/STREET tiles whose live roadCond != base
  loot: Uint8Array; // rle of 3*4096 u8: mean live loot of every LOOT_BLOCK x LOOT_BLOCK block (food, water, gear planes)
  claim: Uint8Array; // rle of palette indices (0 = unclaimed, k = claimWids[k-1]) over 512*512
  claimWids: number[]; // world faction ids used by `claim`
  bases: Uint8Array; // n * BASE_REC_BYTES, positions chunk-local
  factions: number[]; // world faction ids whose seat is in this chunk
}
export interface ChunkStore {
  summary(id: ChunkId): ChunkSummary; // the stored summary, or the baseline for an untouched chunk (a copy)
  baseline(id: ChunkId): ChunkSummary; // always the seed-derived baseline (carrying capacity), never stored
  setSummary(s: ChunkSummary): void; // marks the chunk touched
  touchedIds(): ChunkId[]; // ascending
  putDelta(d: ChunkDelta): void; delta(id: ChunkId): ChunkDelta | null;
  putWarm(id: ChunkId, recs: Uint8Array): void; // exact agent records; LRU max 16 chunks / 8 MB; the oldest collapse into the summary
  takeWarm(id: ChunkId): Uint8Array | null; // removes and returns
  putFaction(wid: number, rec: Uint8Array): void; faction(wid: number): Uint8Array | null; dropFaction(wid: number): void;
  putAllegiance(uid: number, wid: number): void; takeAllegiance(uid: number): number | undefined;
  bytes(): number; // approx memory; cap 24 MB (warm records collapse first, summaries never dropped)
  serialize(): Uint8Array; // versioned binary, header u32 magic 'DGST' then u8 version 1
}
export declare function createChunkStore(world: MacroWorld, density: PopulationDensity, opts?: { capBytes?: number; warmChunks?: number }): ChunkStore;
export declare function deserializeChunkStore(bytes: Uint8Array, world: MacroWorld, density: PopulationDensity): ChunkStore;
export interface ChunkSource { // E5; src/world/stream/chunkSource.ts
  request(cx: number, cy: number): Promise<RegionTiles>; // size 512; resolves from cache or worker
  peek(cx: number, cy: number): RegionTiles | null; // cached chunk or null
  prefetch(cx: number, cy: number): void; // fire and forget
  dispose(): void;
}
export declare function createChunkSource(spec: WorldSpec, opts?: { sync?: boolean; world?: MacroWorld; maxCached?: number; onMaterialize?: (cx: number, cy: number) => void }): ChunkSource;
export interface StreamStats {
  originX: number; originY: number; shifts: number; pending: boolean; storeBytes: number;
  touchedChunks: number; warmChunks: number; awakeChunks: number; farHumans: number; farZombies: number; farAnimals: number;
}
export interface StreamCommand { tick: number; chunk: ChunkId; kind: string; args: number[] } // args in WORLD tiles
export interface WindowView { originX: number; originY: number; worldSize: number; lots: Lot[] /*window-local x,y*/ }
// summary.ts (E4a):
export declare function baselineSummary(w: MacroWorld, id: ChunkId, density: PopulationDensity): ChunkSummary;
export declare function sweepSummaries(s: ChunkStore, w: MacroWorld, tick: number, awake: ChunkId[], opts?: { births?: boolean }): void;
export declare function awakeChunks(s: ChunkStore, regions: number, win: WindowState): ChunkId[];
export declare function sweepDue(regions: number, win: WindowState, tick: number, warm: ReadonlySet<ChunkId>): ChunkId[]; // E7 tiered cadence
export declare function sweepPeriod(dist: number): number;
// delta.ts (E4b):
export declare function rleEncode(a: Uint8Array): Uint8Array;
export declare function rleDecode(a: Uint8Array, outLen: number): Uint8Array;
export declare function encodeDelta(base: RegionTiles, live: ChunkPlanes, meta: { id: ChunkId; tick: number; slotToWid: (slot: number) => number; bases: Uint8Array; factions: number[] }): ChunkDelta;
export declare function applyDeltaTiles(base: RegionTiles, d: ChunkDelta, out: ChunkPlanes, widToSlot: (wid: number) => number): void; // writes tile, roadCond, claim (slot+1, 0 when widToSlot gives -1)
export declare function applyDeltaLoot(seeded: { lootFood: Uint8Array; lootWater: Uint8Array; lootGear: Uint8Array }, d: ChunkDelta): void; // scales cells down per block, never up
