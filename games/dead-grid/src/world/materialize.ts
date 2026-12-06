// Materialises one 1024x1024 region of the open world into kernel-ready tile buffers.
// Pure and deterministic: a function of (world, rx, ry) only. Order of painting:
// terrain, settlement ground, macro roads, city streets, lots, trees, herds.
import { placeHerds } from './fauna';
import { placeTrees } from './flora';
import { layoutCity } from './city';
import { roadsInRect, traceRoad } from './roads';
import { sampleTerrain } from './terrain';
import { ROAD_WIDTH, T, forEachRoadTile } from './tiles';
import type { CityLayout, Lot, MacroWorld, RegionTiles, RoadEdge, SettlementKind, SettlementNode } from './types';

const SIZE = 1024;

/** Per-world cache: layoutCity runs once per settlement node. */
const layoutCache = new WeakMap<MacroWorld, Map<number, CityLayout>>();

function cityLayoutCached(w: MacroWorld, nodeId: number): CityLayout {
  let m = layoutCache.get(w);
  if (!m) {
    m = new Map();
    layoutCache.set(w, m);
  }
  let layout = m.get(nodeId);
  if (!layout) {
    layout = layoutCity(w, nodeId);
    m.set(nodeId, layout);
  }
  return layout;
}

const GROUND_TILE: Record<SettlementKind, number> = {
  hamlet: T.TOWN,
  town: T.TOWN,
  city: T.CITY,
  military: T.MILITARY,
  industrial: T.INDUSTRIAL,
};

function isSettlementGround(t: number): boolean {
  return t === T.TOWN || t === T.CITY || t === T.MILITARY || t === T.INDUSTRIAL;
}

/** Region-local index of a world tile, or -1 when it lies outside the region. */
function indexOf(out: RegionTiles, wx: number, wy: number): number {
  const lx = wx - out.originX;
  const ly = wy - out.originY;
  if (lx < 0 || ly < 0 || lx >= SIZE || ly >= SIZE) return -1;
  return ly * SIZE + lx;
}

/** Square [x-r, x+r] of a node touches the region's world rect. */
function nodeTouchesRegion(n: SettlementNode, out: RegionTiles): boolean {
  return (
    n.x + n.radius >= out.originX &&
    n.x - n.radius <= out.originX + SIZE - 1 &&
    n.y + n.radius >= out.originY &&
    n.y - n.radius <= out.originY + SIZE - 1
  );
}

function paintSettlementGround(out: RegionTiles, n: SettlementNode): void {
  const r = n.radius;
  const r2 = r * r;
  const ground = GROUND_TILE[n.kind];
  const dyMax = Math.ceil(r);
  for (let dy = -dyMax; dy <= dyMax; dy++) {
    const wy = n.y + dy;
    if (wy < out.originY || wy >= out.originY + SIZE) continue;
    const rem = r2 - dy * dy;
    if (rem < 0) continue;
    const half = Math.floor(Math.sqrt(rem));
    const x0 = Math.max(out.originX, n.x - half);
    const x1 = Math.min(out.originX + SIZE - 1, n.x + half);
    for (let wx = x0; wx <= x1; wx++) {
      const i = indexOf(out, wx, wy);
      if (i < 0) continue;
      out.tile[i] = ground;
      out.roadCond[i] = 0;
      out.water[i] = 0;
    }
  }
}

/** Paints a road edge's tiles inside the region. Settlement ground is kept as is when `keepGround` is set. */
function paintEdge(
  out: RegionTiles,
  edge: RoadEdge,
  tile: number,
  cond: number,
  keepGround: boolean,
): void {
  const width = ROAD_WIDTH[edge.cls];
  traceRoad(edge, (x, y) => {
    forEachRoadTile(x, y, width, (px, py) => {
      const i = indexOf(out, px, py);
      if (i < 0) return;
      if (keepGround && isSettlementGround(out.tile[i])) return;
      out.tile[i] = tile;
      out.roadCond[i] = cond;
      out.water[i] = 0;
    });
  });
}

function lotInsideRegion(lot: Lot, out: RegionTiles): boolean {
  const x1 = lot.x + lot.w - 1;
  const y1 = lot.y + lot.h - 1;
  return (
    lot.x >= out.originX &&
    lot.y >= out.originY &&
    x1 <= out.originX + SIZE - 1 &&
    y1 <= out.originY + SIZE - 1
  );
}

