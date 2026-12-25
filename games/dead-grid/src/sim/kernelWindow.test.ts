import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CFG,
  TILE_GRASS,
  instantiate,
  loadGrassWindow,
  setCfg,
  setLootTable,
} from './kernelTestUtil';
import type { Kernel } from './kernelTestUtil';

// Streaming ABI (part a) on the raw kernel: uids, RNG state, loot rect seeding, window shift.
interface WindowKernel extends Kernel {
  getAgUidPtr(): number;
  getUidCounter(): number;
  setUidCounter(v: number): void;
  getStagingPtr(): number;
  getStagingBytes(): number;
  getRngState(): number;
  setRngState(s: number): void;
  seedLootRect(x0: number, y0: number, w: number, h: number, salt: number): void;
  shiftWindow(dx: number, dy: number): number;
  getLootWaterPtr(): number;
  getLootGearPtr(): number;
}

const N = 2048;
const MAX_AGENTS = 262144;
const KIND_DEAD = 0;
const ST_HUMANS = 2;
const ST_ZOMBIES = 3;
const ST_ANIMALS = 4;
const SAMPLE_ROWS = Array.from({ length: 20 }, (_, i) => i * 51);

async function kernel(): Promise<WindowKernel> {
  return (await instantiate()) as unknown as WindowKernel;
}

function views(ex: WindowKernel) {
  const buf = ex.memory.buffer;
  return {
    kind: new Uint8Array(buf, ex.getAgKindPtr(), MAX_AGENTS),
    uid: new Uint32Array(buf, ex.getAgUidPtr(), MAX_AGENTS),
    x: new Float32Array(buf, ex.getAgXPtr(), MAX_AGENTS),
    y: new Float32Array(buf, ex.getAgYPtr(), MAX_AGENTS),
    tiles: new Uint8Array(buf, ex.getTileTypePtr(), N * N),
  };
}

interface Pos {
  x: number;
  y: number;
}

// uid -> position of every live agent.
function snapshotAgents(ex: WindowKernel): Map<number, Pos> {
  const v = views(ex);
  const out = new Map<number, Pos>();
  for (let i = 0; i < MAX_AGENTS; i++) {
    if (v.kind[i] === KIND_DEAD) continue;
    out.set(v.uid[i], { x: v.x[i], y: v.y[i] });
  }
  return out;
}

// True for cells of the incoming strip of a shift (sx, sy); single-axis shifts only.
function inIncoming(x: number, y: number, sx: number, sy: number): boolean {
  const colIn = sx > 0 ? x >= N - sx : sx < 0 ? x < -sx : false;
  const rowIn = sy > 0 ? y >= N - sy : sy < 0 ? y < -sy : false;
  return colIn || rowIn;
}

// Content moves by (-dx,-dy): new(x,y) = old(x+dx, y+dy); cells without a source are zero.
function expectedTileAfterShift(old: Uint8Array, x: number, y: number, dx: number, dy: number): number {
  const sx = x + dx;
  const sy = y + dy;
  if (sx < 0 || sx >= N || sy < 0 || sy >= N) return 0;
  return old[sy * N + sx];
}

function checkTileRows(actual: Uint8Array, expected: (x: number, y: number) => number): void {
  for (const y of SAMPLE_ROWS) {
    for (let x = 0; x < N; x++) {
      if (actual[y * N + x] !== expected(x, y)) {
        throw new Error(`tile mismatch at (${x}, ${y}): ${actual[y * N + x]} vs ${expected(x, y)}`);
      }
    }
  }
}

