// What the carrier stands on: ground, water, wetness and piece decks. Stub until R4 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { Sim, Surface, Terrain } from '../types';
import { GROUND } from '../types';
import { TERRAIN_PROPS } from '../config';

export function surfaceAt(t: Terrain, _sim: Sim, x: number, z: number): Surface {
  const p = TERRAIN_PROPS.grass;
  return {
    type: GROUND.grass, height: t.heightAt(x, z), depth: 0, current: [0, 0], wetness: 0,
    speed: p.speed, drain: p.drain, bump: p.bump, slip: p.slip, pieceId: null,
  };
}
