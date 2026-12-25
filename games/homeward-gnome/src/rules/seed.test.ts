import { describe, expect, it } from 'vitest';
import level from '../data/far-beds-1.level.json';
import paint from '../data/far-beds-1.paint.json';
import shared from '../data/shared-seed.json';
import { createTerrain } from '../world';
import type { FarBedsLevel, PaintDoc } from '../world';
import { newWorld } from './save';
import { placeQuery, validatePlacement } from './place';
import { validateLine } from './placeLines';
import { seedShared } from './seed';

const t = createTerrain(level as unknown as FarBedsLevel, paint as unknown as PaintDoc);
const q = placeQuery(t, 0);

describe('seedShared', () => {
  it('adds the six seeded pieces, each valid on the real terrain at creek level 0', () => {
    const world = newWorld(1);
    expect(seedShared(world, t)).toBe(6);
    expect(world.pieces.map((p) => p.id)).toEqual(['seed-1', 'seed-2', 'seed-3', 'seed-4', 'seed-5', 'seed-6']);
    for (const p of world.pieces) {
      expect(p.origin).toBe('shared');
      const r = p.kind === 'rope' || p.kind === 'ladder'
        ? validateLine(p.kind, p.a, p.b!, q)
        : validatePlacement(p.kind, p.a, p.b, p.rot, q);
      expect(r.ok, `${p.id} ${p.kind}: ${r.reason}`).toBe(true);
      expect(p.loc).toBe(t.zoneAt(p.a[0], p.a[2]));
    }
  });

  it('seeding twice adds nothing the second time and drops the salvage once', () => {
    const world = newWorld(1);
    seedShared(world, t);
    const loose = world.loose.length;
    expect(seedShared(world, t)).toBe(0);
    expect(world.pieces).toHaveLength(6);
    expect(world.loose).toHaveLength(loose);
  });

  it('drops the salvage as condition-1, soak-0 loose items', () => {
    const world = newWorld(1);
    seedShared(world, t);
    expect(world.loose).toHaveLength(shared.salvage.length);
    for (const item of world.loose) {
      expect(item.stack.condition).toBe(1);
      expect(item.stack.soak).toBe(0);
      expect(item.lost).toBe(false);
    }
  });
});
