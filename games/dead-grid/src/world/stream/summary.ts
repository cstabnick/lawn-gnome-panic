// STUB (E0). Real implementation: E4a.
import type { MacroWorld } from '../types';
import type { ChunkId, ChunkStore, ChunkSummary, PopulationDensity, WindowState } from './types';

export function baselineSummary(_w: MacroWorld, id: ChunkId, _density: PopulationDensity): ChunkSummary {
  return { id, humans: 0, zombies: 0, infected: 0, deer: 0, wolves: 0, boars: 0, food: 0, water: 0, gear: 0, factions: [], lastSweep: 0, touched: false };
}
export function sweepSummaries(_s: ChunkStore, _w: MacroWorld, _tick: number, _awake: ChunkId[], _opts?: { births?: boolean }): void {}
export function awakeChunks(_s: ChunkStore, _regions: number, _win: WindowState): ChunkId[] {
  return [];
}
