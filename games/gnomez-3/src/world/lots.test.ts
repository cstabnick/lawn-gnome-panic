import { describe, expect, it } from 'vitest';
import { buildMacroWorld } from './macro';
import { layoutCity } from './city';
import { materializeChunk } from './materialize';
import type { ShapePreset } from '../game/types';
import type { WorldSpec } from './types';

const CHUNK = 1024;

// Regression: 70 of 128 hamlets (and some small towns) had no lot at all, so a fresh spawn at the nearest
// settlement showed only forest. Every settlement must produce lots, and they must show up in the chunk that holds them.
describe('settlement lots', () => {
  const cases: Array<[number, ShapePreset | undefined]> = [[1337, 'fenced-basin'], [7, 'island'], [42, undefined]];
  for (const [seed, shape] of cases) {
    it(`seed ${seed} ${shape ?? 'plain'}: every node has lots, materialized in its chunk`, () => {
      const spec = { seed, regions: 16, regionSize: 2048, metersPerTile: 2, waterStyle: 0, ...(shape ? { shape } : {}) } as WorldSpec;
      const w = buildMacroWorld(spec);
      const empty = w.nodes.filter((n) => layoutCity(w, n.id).lots.length === 0).map((n) => `${n.kind}#${n.id} r${n.radius}`);
      expect(empty).toEqual([]);
      // Materialize the chunk of a few nodes of each kind (chunks are costly) and check the lots appear within the node's radius.
      const seen = new Set<string>();
      for (const n of w.nodes) {
        if (seen.has(n.kind)) continue;
        seen.add(n.kind);
        const cx = Math.floor(n.x / CHUNK), cy = Math.floor(n.y / CHUNK);
        const lots = [];
        for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (cx + dx < 0 || cy + dy < 0) continue;
          const t = materializeChunk(w, cx + dx, cy + dy);
          for (const l of t.lots) lots.push({ x: l.x + (cx + dx) * CHUNK, y: l.y + (cy + dy) * CHUNK });
        }
        const near = lots.filter((l) => Math.hypot(l.x - n.x, l.y - n.y) <= n.radius * 1.5 + 16);
        expect(near.length, `${n.kind}#${n.id}`).toBeGreaterThan(0);
      }
    }, 400000);
  }
});
