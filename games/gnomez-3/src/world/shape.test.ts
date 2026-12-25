import { describe, expect, it } from 'vitest';
import type { ShapePreset } from '../game/types';
import { fenceRectsInRect, insideFence, isFenceTile, isGateTile, shapedField, shapeInfo } from './shape';
import type { TileRect } from './shape';
import { terrainField } from './noise';
import { sampleTerrain } from './terrain';
import { T } from './tiles';
import type { MacroWorld, RegionTiles, WorldSpec } from './types';

const PRESETS: ShapePreset[] = ['peninsula', 'fenced-basin', 'island', 'coast-and-fence'];
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const N = Number(env.FUZZ_SEEDS ?? 50);

function mk(seed: number, regions: number, shape: ShapePreset | undefined, waterStyle: 0 | 1 | 2 | 3 = 0): WorldSpec {
  return { seed, regions, regionSize: 2048, metersPerTile: 2, waterStyle, shape };
}

const hits = (r: TileRect, a: TileRect): boolean => !(r.x1 < a.x0 || r.x0 > a.x1 || r.y1 < a.y0 || r.y0 > a.y1);
const inside = (r: TileRect, x: number, y: number): boolean => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1;

describe('shape: no preset', () => {
  it('shapedField equals terrainField and shapeInfo is null', () => {
    const spec = mk(7, 2, undefined);
    expect(shapeInfo(spec)).toBeNull();
    for (let i = 0; i < 200; i++) {
      const x = (i * 97) % 4096;
      const y = (i * 211) % 4096;
      expect(shapedField(spec, x, y)).toEqual(terrainField(spec, x, y));
    }
    expect(isFenceTile(spec, 10, 10)).toBe(false);
    expect(insideFence(spec, 10, 10)).toBe(true);
    expect(fenceRectsInRect(spec, 0, 0, 100, 100)).toEqual([]);
  });
});

