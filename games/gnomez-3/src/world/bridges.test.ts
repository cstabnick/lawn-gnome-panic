import { describe, expect, it } from 'vitest';
import { traceRoad } from './roads';
import { BRIDGE_TILE, ROAD_WIDTH, T, TILE_COUNT, forEachRoadTile, stampRoadTile } from './tiles';
import type { RoadEdge, RoadClass } from './types';

const N = 64;

/** Paints one road edge into a flat N x N tile grid the same way materialize.ts paintEdge does. */
function paint(tiles: Uint8Array, edge: RoadEdge, road: number): void {
  const width = ROAD_WIDTH[edge.cls];
  traceRoad(edge, (x, y) => {
    forEachRoadTile(x, y, width, (px, py) => {
      if (px < 0 || py < 0 || px >= N || py >= N) return;
      const i = py * N + px;
      tiles[i] = stampRoadTile(tiles[i], edge.cls, road);
    });
  });
}

/** A grass field with a 3-tile-wide north-south river at x = 30..32. */
function riverGrid(): Uint8Array {
  const tiles = new Uint8Array(N * N).fill(T.GRASS);
  for (let y = 0; y < N; y++) for (let x = 30; x <= 32; x++) tiles[y * N + x] = T.WATER;
  return tiles;
}

function edge(cls: RoadClass): RoadEdge {
  // Straight east-west road across the river, at y = 20.
  return { a: 0, b: 1, cls, pts: new Int32Array([5, 20, 55, 20]) };
}

describe('bridge tiles', () => {
  it('keeps the BRIDGE id in step with the tile count', () => {
    expect(BRIDGE_TILE).toBe(18);
    expect(T.BRIDGE).toBe(18);
    expect(T.FENCE).toBe(19);
    expect(TILE_COUNT).toBe(20);
  });

  it('an arterial road across a 3-tile river stamps BRIDGE on the water tiles only', () => {
    const tiles = riverGrid();
    paint(tiles, edge('arterial'), T.ROAD);
    const row = 20 * N;
    for (let x = 30; x <= 32; x++) expect(tiles[row + x]).toBe(T.BRIDGE);
    // Road tiles on dry land beside the river stay ROAD.
    expect(tiles[row + 10]).toBe(T.ROAD);
    expect(tiles[row + 40]).toBe(T.ROAD);
    // The arterial is 4 wide, so the crossing covers 4 rows x 3 river columns of bridge, and the rest of the river stays water.
    expect(Array.from(tiles).filter((t) => t === T.BRIDGE).length).toBe(4 * 3);
    expect(Array.from(tiles).filter((t) => t === T.WATER).length).toBe(3 * N - 4 * 3);
  });

  it('highway and street classes bridge too', () => {
    for (const cls of ['highway', 'street'] as RoadClass[]) {
      const tiles = riverGrid();
      paint(tiles, edge(cls), T.ROAD);
      expect(tiles[20 * N + 31]).toBe(T.BRIDGE);
    }
  });

  it('a lane does not bridge: the river tile is paved over as road, as before', () => {
    const tiles = riverGrid();
    paint(tiles, edge('lane'), T.ROAD);
    expect(tiles[20 * N + 31]).toBe(T.ROAD);
    expect(tiles.some((t) => t === T.BRIDGE)).toBe(false);
  });

  it('stampRoadTile only changes water, and only for the bridged classes', () => {
    expect(stampRoadTile(T.WATER, 'highway', T.ROAD)).toBe(T.BRIDGE);
    expect(stampRoadTile(T.WATER, 'lane', T.ROAD)).toBe(T.ROAD);
    expect(stampRoadTile(T.GRASS, 'highway', T.ROAD)).toBe(T.ROAD);
    expect(stampRoadTile(T.MOUNTAIN, 'arterial', T.ROAD)).toBe(T.ROAD);
    // A bridge stays a bridge when a later, overlapping stamp of any class lands on it.
    expect(stampRoadTile(T.BRIDGE, 'lane', T.ROAD)).toBe(T.BRIDGE);
  });
});
