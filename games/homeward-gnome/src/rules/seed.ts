// Shared-world seeding: the pieces other carriers of the Long Post left, and the salvage lying about. Pure.
import type { ItemKind, LooseItem, Piece, Terrain, Vec3, WorldState } from '../types';
import shared from '../data/shared-seed.json';

interface SharedSeed { pieces: Piece[]; salvage: [number, number, ItemKind, number][] }
const SEED = shared as unknown as SharedSeed;
const SALVAGE_FLAG = 'salvageSeeded';

/** A copy of a seed point with its height taken from the terrain. */
function onGround(p: Vec3, t: Terrain): Vec3 { return [p[0], t.heightAt(p[0], p[2]), p[2]]; }

/** Adds the seed pieces not yet in the world (y from the terrain) and, once per world, the salvage. Returns pieces added. */
export function seedShared(world: WorldState, t: Terrain): number {
  const have = new Set(world.pieces.map((p) => p.id));
  let added = 0;
  for (const seed of SEED.pieces) {
    if (have.has(seed.id)) continue;
    const piece: Piece = { ...seed, by: { ...seed.by }, a: onGround(seed.a, t) };
    if (seed.b) piece.b = onGround(seed.b, t);
    world.pieces.push(piece);
    have.add(seed.id);
    added++;
  }
  if (!world.story[SALVAGE_FLAG]) {
    world.story[SALVAGE_FLAG] = 1;
    SEED.salvage.forEach(([x, z, kind, count], i) => {
      const loose: LooseItem = {
        id: `seed-salvage-${i + 1}`, stack: { kind, count, condition: 1, soak: 0 },
        pos: [x, t.heightAt(x, z), z], vel: [0, 0], lost: false,
      };
      world.loose.push(loose);
    });
  }
  return added;
}
