// Test helpers for the raw WASM kernel. Copied from import.test.ts (which is left unchanged).
import { SIM_WASM_BASE64 } from '../wasm/simBytes';

export interface Kernel {
  memory: WebAssembly.Memory;
  generateWorld(seed: number, size: number, waterStyle: number): void;
  stepTicks(count: number): void;
  beginImportWorld(size: number, seed: number): void;
  finishImportWorld(herdCount: number): void;
  getCfgPtr(): number;
  getElevationPtr(): number;
  getWaterDepthPtr(): number;
  getRoadCondPtr(): number;
  getStatsPtr(): number;
  getTileTypePtr(): number;
  getLootFoodPtr(): number;
  getLootTablePtr(): number;
  getAgKindPtr(): number;
  getAgSubkindPtr(): number;
  getAgXPtr(): number;
  getAgYPtr(): number;
  getHerdHintPtr(): number;
}

export const TILE_GRASS = 3;
export const TILE_ROAD = 7;

// Order matches DEFAULT_PARAMS in bridge.ts (applyParams cfg indices 0..25).
export const DEFAULT_CFG = [
  0.42, 0.56, 0.52, 0.35, 1, 1, 1, 1, 1, 0.22, 0.65, 0.05, 300, 500, 200, 1,
  0.35, 1, 0.65, 0.25, 0.45, 0.15, 0.3, 1, 1, 1,
];

export async function instantiate(): Promise<Kernel> {
  const bin = atob(SIM_WASM_BASE64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const { instance } = await WebAssembly.instantiate(bytes.buffer as ArrayBuffer, {
    env: {
      abort() {
        throw new Error('WASM abort');
      },
    },
  });
  return instance.exports as unknown as Kernel;
}

export function setCfg(ex: Kernel, values: number[]): void {
  const f = new Float32Array(ex.memory.buffer, ex.getCfgPtr(), 64);
  f.fill(0);
  values.forEach((v, i) => {
    f[i] = v;
  });
}

export function setLootTable(ex: Kernel): void {
  // 18 rows x 4 f32; rows 14..17 are used by the imported-world tile types.
  new Float32Array(ex.memory.buffer, ex.getLootTablePtr(), 18 * 4).fill(1);
}

export function fnv1a(bytes: Uint8Array): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Imports a size x size grass window (default 1024) with a road cross along the middle row and column.
 * The agent counts come from the cfg init counts (cfg 12 humans, 13 zombies, 14 animals):
 * `opts.agents` is split 60% humans, 25% zombies, the rest animals.
 * Herds: none (finishImportWorld(0)).
 */
export function loadGrassWindow(ex: Kernel, seed: number, opts: { agents: number; size?: number }): void {
  const N = opts.size ?? 1024;
  const humans = Math.round(opts.agents * 0.6);
  const zombies = Math.round(opts.agents * 0.25);
  const animals = Math.max(0, opts.agents - humans - zombies);
  setCfg(ex, [...DEFAULT_CFG.slice(0, 12), humans, zombies, animals, ...DEFAULT_CFG.slice(15)]);
  setLootTable(ex);

  ex.beginImportWorld(N, seed >>> 0);
  const tiles = new Uint8Array(ex.memory.buffer, ex.getTileTypePtr(), N * N);
  tiles.fill(TILE_GRASS);
  for (let x = 0; x < N; x++) tiles[(N >> 1) * N + x] = TILE_ROAD;
  for (let y = 0; y < N; y++) tiles[y * N + (N >> 1)] = TILE_ROAD;
  ex.finishImportWorld(0);
}
