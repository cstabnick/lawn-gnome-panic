// What the carrier stands on: ground, water, wetness and piece decks (docs/roadmaps/homeward-gnome/E1-areas.md R4).
import type { GroundName, Sim, Surface, Terrain } from '../types';
import { GROUND, GROUND_NAMES } from '../types';
import { TERRAIN_PROPS, MUD_WET, ROCK_SLIP_WET, SHALLOW_MAX, WADE_MAX } from '../config';
import { pieceDeckAt, isBroken } from './pieces';
import { wetnessAt } from './wet';

interface Parts {
  height: number; depth: number; current: [number, number]; wetness: number; pieceId: string | null; slip?: number;
}

function make(name: GroundName, p: Parts, night: boolean): Surface {
  const props = TERRAIN_PROPS[name];
  return {
    type: GROUND[name], height: p.height, depth: p.depth, current: p.current, wetness: p.wetness,
    speed: props.speed, drain: props.drain, bump: props.bump * (night ? 2 : 1), slip: p.slip ?? props.slip,
    pieceId: p.pieceId,
  };
}

export function surfaceAt(t: Terrain, sim: Sim, x: number, z: number): Surface {
  const env = sim.env;
  const night = env.phase === 'night';
  const wet = wetnessAt(sim.world, x, z);

  // 1. a walkable piece deck beats the ground
  const deck = pieceDeckAt(sim.world.pieces, x, z, env.creekLevel);
  if (deck && !isBroken(deck.piece)) {
    const id = deck.piece.id;
    if (deck.piece.kind === 'stones') {
      const w = t.waterAt(x, z, env.creekLevel);
      if (w.surfaceY > deck.y + 0.02) {
        return make('moss', { height: deck.y, depth: w.surfaceY - deck.y, current: w.current, wetness: wet, pieceId: id }, night);
      }
    }
    return make('built', { height: deck.y, depth: 0, current: [0, 0], wetness: wet, pieceId: id }, night);
  }

  // 2. water: depth picks shallow, wade or deep
  const w = t.waterAt(x, z, env.creekLevel);
  const h = t.heightAt(x, z);
  if (w.depth > WADE_MAX) return make('deep', { height: h, depth: w.depth, current: w.current, wetness: wet, pieceId: null }, night);
  if (w.depth > SHALLOW_MAX) return make('wade', { height: h, depth: w.depth, current: w.current, wetness: wet, pieceId: null }, night);
  if (w.depth > 0.02) return make('shallow', { height: h, depth: w.depth, current: w.current, wetness: wet, pieceId: null }, night);

  // 3. dry ground: wet soil turns to mud, wet rock gets slick
  const base = GROUND_NAMES[t.groundAt(x, z)];
  const parts: Parts = { height: h, depth: 0, current: [0, 0], wetness: wet, pieceId: null };
  if (wet > MUD_WET && base === 'soil') return make('mud', parts, night);
  if (wet > MUD_WET && base === 'rock') return make('rock', { ...parts, slip: ROCK_SLIP_WET }, night);
  return make(base, parts, night);
}
