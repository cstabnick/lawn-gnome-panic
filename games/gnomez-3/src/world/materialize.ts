// Materialises the open world into kernel-ready tile buffers: 512x512 chunks, and 1024x1024 regions
// stitched from four chunks. Pure and deterministic: a function of (world, cx, cy) or (world, rx, ry) only.
// Order of painting per chunk: terrain, settlement ground, macro roads, city streets, lots, trees, herds.
import { placeHerds } from './fauna';
import { placeTrees } from './flora';
import { layoutCity } from './city';
import { SITE_PACKS } from '../sites/packs';
import { landmarkLots } from './landmarks';
import { stampLandUse } from './landStamp';
import { suburbsForChunk } from './sprawl';
import { homesteadLots } from './homesteads';
import { nodesInRect } from './spatial';
import { fenceRectsInRect, isFenceTile, isGateTile, shapeInfo } from './shape';
import { siteRects } from './sitePlacement';
import { roadsInRect, traceRoad } from './roads';
import { sampleTerrain } from './terrain';
import { ROAD_WIDTH, T, forEachRoadTile, stampRoadTile } from './tiles';
import type { CityLayout, Lot, MacroWorld, RegionTiles, RoadEdge, SettlementKind, SettlementNode } from './types';

const CHUNK = 1024;
const REGION = 2048;
/** Max city layouts kept per world (LRU). */
const LAYOUT_CACHE_MAX = 64;

/** Per-world LRU cache: layoutCity runs once per settlement node. Map order is recency (oldest first). */
const layoutCache = new WeakMap<MacroWorld, Map<number, CityLayout>>();

function cityLayoutCached(w: MacroWorld, nodeId: number): CityLayout {
  let m = layoutCache.get(w);
  if (!m) {
    m = new Map();
    layoutCache.set(w, m);
  }
  const hit = m.get(nodeId);
  if (hit) {
    m.delete(nodeId);
    m.set(nodeId, hit);
    return hit;
  }
  const layout = layoutCity(w, nodeId);
  if (m.size >= LAYOUT_CACHE_MAX) {
    const oldest = m.keys().next();
    if (!oldest.done) m.delete(oldest.value);
  }
  m.set(nodeId, layout);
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

/** Local index of a world tile in `out`, or -1 when it lies outside the buffer. */
function indexOf(out: RegionTiles, wx: number, wy: number): number {
  const lx = wx - out.originX;
  const ly = wy - out.originY;
  if (lx < 0 || ly < 0 || lx >= out.size || ly >= out.size) return -1;
  return ly * out.size + lx;
}

function allocTiles(size: number, originX: number, originY: number): RegionTiles {
  const n = size * size;
  return {
    size,
    originX,
    originY,
    tile: new Uint8Array(n),
    elevation: new Uint8Array(n),
    water: new Uint8Array(n),
    roadCond: new Uint8Array(n),
    lots: [],
    trees: [],
    herds: [],
  };
}

function paintSettlementGround(out: RegionTiles, n: SettlementNode): void {
  const r = n.radius;
  const r2 = r * r;
  const ground = GROUND_TILE[n.kind];
  const dyMax = Math.ceil(r);
  const xMax = out.originX + out.size - 1;
  const yMax = out.originY + out.size - 1;
  for (let dy = -dyMax; dy <= dyMax; dy++) {
    const wy = n.y + dy;
    if (wy < out.originY || wy > yMax) continue;
    const rem = r2 - dy * dy;
    if (rem < 0) continue;
    const half = Math.floor(Math.sqrt(rem));
    const x0 = Math.max(out.originX, n.x - half);
    const x1 = Math.min(xMax, n.x + half);
    for (let wx = x0; wx <= x1; wx++) {
      const i = indexOf(out, wx, wy);
      if (i < 0) continue;
      out.tile[i] = ground;
      out.roadCond[i] = 0;
      out.water[i] = 0;
    }
  }
}

/** Paints a road edge's tiles inside the buffer. Settlement ground is kept as is when `keepGround` is set. */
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
      out.tile[i] = stampRoadTile(out.tile[i], edge.cls, tile);
      out.roadCond[i] = cond;
      out.water[i] = 0;
    });
  });
}