function lotHasRoad(lot: Lot, out: RegionTiles): boolean {
  for (let y = lot.y; y < lot.y + lot.h; y++) {
    for (let x = lot.x; x < lot.x + lot.w; x++) {
      const i = indexOf(out, x, y);
      if (i < 0) continue;
      const t = out.tile[i];
      if (t === T.STREET || t === T.ROAD) return true;
    }
  }
  return false;
}

function paintLot(out: RegionTiles, lot: Lot): void {
  const tile = lot.zone === 'park' ? T.PARK : lot.zone === 'farm' ? T.FARM : T.BUILDING;
  const cond = lot.zone === 'farm' ? 160 : 0;
  for (let y = lot.y; y < lot.y + lot.h; y++) {
    for (let x = lot.x; x < lot.x + lot.w; x++) {
      const i = indexOf(out, x, y);
      if (i < 0) continue;
      out.tile[i] = tile;
      out.roadCond[i] = cond;
      out.water[i] = 0;
    }
  }
}

export function regionOfWorldTile(wx: number, wy: number): { rx: number; ry: number } {
  return { rx: Math.floor(wx / SIZE), ry: Math.floor(wy / SIZE) };
}

/** Region holding the largest-radius city node (ties: lowest id); the world centre region when there is no city. */
export function pickStartRegion(w: MacroWorld): { rx: number; ry: number } {
  let best: SettlementNode | undefined;
  for (const n of w.nodes) {
    if (n.kind !== 'city') continue;
    if (!best || n.radius > best.radius || (n.radius === best.radius && n.id < best.id)) best = n;
  }
  if (best) return regionOfWorldTile(best.x, best.y);
  const c = Math.floor(w.spec.regions / 2);
  return { rx: c, ry: c };
}

export function materializeRegion(w: MacroWorld, rx: number, ry: number): RegionTiles {
  const originX = rx * SIZE;
  const originY = ry * SIZE;
  const out: RegionTiles = {
    size: SIZE,
    originX,
    originY,
    tile: new Uint8Array(SIZE * SIZE),
    elevation: new Uint8Array(SIZE * SIZE),
    water: new Uint8Array(SIZE * SIZE),
    roadCond: new Uint8Array(SIZE * SIZE),
    lots: [],
    trees: [],
    herds: [],
  };

  // 2. Terrain.
  sampleTerrain(w, out);

  // 3. Settlement ground and their layouts.
  const touching: SettlementNode[] = [];
  for (const n of w.nodes) {
    if (!nodeTouchesRegion(n, out)) continue;
    touching.push(n);
    paintSettlementGround(out, n);
  }

  // 4. Macro roads (not over settlement ground; streets are drawn there instead).
  for (const edge of roadsInRect(w, originX, originY, originX + SIZE - 1, originY + SIZE - 1)) {
    paintEdge(out, edge, T.ROAD, 200, true);
  }

  // 5 and 6. City streets and lots, per settlement node touching the region.
  for (const n of touching) {
    const layout = cityLayoutCached(w, n.id);
    for (const edge of layout.streets) {
      paintEdge(out, edge, T.STREET, 255, false);
    }
    for (const lot of layout.lots) {
      if (!lotInsideRegion(lot, out)) continue;
      if (lotHasRoad(lot, out)) continue;
      out.lots.push({ ...lot, x: lot.x - originX, y: lot.y - originY });
      paintLot(out, lot);
    }
  }

  // 7. Flora and fauna.
  placeTrees(w, out);
  placeHerds(w, out);

  // Invariant: standing water only on WATER/SWAMP tiles. Terrain water depth left on
  // any other tile (trees, roads, settlements) is cleared here.
  const n = SIZE * SIZE;
  for (let i = 0; i < n; i++) {
    const t = out.tile[i];
    if (t !== T.WATER && t !== T.SWAMP) out.water[i] = 0;
  }

  return out;
}

/** Chunk (512x512) materializer. E0 stub (blank grass chunk); E2a replaces it. Pure function of (w, cx, cy). */
export function materializeChunk(w: MacroWorld, cx: number, cy: number): RegionTiles {
  const size = 512;
  return {
    size,
    originX: cx * size,
    originY: cy * size,
    tile: new Uint8Array(size * size).fill(T.GRASS),
    elevation: new Uint8Array(size * size).fill(128),
    water: new Uint8Array(size * size),
    roadCond: new Uint8Array(size * size),
    lots: [],
    trees: [],
    herds: [],
  };
}
