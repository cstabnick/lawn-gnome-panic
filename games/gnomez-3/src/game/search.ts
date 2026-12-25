// Searching containers by room kind against the tile loot planes.
// Pure logic: no DOM, no wasm. The play loop wires Searcher to the use key and draws the ring.
import type { KernelViews } from '../sim/kernelStream';
import type { ItemId } from './inventory';
import type { Lot, RoomKind, FloorPlan } from '../world/types';
import { Cell } from '../world/types';
import { planBuilding } from '../world/interiors/planner';

export interface SearchSpot { lotId: number; tileX: number; tileY: number /* WORLD tiles */; room: RoomKind }

const WINDOW_SIDE = 2048;
const CAP_PER_KIND = 4;
const CELLS_PER_TILE = 4;

// ---------- plans and room lookup ----------

const planCache = new WeakMap<Lot, FloorPlan>();

function planOf(lot: Lot): FloorPlan {
  let plan = planCache.get(lot);
  if (!plan) {
    plan = planBuilding(lot);
    planCache.set(lot, plan);
  }
  return plan;
}

/** The room kind at a world tile inside the lot's floor plan, or null (outdoors, wall, no plan). */
export function roomKindAt(lot: Lot, worldTileX: number, worldTileY: number): RoomKind | null {
  const tx = Math.floor(worldTileX);
  const ty = Math.floor(worldTileY);
  if (tx < lot.x || ty < lot.y || tx >= lot.x + lot.w || ty >= lot.y + lot.h) return null;
  const plan = planOf(lot);
  const pw = plan.w * CELLS_PER_TILE;
  const cx0 = (tx - lot.x) * CELLS_PER_TILE;
  const cy0 = (ty - lot.y) * CELLS_PER_TILE;
  // The first floor cell of the tile (row-major) decides the room.
  for (let dy = 0; dy < CELLS_PER_TILE; dy++) {
    for (let dx = 0; dx < CELLS_PER_TILE; dx++) {
      const cx = cx0 + dx;
      const cy = cy0 + dy;
      if (plan.cells[cy * pw + cx] !== Cell.Floor) continue;
      for (const r of plan.rooms) {
        if (cx >= r.x && cx < r.x + r.w && cy >= r.y && cy < r.y + r.h) return r.kind;
      }
    }
  }
  return null;
}

// ---------- searched set ----------

const searched = new Set<string>();

function spotKey(lotId: number, tileX: number, tileY: number): string {
  return `${lotId}:${tileX}:${tileY}`;
}

export function markSearched(spot: SearchSpot): void {
  searched.add(spotKey(spot.lotId, spot.tileX, spot.tileY));
}

export function isSearched(spot: SearchSpot): boolean {
  return searched.has(spotKey(spot.lotId, spot.tileX, spot.tileY));
}

export function resetSearched(): void {
  searched.clear();
}

/** The nearest unsearched spot within radiusTiles (default 1.5) of a world position (tiles, floats) inside any lot, or null. */
export function findSearchSpot(lots: Lot[], worldX: number, worldY: number, radiusTiles = 1.5): SearchSpot | null {
  let best: SearchSpot | null = null;
  let bestD2 = Infinity;
  for (const lot of lots) {
    // Quick reject: the lot's footprint must come within the radius.
    if (worldX < lot.x - radiusTiles || worldX > lot.x + lot.w + radiusTiles) continue;
    if (worldY < lot.y - radiusTiles || worldY > lot.y + lot.h + radiusTiles) continue;
    const x0 = Math.max(lot.x, Math.floor(worldX - radiusTiles));
    const x1 = Math.min(lot.x + lot.w - 1, Math.floor(worldX + radiusTiles));
    const y0 = Math.max(lot.y, Math.floor(worldY - radiusTiles));
    const y1 = Math.min(lot.y + lot.h - 1, Math.floor(worldY + radiusTiles));
    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const dx = tx + 0.5 - worldX;
        const dy = ty + 0.5 - worldY;
        const d2 = dx * dx + dy * dy;
        if (d2 > radiusTiles * radiusTiles || d2 >= bestD2) continue;
        const room = roomKindAt(lot, tx, ty);
        if (!room) continue;
        const spot: SearchSpot = { lotId: lot.id, tileX: tx, tileY: ty, room };
        if (isSearched(spot)) continue;
        best = spot;
        bestD2 = d2;
      }
    }
  }
  return best;
}

// ---------- timing ----------

/** Seconds the search takes: kitchen/store 4, workshop/office/bed/bath 3, living/hall/barracks 2.5. */
export function searchTimeS(room: RoomKind): number {
  switch (room) {
    case 'kitchen':
    case 'store':
      return 4;
    case 'workshop':
    case 'office':
    case 'bed':
    case 'bath':
      return 3;
    default:
      return 2.5;
  }
}

// ---------- seeded results ----------