describe('kernel window: uids', () => {
  it('gives every live agent a unique non-zero uid below the counter, deterministically', async () => {
    const ex = await kernel();
    setCfg(ex, DEFAULT_CFG);
    ex.generateWorld(4242, 2048, 0);

    const v = views(ex);
    const live: number[] = [];
    let maxUid = 0;
    for (let i = 0; i < MAX_AGENTS; i++) {
      if (v.kind[i] === KIND_DEAD) continue;
      live.push(v.uid[i]);
      if (v.uid[i] > maxUid) maxUid = v.uid[i];
    }
    expect(live.length).toBeGreaterThan(0);
    expect(live.every((u) => u !== 0)).toBe(true);
    expect(new Set(live).size).toBe(live.length);
    expect(ex.getUidCounter()).toBeGreaterThan(maxUid);

    const first = new Uint32Array(v.uid).slice();
    ex.generateWorld(4242, 2048, 0);
    const second = new Uint32Array(views(ex).uid);
    expect(second.length).toBe(first.length);
    expect(second.every((u, i) => u === first[i])).toBe(true);
  });

  it('exposes the staging buffer at SCENT_SCRATCH with 1 MB size', async () => {
    const ex = await kernel();
    expect(ex.getStagingPtr()).toBe(0x1c10000);
    expect(ex.getStagingBytes()).toBe(1048576);
  });
});

describe('kernel window: rng and loot rect seeding', () => {
  it('round-trips the rng state and seeds loot deterministically per salt', async () => {
    const ex = await kernel();
    setCfg(ex, [...DEFAULT_CFG.slice(0, 12), 0, 0, 0, ...DEFAULT_CFG.slice(15)]);
    setLootTable(ex);
    loadGrassWindow(ex, 7, { agents: 200, size: N });

    ex.setRngState(123);
    expect(ex.getRngState()).toBe(123);

    const X0 = 100;
    const Y0 = 100;
    const W = 100;
    const H = 100;
    // Grass yields no loot; make the rect city tiles (TILE_CITY = 9) so seeding has something to draw.
    const tiles = new Uint8Array(ex.memory.buffer, ex.getTileTypePtr(), N * N);
    for (let y = Y0; y < Y0 + H; y++) tiles.fill(9, y * N + X0, y * N + X0 + W);
    const clearRect = () => {
      for (const ptr of [ex.getLootFoodPtr(), ex.getLootWaterPtr(), ex.getLootGearPtr()]) {
        const arr = new Uint8Array(ex.memory.buffer, ptr, N * N);
        for (let y = Y0; y < Y0 + H; y++) arr.fill(0, y * N + X0, y * N + X0 + W);
      }
    };
    const snapshot = () => {
      const out: number[] = [];
      for (const ptr of [ex.getLootFoodPtr(), ex.getLootWaterPtr(), ex.getLootGearPtr()]) {
        const arr = new Uint8Array(ex.memory.buffer, ptr, N * N);
        for (let y = Y0; y < Y0 + H; y++) for (let x = X0; x < X0 + W; x++) out.push(arr[y * N + x]);
      }
      return out;
    };

    clearRect();
    ex.setRngState(555);
    ex.seedLootRect(X0, Y0, W, H, 9);
    const a = snapshot();
    expect(ex.getRngState()).toBe(555);
    expect(a.some((v) => v !== 0)).toBe(true);

    clearRect();
    ex.seedLootRect(X0, Y0, W, H, 9);
    expect(snapshot()).toEqual(a);

    clearRect();
    ex.seedLootRect(X0, Y0, W, H, 10);
    expect(snapshot()).not.toEqual(a);
    expect(ex.getRngState()).toBe(555);
  });
});