describe.each(PRESETS)('shape: %s', (preset) => {
  it('the interior is sealed by the Fence and the sea (flood fill)', () => {
    const C = 16;
    for (let seed = 1; seed <= N; seed++) {
      const spec = mk(seed, 2, preset, 0);
      const info = shapeInfo(spec)!;
      const n = info.size / C;
      const blocked = new Uint8Array(n * n);
      for (const r of [...info.fence, info.gate.rect]) {
        for (let cy = Math.floor(r.y0 / C); cy <= Math.floor(r.y1 / C); cy++) {
          for (let cx = Math.floor(r.x0 / C); cx <= Math.floor(r.x1 / C); cx++) blocked[cy * n + cx] = 1;
        }
      }
      const seen = new Uint8Array(n * n);
      const stack = [Math.floor(info.start.y / C) * n + Math.floor(info.start.x / C)];
      seen[stack[0]] = 1;
      let leaks = 0;
      while (stack.length) {
        const c = stack.pop()!;
        const cx = c % n;
        const cy = (c - cx) / n;
        const mx = cx * C + C / 2;
        const my = cy * C + C / 2;
        if (cx === 0 || cy === 0 || cx === n - 1 || cy === n - 1 || !inside(info.interior, mx, my)) { leaks++; continue; }
        const nb = [cx > 0 ? c - 1 : -1, cx < n - 1 ? c + 1 : -1, cy > 0 ? c - n : -1, cy < n - 1 ? c + n : -1];
        for (const m of nb) {
          if (m < 0 || seen[m] || blocked[m]) continue;
          const mcx = m % n;
          const mcy = (m - mcx) / n;
          const f = shapedField(spec, mcx * C + C / 2, mcy * C + C / 2);
          if (f.elev < f.waterLevel) continue;
          seen[m] = 1;
          stack.push(m);
        }
      }
      expect(leaks, `seed ${seed}`).toBe(0);
    }
  }, 120000);

  it('has a gate gap with land on the interior side', () => {
    for (let seed = 1; seed <= N; seed++) {
      const spec = mk(seed, 2, preset, 0);
      const { gate, fence } = shapeInfo(spec)!;
      const w = gate.rect.x1 - gate.rect.x0 + 1;
      const h = gate.rect.y1 - gate.rect.y0 + 1;
      expect([w * h, Math.min(w, h), Math.max(w, h)]).toEqual([16, 2, 8]);
      for (const r of fence) expect(hits(r, gate.rect)).toBe(false);
      const px = gate.x;
      const py = gate.side === 'n' ? gate.rect.y1 + 4 : gate.side === 's' ? gate.rect.y0 - 4 : gate.y;
      const f = shapedField(spec, px, py);
      expect(f.elev, `seed ${seed}`).toBeGreaterThanOrEqual(f.waterLevel);
      expect(isGateTile(spec, gate.x, gate.y)).toBe(true);
      expect(isFenceTile(spec, gate.x, gate.y)).toBe(false);
    }
  }, 120000);

  it('fence rects are even-aligned, 2 thick, and isFenceTile agrees', () => {
    for (const regions of [2, 4]) {
      const spec = mk(3, regions, preset, 0);
      const info = shapeInfo(spec)!;
      for (const r of info.fence) {
        const w = r.x1 - r.x0 + 1;
        const h = r.y1 - r.y0 + 1;
        expect(r.x0 % 2).toBe(0);
        expect(r.y0 % 2).toBe(0);
        expect(w % 2).toBe(0);
        expect(h % 2).toBe(0);
        expect(Math.min(w, h)).toBe(2);
      }
      for (let i = 0; i < 2000; i++) {
        const x = Math.floor(((i * 7919) % 1000003) / 1000003 * info.size);
        const y = Math.floor(((i * 104729) % 1000033) / 1000033 * info.size);
        expect(isFenceTile(spec, x, y)).toBe(info.fence.some((r) => inside(r, x, y)));
      }
      // Points on the Fence itself, so the sample is not all misses.
      for (const r of info.fence) {
        expect(isFenceTile(spec, r.x0, r.y0)).toBe(true);
        expect(isFenceTile(spec, r.x1, r.y1)).toBe(true);
      }
      const clipped = fenceRectsInRect(spec, 0, 0, info.size - 1, info.size - 1);
      expect(clipped.length).toBe(info.fence.length);
    }
  });

  it.each([0, 1] as const)('keeps at least 30%% of the interior as land at regions 4 (waterStyle %i)', (ws) => {
    for (let seed = 1; seed <= 5; seed++) {
      const spec = mk(seed, 4, preset, ws);
      const { interior } = shapeInfo(spec)!;
      let land = 0;
      let total = 0;
      for (let y = interior.y0; y <= interior.y1; y += 64) {
        for (let x = interior.x0; x <= interior.x1; x += 64) {
          const f = shapedField(spec, x, y);
          total++;
          if (f.elev >= f.waterLevel) land++;
        }
      }
      expect(land / total, `seed ${seed}`).toBeGreaterThanOrEqual(0.3);
    }
  }, 120000);

  it('sampleTerrain stamps T.FENCE exactly on fence tiles', () => {
    const spec = mk(5, 2, preset, 0);
    const info = shapeInfo(spec)!;
    const size = 512;
    const originX = Math.max(0, Math.min(info.size - size, info.gate.x - 256));
    const originY = Math.max(0, Math.min(info.size - size, info.gate.y - 256));
    const w: MacroWorld = { spec, nodes: [], roads: [], regionBiome: new Uint8Array(16) };
    const n = size * size;
    const out: RegionTiles = {
      size, originX, originY,
      tile: new Uint8Array(n), elevation: new Uint8Array(n), water: new Uint8Array(n), roadCond: new Uint8Array(n),
      lots: [], trees: [], herds: [],
    };
    sampleTerrain(w, out);
    let fenceTiles = 0;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const isF = isFenceTile(spec, originX + x, originY + y);
        if (isF) fenceTiles++;
        expect(out.tile[y * size + x] === T.FENCE).toBe(isF);
        if (isF) expect(out.water[y * size + x]).toBe(0);
      }
    }
    expect(fenceTiles).toBeGreaterThan(0);
  }, 120000);
});
