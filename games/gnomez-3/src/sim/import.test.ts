import { describe, expect, it } from 'vitest';
import { SIM_WASM_BASE64 } from '../wasm/simBytes';

// Raw WASM kernel access (same instantiation as createSim in bridge.ts).
interface Kernel {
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

// Captured on the kernel before the open-world refactor (FNV-1a 32-bit); agX re-captured in E12 after the balance retune (strike chance, war rules), and again for body parts (wounded agents move slower).
const GOLDEN_CLASSIC = { tileHash: 96162963, lootHash: 3157427360, agX: 663393859 };

const TILE_WATER = 0;
const TILE_GRASS = 3;
const TILE_TREE = 14;
const TILE_BUILDING = 15;
const TILE_STREET = 16;
const TILE_PARK = 17;
const ST_TICK = 0;
const ST_GRID_W = 23;
const KIND_ANIMAL = 3;
const SUB_DEER = 0;
const SUB_WOLF = 1;
const SUB_BOAR = 2;

// Order matches DEFAULT_PARAMS in bridge.ts (applyParams cfg indices 0..25).
const DEFAULT_CFG = [
  0.42, 0.56, 0.52, 0.35, 1, 1, 1, 1, 1, 0.22, 0.65, 0.05, 300, 500, 200, 1,
  0.35, 1, 0.65, 0.25, 0.45, 0.15, 0.3, 1, 1, 1,
];

async function instantiate(): Promise<Kernel> {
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

function setCfg(ex: Kernel, values: number[]): void {
  const f = new Float32Array(ex.memory.buffer, ex.getCfgPtr(), 64);
  f.fill(0);
  values.forEach((v, i) => {
    f[i] = v;
  });
}

function setLootTable(ex: Kernel): void {
  // 18 rows x 4 f32; rows 14..17 are used by the imported-world tile types.
  new Float32Array(ex.memory.buffer, ex.getLootTablePtr(), 18 * 4).fill(1);
}

function fnv1a(bytes: Uint8Array): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i];
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function tileView(ex: Kernel, n: number): Uint8Array {
  return new Uint8Array(ex.memory.buffer, ex.getTileTypePtr(), n);
}

/** Synthetic 1024x1024 region covering every new tile type. */
function buildRegion(): Uint8Array {
  const N = 1024;
  const tiles = new Uint8Array(N * N).fill(TILE_GRASS);
  for (let y = 300; y < 340; y++) for (let x = 0; x < N; x++) tiles[y * N + x] = TILE_WATER;
  for (let y = 500; y < 540; y++) for (let x = 500; x < 540; x++) tiles[y * N + x] = TILE_BUILDING;
  for (let x = 0; x < N; x++) tiles[200 * N + x] = TILE_STREET;
  for (let y = 0; y < N; y++) tiles[y * N + 200] = TILE_STREET;
  for (let y = 700; y < 720; y++) for (let x = 700; x < 720; x++) tiles[y * N + x] = TILE_PARK;
  for (let i = 0; i < N * N; i++) if (tiles[i] === TILE_GRASS && i % 7 === 0) tiles[i] = TILE_TREE;
  return tiles;
}

const HERDS = [
  { x: 100, y: 100, species: SUB_DEER, count: 4 },
  { x: 520, y: 520, species: SUB_WOLF, count: 3 },
  { x: 850, y: 250, species: SUB_BOAR, count: 2 },
  { x: 150, y: 850, species: SUB_DEER, count: 5 },
  { x: 900, y: 900, species: SUB_WOLF, count: 2 },
];

function importRegion(ex: Kernel, tiles: Uint8Array): void {
  const N = 1024;
  const mem = ex.memory.buffer;
  ex.beginImportWorld(N, 77);
  new Uint8Array(mem, ex.getTileTypePtr(), N * N).set(tiles);
  new Uint8Array(mem, ex.getElevationPtr(), N * N).fill(128);
  const depth = new Uint8Array(mem, ex.getWaterDepthPtr(), N * N);
  const cond = new Uint8Array(mem, ex.getRoadCondPtr(), N * N);
  for (let i = 0; i < N * N; i++) {
    depth[i] = tiles[i] === TILE_WATER ? 85 : 0;
    cond[i] = tiles[i] === TILE_STREET ? 200 : 0;
  }
  const hints = new DataView(mem, ex.getHerdHintPtr(), 64 * 6);
  HERDS.forEach((h, i) => {
    hints.setUint16(i * 6 + 0, h.x, true);
    hints.setUint16(i * 6 + 2, h.y, true);
    hints.setUint8(i * 6 + 4, h.species);
    hints.setUint8(i * 6 + 5, h.count);
  });
  ex.finishImportWorld(HERDS.length);
}

describe('classic mode is unchanged by the open-world refactor', () => {
  it('golden hashes for generateWorld(4242, 512, 0) plus 200 ticks', async () => {
    const ex = await instantiate();
    setCfg(ex, DEFAULT_CFG);
    setLootTable(ex);
    ex.generateWorld(4242, 512, 0);

    const tileHash = fnv1a(tileView(ex, 512 * 512));
    const lootHash = fnv1a(new Uint8Array(ex.memory.buffer, ex.getLootFoodPtr(), 512 * 512));

    ex.stepTicks(200);
    const agX = fnv1a(new Uint8Array(ex.memory.buffer, ex.getAgXPtr(), 600 * 4));

    expect({ tileHash, lootHash, agX }).toEqual(GOLDEN_CLASSIC);
  });

  it('two classic generations with the same seed give equal tiles', async () => {
    const a = await instantiate();
    const b = await instantiate();
    for (const ex of [a, b]) {
      setCfg(ex, DEFAULT_CFG);
      setLootTable(ex);
      ex.generateWorld(4242, 512, 0);
    }
    expect(fnv1a(tileView(a, 512 * 512))).toBe(fnv1a(tileView(b, 512 * 512)));
  });
});

describe('open-world import', () => {
  it('round-trips a 1024 region and spawns animals at herd hints', async () => {
    const ex = await instantiate();
    setCfg(ex, [...DEFAULT_CFG.slice(0, 12), 0, 0, 0, ...DEFAULT_CFG.slice(15)]);
    setLootTable(ex);
    const region = buildRegion();
    importRegion(ex, region);

    const stats = new Int32Array(ex.memory.buffer, ex.getStatsPtr(), 64);
    expect(stats[ST_GRID_W]).toBe(1024);

    const tiles = tileView(ex, 1024 * 1024);
    expect(tiles.length).toBe(region.length);
    let mismatches = 0;
    for (let i = 0; i < region.length; i++) if (tiles[i] !== region[i]) mismatches++;
    expect(mismatches).toBe(0);

    const kind = new Uint8Array(ex.memory.buffer, ex.getAgKindPtr(), 262144);
    const sub = new Uint8Array(ex.memory.buffer, ex.getAgSubkindPtr(), 262144);
    const xs = new Float32Array(ex.memory.buffer, ex.getAgXPtr(), 262144);
    const ys = new Float32Array(ex.memory.buffer, ex.getAgYPtr(), 262144);
    for (const h of HERDS) {
      let near = 0;
      for (let i = 0; i < 262144; i++) {
        if (kind[i] !== KIND_ANIMAL || sub[i] !== h.species) continue;
        if (Math.abs(xs[i] - h.x) <= 4 && Math.abs(ys[i] - h.y) <= 4) near++;
      }
      expect(near).toBeGreaterThan(0);
    }
  });

  it('1,500 ticks on the imported world keep tiles valid and agents inside the grid', async () => {
    const ex = await instantiate();
    setCfg(ex, [
      ...DEFAULT_CFG.slice(0, 12),
      600, 1500, 300, ...DEFAULT_CFG.slice(15, 18), 0, 0, ...DEFAULT_CFG.slice(20),
    ]);
    setLootTable(ex);
    const region = buildRegion();
    importRegion(ex, region);

    const count = (tiles: Uint8Array, id: number) => {
      let n = 0;
      for (let i = 0; i < tiles.length; i++) if (tiles[i] === id) n++;
      return n;
    };
    const water0 = count(region, TILE_WATER);
    const building0 = count(region, TILE_BUILDING);
    const street0 = count(region, TILE_STREET);

    for (let i = 0; i < 375; i++) ex.stepTicks(4);

    const tiles = tileView(ex, 1024 * 1024);
    let maxId = 0;
    for (let i = 0; i < tiles.length; i++) if (tiles[i] > maxId) maxId = tiles[i];
    expect(maxId).toBeLessThanOrEqual(18); // 18 = BRIDGE (open world)
    expect(count(tiles, TILE_WATER)).toBe(water0);
    expect(count(tiles, TILE_BUILDING)).toBe(building0);
    expect(count(tiles, TILE_STREET)).toBe(street0);

    const kind = new Uint8Array(ex.memory.buffer, ex.getAgKindPtr(), 262144);
    const xs = new Float32Array(ex.memory.buffer, ex.getAgXPtr(), 262144);
    const ys = new Float32Array(ex.memory.buffer, ex.getAgYPtr(), 262144);
    let live = 0;
    for (let i = 0; i < 262144; i++) {
      if (kind[i] === 0) continue;
      live++;
      expect(Number.isFinite(xs[i])).toBe(true);
      expect(Number.isFinite(ys[i])).toBe(true);
      expect(xs[i] >= 0 && xs[i] < 1024).toBe(true);
      expect(ys[i] >= 0 && ys[i] < 1024).toBe(true);
    }
    expect(live).toBeGreaterThan(0);

    const stats = new Int32Array(ex.memory.buffer, ex.getStatsPtr(), 64);
    expect(stats[ST_TICK]).toBe(1500);
  });
});