describe('kernel window: shiftWindow', () => {
  it('rejects steps other than 0 or +-1024 without changing anything', async () => {
    const ex = await kernel();
    setCfg(ex, [...DEFAULT_CFG.slice(0, 12), 0, 0, 0, ...DEFAULT_CFG.slice(15)]);
    setLootTable(ex);
    loadGrassWindow(ex, 11, { agents: 100, size: N });
    const before = snapshotAgents(ex);
    expect(ex.shiftWindow(256, 0)).toBe(-1);
    expect(ex.shiftWindow(0, -100)).toBe(-1);
    expect(snapshotAgents(ex)).toEqual(before);
  });

  for (const [dx, dy] of [
    [1024, 0],
    [0, 1024],
  ] as const) {
    it(`moves survivors, tiles and back again for shift (${dx}, ${dy})`, async () => {
      const ex = await kernel();
      setCfg(ex, [...DEFAULT_CFG.slice(0, 12), 0, 0, 0, ...DEFAULT_CFG.slice(15)]);
      setLootTable(ex);
      loadGrassWindow(ex, 99, { agents: 300, size: N });

      const before = snapshotAgents(ex);
      const oldTiles = views(ex).tiles.slice();

      // Forward shift: survivors are the agents whose shifted position is still inside.
      const killed = ex.shiftWindow(dx, dy);
      const after = snapshotAgents(ex);
      const survivors = [...before].filter(
        ([, p]) => p.x - dx >= 0 && p.x - dx < N && p.y - dy >= 0 && p.y - dy < N,
      );
      expect(after.size).toBe(survivors.length);
      expect(killed).toBe(before.size - survivors.length);
      for (const [uid, p] of survivors) {
        expect(after.get(uid)).toEqual({ x: p.x - dx, y: p.y - dy });
      }

      const tilesNow = views(ex).tiles;
      checkTileRows(tilesNow, (x, y) => expectedTileAfterShift(oldTiles, x, y, dx, dy));
      for (const y of SAMPLE_ROWS) {
        for (let x = 0; x < N; x++) {
          if (inIncoming(x, y, dx, dy)) expect(tilesNow[y * N + x]).toBe(0);
        }
      }

      // Backward shift: nothing else falls off, survivors return to their original positions.
      const killedBack = ex.shiftWindow(-dx, -dy);
      expect(killedBack).toBe(0);
      const back = snapshotAgents(ex);
      expect(back.size).toBe(survivors.length);
      for (const [uid, p] of survivors) {
        expect(back.get(uid)).toEqual(p);
      }
      const tilesBack = views(ex).tiles;
      checkTileRows(tilesBack, (x, y) => {
        const inside = x - dx >= 0 && x - dx < N && y - dy >= 0 && y - dy < N;
        return inside ? oldTiles[y * N + x] : 0;
      });
    });
  }

  it('keeps ticking after four shifts with incoming strips refilled as grass', async () => {
    const ex = await kernel();
    setCfg(ex, [...DEFAULT_CFG.slice(0, 12), 0, 0, 0, ...DEFAULT_CFG.slice(15)]);
    setLootTable(ex);
    loadGrassWindow(ex, 2024, { agents: 400, size: N });

    const steps: [number, number][] = [
      [1024, 0],
      [0, 1024],
      [-1024, 0],
      [0, -1024],
    ];
    for (const [dx, dy] of steps) {
      ex.shiftWindow(dx, dy);
      const t = views(ex).tiles;
      for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
          if (inIncoming(x, y, dx, dy)) t[y * N + x] = TILE_GRASS;
        }
      }
    }

    ex.stepTicks(1500);

    const v = views(ex);
    for (let i = 0; i < MAX_AGENTS; i++) {
      if (v.kind[i] === KIND_DEAD) continue;
      expect(v.x[i]).toBeGreaterThanOrEqual(0);
      expect(v.x[i]).toBeLessThan(N);
      expect(v.y[i]).toBeGreaterThanOrEqual(0);
      expect(v.y[i]).toBeLessThan(N);
    }
    for (let i = 0; i < N * N; i++) {
      if (v.tiles[i] >= 18) throw new Error(`tile type out of range at ${i}: ${v.tiles[i]}`);
    }
    const stats = new Int32Array(ex.memory.buffer, ex.getStatsPtr(), 64);
    expect(stats[ST_HUMANS]).toBeGreaterThanOrEqual(0);
    expect(stats[ST_ZOMBIES]).toBeGreaterThanOrEqual(0);
    expect(stats[ST_ANIMALS]).toBeGreaterThanOrEqual(0);
  });
});
