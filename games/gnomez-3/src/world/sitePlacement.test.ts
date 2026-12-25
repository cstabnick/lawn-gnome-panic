import { describe, expect, it } from 'vitest';
import type { ShapePreset, SitePack } from '../game/types';
import { buildMacroWorld, placeSettlementNodes } from './macro';
import { makeRng, mixSeed } from './rng';
import { shapeInfo } from './shape';
import { placeSites, siteFootprint } from './sitePlacement';
import type { WorldSpec } from './types';

function pack(id: SitePack['id'], required: boolean, over: Partial<SitePack['rules']> = {}): SitePack {
  return {
    id, name: id, loreId: id, required,
    rules: { footprint: { w: 24, h: 16 }, maxSlope: 3, minSpawnDistTiles: 200, minSiteDistTiles: 600, road: 'street', ...over },
    fixedCore: [], variableParts: [], bonus: { kind: 'food', perDay: 1 }, warWeight: 0, hatlessPull: 0, rumours: [], script: id,
  };
}
const PACKS: SitePack[] = [pack('glasshouse', true), pack('shed', false, { footprint: { w: 12, h: 12 } }), pack('kiln', false, { footprint: { w: 16, h: 10 } })];
const PRESETS: ShapePreset[] = ['peninsula', 'fenced-basin', 'island', 'coast-and-fence'];
const spec = (seed: number, shape: ShapePreset = 'fenced-basin', regions = 4): WorldSpec =>
  ({ seed, regions, regionSize: 2048, metersPerTile: 2, waterStyle: 0, shape });
const run = (s: WorldSpec) => placeSites(s, PACKS, makeRng(mixSeed(s.seed, 0x51735)));

describe('placeSites', () => {
  it('is deterministic', () => {
    expect(run(spec(7))).toEqual(run(spec(7)));
  }, 120000);

  it('places inside the interior, apart, and respects scaled distances', () => {
    const s = spec(11);
    const { placed } = run(s);
    expect(placed.length).toBe(PACKS.length);
    const info = shapeInfo(s);
    const scale = Math.min(1, (s.regions * 2048) / 32768);
    const size = s.regions * 2048;
    const start = info ? info.start : { x: size / 2, y: size / 2 };
    const rects = placed.map((p) => siteFootprint(p, PACKS.find((k) => k.id === p.id)!));
    placed.forEach((p, i) => {
      const r = rects[i];
      const box = info ? info.interior : { x0: 0, y0: 0, x1: size - 1, y1: size - 1 };
      expect(r.x0).toBeGreaterThanOrEqual(box.x0);
      expect(r.y0).toBeGreaterThanOrEqual(box.y0);
      expect(r.x1).toBeLessThanOrEqual(box.x1);
      expect(r.y1).toBeLessThanOrEqual(box.y1);
      // Relaxed passes halve distances, so test against half.
      expect(Math.hypot(p.tileX - start.x, p.tileY - start.y)).toBeGreaterThanOrEqual(200 * scale * 0.5);
      for (let j = i + 1; j < placed.length; j++) {
        const o = rects[j];
        const apart = r.x1 < o.x0 || o.x1 < r.x0 || r.y1 < o.y0 || o.y1 < r.y0;
        expect(apart).toBe(true);
        expect(Math.hypot(p.tileX - placed[j].tileX, p.tileY - placed[j].tileY)).toBeGreaterThanOrEqual(600 * scale * 0.5);
      }
    });
  }, 120000);

  it('throws with the seed when a required pack cannot be placed', () => {
    const s = spec(42);
    const big = [pack('glasshouse', true, { footprint: { w: 99999, h: 99999 } })];
    expect(() => placeSites(s, big, makeRng(1))).toThrow(/seed 42/);
    const steep = [pack('glasshouse', true, { maxSlope: -1 })];
    expect(() => placeSites(s, steep, makeRng(1))).toThrow(/seed 42/);
  }, 120000);

  it('puts a non-required failure in failed', () => {
    const r = placeSites(spec(5), [pack('shed', false, { maxSlope: -1 })], makeRng(1));
    expect(r.failed).toEqual(['shed']);
    expect(r.placed).toEqual([]);
  }, 120000);

  it('settlement nodes keep clear of site footprints', () => {
    const s = spec(3);
    const { placed } = run(s);
    const avoid = placed.map((p) => {
      const f = siteFootprint(p, PACKS.find((k) => k.id === p.id)!);
      return { x0: f.x0 - 24, y0: f.y0 - 24, x1: f.x1 + 24, y1: f.y1 + 24 };
    });
    const nodes = placeSettlementNodes(s, makeRng(mixSeed(s.seed, 0xa11ce)), avoid);
    for (const n of nodes) {
      for (const a of avoid) {
        const nx = Math.max(a.x0, Math.min(n.x, a.x1));
        const ny = Math.max(a.y0, Math.min(n.y, a.y1));
        expect(Math.hypot(nx - n.x, ny - n.y)).toBeGreaterThan(n.radius);
      }
    }
    const info = shapeInfo(s);
    if (info) for (const n of nodes) {
      expect(n.x - n.radius).toBeGreaterThanOrEqual(info.interior.x0);
      expect(n.x + n.radius).toBeLessThanOrEqual(info.interior.x1);
    }
  }, 120000);

  it('a world without shape has no sites', () => {
    const w = buildMacroWorld({ seed: 9, regions: 4, regionSize: 2048, metersPerTile: 2, waterStyle: 0 });
    expect(w.sites).toEqual([]);
  }, 120000);

  it('fuzz: all inline packs place on every preset', () => {
    const N = Number((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.FUZZ_SEEDS ?? 50);
    for (let seed = 1; seed <= N; seed++) {
      for (const shape of PRESETS) {
        const r = run(spec(seed, shape));
        expect(r.failed).toEqual([]);
        expect(r.placed.length).toBe(PACKS.length);
      }
    }
  }, 600000);
});