/** The lot's whole rect lies inside the buffer. */
function lotWithin(lot: Lot, out: RegionTiles): boolean {
  const x1 = lot.x + lot.w - 1;
  const y1 = lot.y + lot.h - 1;
  return (
    lot.x >= out.originX &&
    lot.y >= out.originY &&
    x1 <= out.originX + out.size - 1 &&
    y1 <= out.originY + out.size - 1
  );
}

/** The lot's rect shares at least one tile with the buffer. */
function lotOverlaps(lot: Lot, out: RegionTiles): boolean {
  return (
    lot.x + lot.w - 1 >= out.originX &&
    lot.x <= out.originX + out.size - 1 &&
    lot.y + lot.h - 1 >= out.originY &&
    lot.y <= out.originY + out.size - 1
  );
}

/** Tests the lot's own rect in `out` for a street or road tile. Tiles outside `out` are ignored. */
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

/**
 * A lot is blocked when a road crosses its rect. A lot wholly inside the chunk reads the chunk's own
 * tiles (all streets of the touching nodes are already painted, so this is order independent). A lot
 * that straddles the chunk edge is decided on a scratch buffer over its own rect, painted from every node
 * touching that rect, so every chunk that holds a piece of it reaches the same answer.
 */
function lotBlockedByRoad(w: MacroWorld, lot: Lot, out: RegionTiles): boolean {
  if (lotWithin(lot, out)) return lotHasRoad(lot, out);
  const size = Math.max(lot.w, lot.h);
  const scratch = allocTiles(size, lot.x, lot.y);
  const x1 = lot.x + lot.w - 1;
  const y1 = lot.y + lot.h - 1;
  const nodes = nodesInRect(w, lot.x, lot.y, x1, y1);
  for (const n of nodes) paintSettlementGround(scratch, n);
  for (const edge of roadsInRect(w, lot.x, lot.y, x1, y1)) paintEdge(scratch, edge, T.ROAD, 200, true);
  for (const n of nodes) {
    for (const edge of cityLayoutCached(w, n.id).streets) paintEdge(scratch, edge, T.STREET, 255, false);
  }
  return lotHasRoad(lot, scratch);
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
  return { rx: Math.floor(wx / REGION), ry: Math.floor(wy / REGION) };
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

/** Sets one world tile of `out` (no-op outside the buffer): tile id, no road condition, no standing water. */
function setTile(out: RegionTiles, wx: number, wy: number, tile: number): void {
  const i = indexOf(out, wx, wy);
  if (i < 0) return;
  out.tile[i] = tile;
  out.roadCond[i] = 0;
  out.water[i] = 0;
}

/** Chunk (512x512) materializer. Pure function of (w, cx, cy). */
export function materializeChunk(w: MacroWorld, cx: number, cy: number): RegionTiles {
  const ox = cx * CHUNK;
  const oy = cy * CHUNK;
  const x1 = ox + CHUNK - 1;
  const y1 = oy + CHUNK - 1;
  const out = allocTiles(CHUNK, ox, oy);

  // Terrain.
  sampleTerrain(w, out);

  // Settlement ground, macro roads, then every street of the touching nodes.
  const touching = nodesInRect(w, ox, oy, x1, y1);
  for (const n of touching) paintSettlementGround(out, n);
  for (const edge of roadsInRect(w, ox, oy, x1, y1)) paintEdge(out, edge, T.ROAD, 200, true);
  const layouts = touching.map((n) => cityLayoutCached(w, n.id));
  for (const layout of layouts) {
    for (const edge of layout.streets) paintEdge(out, edge, T.STREET, 255, false);
  }

  // Lots: painted clipped to the chunk, listed by the chunk holding their top-left tile.
  for (const layout of layouts) {
    for (const lot of layout.lots) {
      if (!lotOverlaps(lot, out)) continue;
      if (lotBlockedByRoad(w, lot, out)) continue;
      paintLot(out, lot);
      if (lot.x >= ox && lot.x <= x1 && lot.y >= oy && lot.y <= y1) {
        out.lots.push({ ...lot, x: lot.x - ox, y: lot.y - oy });
      }
    }
  }

  // Key-site footprints and their core lots (GnomeZ 3 E3.4).
  for (const { site, pack, rect } of siteRects(w, SITE_PACKS)) {
    if (rect.x1 < ox || rect.x0 > x1 || rect.y1 < oy || rect.y0 > y1) continue;
    const isGate = pack.id === 'fence-gate';
    for (let y = Math.max(rect.y0, oy); y <= Math.min(rect.y1, y1); y++) {
      for (let x = Math.max(rect.x0, ox); x <= Math.min(rect.x1, x1); x++) {
        if (isGate && (isFenceTile(w.spec, x, y) || isGateTile(w.spec, x, y))) continue;
        setTile(out, x, y, T.PARK);
      }
    }
    if (isGate) continue;
    const cw = rect.x1 - rect.x0 + 1;
    const ch = rect.y1 - rect.y0 + 1;
    const core = {
      x0: rect.x0 + Math.floor(cw / 4),
      y0: rect.y0 + Math.floor(ch / 4),
      x1: rect.x1 - Math.floor(cw / 4),
      y1: rect.y1 - Math.floor(ch / 4),
    };
    for (let y = Math.max(core.y0, oy); y <= Math.min(core.y1, y1); y++) {
      for (let x = Math.max(core.x0, ox); x <= Math.min(core.x1, x1); x++) setTile(out, x, y, T.BUILDING);
    }
    if (core.x0 >= ox && core.x0 <= x1 && core.y0 >= oy && core.y0 <= y1) {
      const lot: Lot = {
        id: 0x7000000 + w.sites!.indexOf(site),
        x: core.x0,
        y: core.y0,
        w: core.x1 - core.x0 + 1,
        h: core.y1 - core.y0 + 1,
        zone: 'com',
        door: site.rot,
        seed: site.seed,
        landmark: 'site:' + site.id,
      };
      out.lots.push({ ...lot, x: lot.x - ox, y: lot.y - oy });
    }
  }

  // Tall landmarks: only where every tile is plain natural land, otherwise skipped.
  for (const lot of landmarkLots(w, cx, cy)) {
    let plain = true;
    for (let y = lot.y; y < lot.y + lot.h && plain; y++) {
      for (let x = lot.x; x < lot.x + lot.w && plain; x++) {
        const i = indexOf(out, x, y);
        const t = i < 0 ? -1 : out.tile[i];
        if (t !== T.GRASS && t !== T.FOREST && t !== T.HILL && t !== T.BEACH && t !== T.SWAMP) plain = false;
      }
    }
    if (!plain) continue;
    for (let y = lot.y; y < lot.y + lot.h; y++) {
      for (let x = lot.x; x < lot.x + lot.w; x++) setTile(out, x, y, T.BUILDING);
    }
    out.lots.push({ ...lot, x: lot.x - ox, y: lot.y - oy });
  }

  // Suburbs (world revamp 2): lanes on natural tiles only, then house lots. sprawl.ts keeps lots clear of roads,
  // settlements, sites and landmarks, so painting here is the same in every chunk a lot touches.
  {
    const sub = suburbsForChunk(w, cx, cy);
    for (const edge of sub.streets) {
      const width = ROAD_WIDTH[edge.cls];
      traceRoad(edge, (x, y) => {
        forEachRoadTile(x, y, width, (px, py) => {
          const i = indexOf(out, px, py);
          if (i < 0) return;
          const t = out.tile[i];
          if (t !== T.GRASS && t !== T.FOREST && t !== T.HILL) return;
          out.tile[i] = T.STREET;
          out.roadCond[i] = 230;
          out.water[i] = 0;
        });
      });
    }
    const siteBoxes = siteRects(w, SITE_PACKS).map((r) => r.rect);
    for (const lot of sub.lots) {
      if (!lotOverlaps(lot, out)) continue;
      // Never over a key site (the same answer in every chunk: site rects are world data).
      if (siteBoxes.some((r) => lot.x <= r.x1 + 8 && lot.x + lot.w - 1 >= r.x0 - 8 && lot.y <= r.y1 + 8 && lot.y + lot.h - 1 >= r.y0 - 8)) continue;
      paintLot(out, lot);
      if (lot.x >= ox && lot.x <= x1 && lot.y >= oy && lot.y <= y1) out.lots.push({ ...lot, x: lot.x - ox, y: lot.y - oy });
    }
  }

  // Homesteads (farmsteads, cabins, bunkers, ruins outside settlements): only where every tile is plain natural land.
  for (const lot of homesteadLots(w, cx, cy)) {
    let plain = true;
    for (let y = lot.y; y < lot.y + lot.h && plain; y++) {
      for (let x = lot.x; x < lot.x + lot.w && plain; x++) {
        const i = indexOf(out, x, y);
        const t = i < 0 ? -1 : out.tile[i];
        if (t !== T.GRASS && t !== T.FOREST && t !== T.HILL && t !== T.BEACH && t !== T.SWAMP) plain = false;
      }
    }
    if (!plain) continue;
    paintLot(out, lot);
    out.lots.push({ ...lot, x: lot.x - ox, y: lot.y - oy });
  }

  // Land use (world revamp 2): fields, hedgerows, tracks, pasture, golf, allotments, commons.
  stampLandUse(w, out);

  // Flora and fauna.
  placeTrees(w, out);
  placeHerds(w, out);

  // Invariant: standing water only on WATER/SWAMP tiles. Terrain water depth left on
  // any other tile (trees, roads, settlements) is cleared here.
  const n = CHUNK * CHUNK;
  for (let i = 0; i < n; i++) {
    const t = out.tile[i];
    if (t !== T.WATER && t !== T.SWAMP) out.water[i] = 0;
  }

  // The Fence and the chained gate wall, stamped last so nothing paints over them.
  for (const r of fenceRectsInRect(w.spec, ox, oy, x1, y1)) {
    for (let y = r.y0; y <= r.y1; y++) {
      for (let x = r.x0; x <= r.x1; x++) setTile(out, x, y, T.FENCE);
    }
  }
  const info = shapeInfo(w.spec);
  if (info) {
    const g = info.gate.rect;
    for (let y = g.y0; y <= g.y1; y++) {
      for (let x = g.x0; x <= g.x1; x++) setTile(out, x, y, T.WALL);
    }
  }

  return out;
}

/** Region (1024x1024) built from the four chunks (2rx..2rx+1, 2ry..2ry+1). */
export function materializeRegion(w: MacroWorld, rx: number, ry: number): RegionTiles {
  const out = allocTiles(REGION, rx * REGION, ry * REGION);
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 2; i++) {
      const c = materializeChunk(w, 2 * rx + i, 2 * ry + j);
      const ox = i * CHUNK;
      const oy = j * CHUNK;
      for (let y = 0; y < CHUNK; y++) {
        const src = y * CHUNK;
        const dst = (oy + y) * REGION + ox;
        out.tile.set(c.tile.subarray(src, src + CHUNK), dst);
        out.elevation.set(c.elevation.subarray(src, src + CHUNK), dst);
        out.water.set(c.water.subarray(src, src + CHUNK), dst);
        out.roadCond.set(c.roadCond.subarray(src, src + CHUNK), dst);
      }
      for (const lot of c.lots) out.lots.push({ ...lot, x: lot.x + ox, y: lot.y + oy });
      for (const t of c.trees) out.trees.push({ ...t, x: t.x + ox, y: t.y + oy });
      for (const h of c.herds) out.herds.push({ ...h, x: h.x + ox, y: h.y + oy });
    }
  }
  return out;
}