/** Small deterministic rng (mulberry32) seeded from the search inputs. */
function seedFrom(tileX: number, tileY: number, room: string): number {
  let h = 2166136261 >>> 0;
  const mix = (v: number) => {
    h ^= v >>> 0;
    h = Math.imul(h, 16777619) >>> 0;
  };
  mix(tileX);
  mix(tileY);
  for (let i = 0; i < room.length; i++) mix(room.charCodeAt(i));
  return h >>> 0;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface TableRow { item: ItemId; min: number; max: number; chance: number }

const ROOM_TABLES: Partial<Record<RoomKind, TableRow[]>> = {
  kitchen: [{ item: 'food', min: 1, max: 3, chance: 0.8 }, { item: 'water', min: 1, max: 1, chance: 0.5 }],
  bath: [
    { item: 'meds', min: 1, max: 1, chance: 0.45 },
    { item: 'water', min: 1, max: 1, chance: 0.3 },
    { item: 'bandage', min: 1, max: 2, chance: 0.3 },
  ],
  bed: [
    { item: 'meds', min: 1, max: 1, chance: 0.15 },
    { item: 'food', min: 1, max: 1, chance: 0.2 },
    { item: 'gear', min: 1, max: 1, chance: 0.25 },
    { item: 'bandage', min: 1, max: 2, chance: 0.3 },
  ],
  store: [
    { item: 'food', min: 1, max: 2, chance: 0.6 },
    { item: 'water', min: 1, max: 1, chance: 0.4 },
    { item: 'gear', min: 1, max: 2, chance: 0.4 },
    { item: 'mats', min: 1, max: 1, chance: 0.3 },
    { item: 'candle', min: 1, max: 1, chance: 0.1 },
  ],
  workshop: [
    { item: 'mats', min: 1, max: 3, chance: 0.8 },
    { item: 'gear', min: 1, max: 2, chance: 0.5 },
    { item: 'black-dew', min: 1, max: 1, chance: 0.1 },
    { item: 'pliers', min: 1, max: 1, chance: 0.05 },
  ],
  office: [
    { item: 'gear', min: 1, max: 1, chance: 0.3 },
    { item: 'mats', min: 1, max: 1, chance: 0.3 },
    { item: 'meds', min: 1, max: 1, chance: 0.1 },
    { item: 'bandage', min: 1, max: 2, chance: 0.3 },
  ],
  living: [
    { item: 'food', min: 1, max: 1, chance: 0.25 },
    { item: 'water', min: 1, max: 1, chance: 0.2 },
    { item: 'gear', min: 1, max: 1, chance: 0.2 },
    { item: 'candle', min: 1, max: 1, chance: 0.1 },
  ],
  hall: [{ item: 'gear', min: 1, max: 1, chance: 0.2 }, { item: 'water', min: 1, max: 1, chance: 0.15 }],
  barracks: [
    { item: 'gear', min: 1, max: 2, chance: 0.5 },
    { item: 'meds', min: 1, max: 1, chance: 0.25 },
    { item: 'food', min: 1, max: 1, chance: 0.3 },
    { item: 'bandage', min: 1, max: 2, chance: 0.3 },
  ],
};

/** Result of a completed search at a window-local tile: drains the loot planes at that tile (lootFood -> food, lootWater -> water, lootGear -> gear, capped at 4 per kind) and adds the room-kind table below, seeded deterministically from (lotId, tileX, tileY). */
export function searchAt(views: KernelViews, tileX: number, tileY: number, room: string | null): Partial<Record<ItemId, number>> {
  const out: Partial<Record<ItemId, number>> = {};
  if (room === null) return out;

  const idx = tileY * WINDOW_SIDE + tileX;
  const drain = (plane: Uint8Array | undefined, item: ItemId) => {
    if (!plane || idx < 0 || idx >= plane.length) return;
    const v = plane[idx];
    if (v === 0) return;
    plane[idx] = 0;
    out[item] = (out[item] ?? 0) + Math.min(CAP_PER_KIND, v);
  };
  drain(views.lootFood, 'food');
  drain(views.lootWater, 'water');
  drain(views.lootGear, 'gear');

  const table = ROOM_TABLES[room as RoomKind];
  if (table) {
    const rng = makeRng(seedFrom(tileX, tileY, room));
    for (const row of table) {
      if (rng() >= row.chance) continue;
      const n = row.min + Math.floor(rng() * (row.max - row.min + 1));
      out[row.item] = (out[row.item] ?? 0) + n;
    }
  }
  return out;
}

// ---------- hold-to-search ----------

/** Stateful hold-to-search. */
export interface Searcher {
  /** Call every frame. `holding` = use pressed. Returns progress 0..1 (0 when idle), and `done` the first frame it completes (then marks the spot searched). */
  update(dt: number, holding: boolean, spot: SearchSpot | null): { progress: number; done: boolean; spot: SearchSpot | null };
}

export function createSearcher(): Searcher {
  let key: string | null = null;
  let elapsed = 0; // fraction of the search completed, 0..1
  return {
    update(dt, holding, spot) {
      if (!holding || !spot || isSearched(spot)) {
        key = null;
        elapsed = 0;
        return { progress: 0, done: false, spot };
      }
      const k = spotKey(spot.lotId, spot.tileX, spot.tileY);
      if (k !== key) {
        key = k;
        elapsed = 0;
      }
      elapsed += dt / searchTimeS(spot.room);
      if (elapsed >= 1) {
        markSearched(spot);
        key = null;
        elapsed = 0;
        return { progress: 1, done: true, spot };
      }
      return { progress: elapsed, done: false, spot };
    },
  };
}
