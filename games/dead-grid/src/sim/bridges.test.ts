import { describe, expect, it } from 'vitest';
import { DEFAULT_CFG, instantiate, loadGrassWindow, setCfg, setLootTable, TILE_GRASS } from './kernelTestUtil';

// Tile id 18 = TILE_BRIDGE in assembly/sim.ts (T.BRIDGE in src/world/tiles.ts).
const TILE_BRIDGE = 18;
const TILE_WATER = 0;
const N = 64;

describe('kernel: bridge tiles', () => {
  it('a bridge tile written into the window stays a bridge through simulation ticks', async () => {
    const ex = await instantiate();
    setCfg(ex, DEFAULT_CFG);
    setLootTable(ex);
    loadGrassWindow(ex, 7, { agents: 0, size: N });

    const tiles = new Uint8Array(ex.memory.buffer, ex.getTileTypePtr(), N * N);
    // A shallow (depth 0) river strip at x = 20..22 with a bridge across it on row 32.
    const depth = new Uint8Array(ex.memory.buffer, ex.getWaterDepthPtr(), N * N);
    for (let y = 0; y < N; y++) {
      for (let x = 20; x <= 22; x++) {
        tiles[y * N + x] = TILE_WATER;
        depth[y * N + x] = 0;
      }
    }
    for (let x = 20; x <= 22; x++) tiles[32 * N + x] = TILE_BRIDGE;

    ex.stepTicks(30);

    for (let x = 20; x <= 22; x++) expect(tiles[32 * N + x]).toBe(TILE_BRIDGE);
  });

  it('a lone bridge cell on dry ground survives simulation ticks', async () => {
    const ex = await instantiate();
    setCfg(ex, DEFAULT_CFG);
    setLootTable(ex);
    loadGrassWindow(ex, 9, { agents: 0, size: N });
    const tiles = new Uint8Array(ex.memory.buffer, ex.getTileTypePtr(), N * N);
    tiles[40 * N + 40] = TILE_BRIDGE;
    ex.stepTicks(10);
    expect(tiles[40 * N + 40]).toBe(TILE_BRIDGE);
  });
});
