import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { GroundName, Piece, Sim, Terrain, WaterSample } from '../types';
import { GROUND } from '../types';
import { TERRAIN_PROPS, ROCK_SLIP_WET } from '../config';
import { newSim, newWorld } from './save';
import { surfaceAt } from './surface';

// R4 tests use the real surface rules; the wetness (R5) and deck (R12) functions are replaced by
// small stand-ins that follow their contracts, so this file does not depend on those stubs.
const hoisted = vi.hoisted(() => ({
  deck: null as null | ((x: number, z: number) => { y: number; piece: Piece } | null),
}));

vi.mock('./pieces', () => ({
  pieceDeckAt: (_pieces: Piece[], x: number, z: number) => (hoisted.deck ? hoisted.deck(x, z) : null),
  isBroken: (p: Piece) => p.wear <= 0,
}));

vi.mock('./wet', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./wet')>()),
  wetnessAt: (world: { wetness: number[] }, x: number, z: number) => {
    const i = Math.floor(z / 4) * 75 + Math.floor(x / 4);
    return world.wetness[i] ?? 0;
  },
}));

let ground: GroundName = 'grass';
let water: WaterSample = { depth: 0, surfaceY: 0, current: [0, 0] };

function terrain(): Terrain {
  return {
    bounds: { minX: -100, maxX: 200, minZ: -100, maxZ: 200 },
    heightAt: () => 3,
    normalAt: () => [0, 1, 0],
    slopeAt: () => [0, 0],
    slopeDeg: () => 0,
    groundAt: () => GROUND[ground],
    coverAt: () => 0,
    pitAt: () => false,
    waterAt: () => water,
    zoneAt: () => 'soaks',
  } as Terrain;
}

function sim(): Sim {
  const t = terrain();
  const s = newSim(newWorld(1), t, { id: 'me', name: 'me' });
  return s;
}

function plank(id: string, wear = 5): Piece {
  return {
    id, kind: 'plank', loc: 'soaks', a: [0, 0, 0], b: [1, 0, 0], rot: 0, wear, builtDay: 1,
    by: { id: 'me', name: 'me' }, origin: 'mine', tips: 0,
  };
}

beforeEach(() => {
  ground = 'grass';
  water = { depth: 0, surfaceY: 0, current: [0, 0] };
  hoisted.deck = null;
});

describe('surfaceAt', () => {
  it('dry soil is soil', () => {
    ground = 'soil';
    const s = surfaceAt(terrain(), sim(), 10, 10);
    expect(s.type).toBe(GROUND.soil);
    expect(s.height).toBe(3);
    expect(s.depth).toBe(0);
  });

  it('wet soil (wetness 0.5 in its cell) is mud', () => {
    ground = 'soil';
    const sm = sim();
    sm.world.wetness[Math.floor(10 / 4) * 75 + Math.floor(10 / 4)] = 0.5;
    const s = surfaceAt(terrain(), sm, 10, 10);
    expect(s.type).toBe(GROUND.mud);
    expect(s.wetness).toBe(0.5);
    expect(s.speed).toBe(TERRAIN_PROPS.mud.speed);
  });

  it('wet rock gets the slick slip value', () => {
    ground = 'rock';
    const sm = sim();
    sm.world.wetness[Math.floor(10 / 4) * 75 + Math.floor(10 / 4)] = 0.5;
    const s = surfaceAt(terrain(), sm, 10, 10);
    expect(s.type).toBe(GROUND.rock);
    expect(s.slip).toBe(ROCK_SLIP_WET);
  });

  it('depth 0.1 / 0.25 / 0.4 gives shallow / wade / deep', () => {
    water = { depth: 0.1, surfaceY: 3.1, current: [0.2, 0] };
    expect(surfaceAt(terrain(), sim(), 0, 0).type).toBe(GROUND.shallow);
    water = { depth: 0.25, surfaceY: 3.25, current: [0.2, 0] };
    const wade = surfaceAt(terrain(), sim(), 0, 0);
    expect(wade.type).toBe(GROUND.wade);
    expect(wade.depth).toBe(0.25);
    expect(wade.current).toEqual([0.2, 0]);
    water = { depth: 0.4, surfaceY: 3.4, current: [0, 0] };
    expect(surfaceAt(terrain(), sim(), 0, 0).type).toBe(GROUND.deep);
  });

  it('a deck beats the ground', () => {
    ground = 'soil';
    hoisted.deck = () => ({ y: 5.5, piece: plank('p1') });
    const s = surfaceAt(terrain(), sim(), 0, 0);
    expect(s.type).toBe(GROUND.built);
    expect(s.height).toBe(5.5);
    expect(s.depth).toBe(0);
    expect(s.pieceId).toBe('p1');
  });

  it('a broken deck is ignored', () => {
    hoisted.deck = () => ({ y: 5.5, piece: plank('p2', 0) });
    const s = surfaceAt(terrain(), sim(), 0, 0);
    expect(s.type).toBe(GROUND.grass);
    expect(s.pieceId).toBeNull();
  });

  it('submerged stepping stones read moss, keeping the piece id', () => {
    water = { depth: 0.3, surfaceY: 4.0, current: [0.1, 0.1] };
    hoisted.deck = () => ({ y: 3.9, piece: { ...plank('s1'), kind: 'stones' } });
    const s = surfaceAt(terrain(), sim(), 0, 0);
    expect(s.type).toBe(GROUND.moss);
    expect(s.depth).toBeCloseTo(0.1);
    expect(s.height).toBe(3.9);
    expect(s.pieceId).toBe('s1');
  });

  it('bump doubles at night', () => {
    const day = surfaceAt(terrain(), sim(), 0, 0);
    const sn = sim();
    sn.env.phase = 'night';
    const night = surfaceAt(terrain(), sn, 0, 0);
    expect(night.bump).toBeCloseTo(day.bump * 2);
  });
});
