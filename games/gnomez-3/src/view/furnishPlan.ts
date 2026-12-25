// Furnishing plan (world revamp): which prefabs stand in each room of a building, picked by tags from @lawn/prefabs
// with stablePick, so adding prefabs to the library moves few existing pieces. Pure (no three.js scene work).
import { allPrefabs, type PrefabDef } from '@lawn/prefabs';
import { archetypeById, archetypeForLot } from '../world/archetypes';
import { mixSeed } from '../world/rng';
import { stablePick } from '../world/stablePick';
import { Cell, type FloorPlan, type Lot, type Room, type RoomKind } from '../world/types';

export interface FurniturePlacement {
  /** @lawn/prefabs id. */
  prefab: string;
  /** Scene metres, same frame as buildings.ts (window-local tile * 2 + cell * 0.5). */
  x: number;
  z: number;
  /** Radians; 0 = the prefab's front faces +z. */
  yaw: number;
  /** Room id in plan.rooms. */
  room: number;
  /** A container (chest, crate, barrel, shelf): a storage piece. */
  storage: boolean;
  /** Collider radius in metres (from the prefab footprint), or 0 for walk-through pieces. */
  solidR: number;
  /** Collider height in metres (0 when solidR is 0). */
  solidH: number;
}

const CELL = 0.5; // metres per cell (same as buildingsGeometry CELL_M; kept here so this file stays pure)
const SLOT_SPACING = 3; // cells between slot centres: 1.5 m
const DEFAULT_PUSH = 0.4; // metres a piece stands in from the wall when it has no footprint
const FOOTPRINT_MAX = 1.2; // metres: bigger solid pieces do not fit a room

const STORAGE_TAGS = ['chest', 'crate', 'barrel', 'sack', 'storage', 'box', 'cabinet'] as const;

/** Tags each room kind wants (weight = how many of a prefab's tags are listed) and the storage tags it accepts. */
export const ROOM_TAGS: Record<RoomKind, { want: readonly string[]; storage: readonly string[] }> = {
  bed: { want: ['bed', 'blanket', 'cushion', 'chest', 'wardrobe', 'lamp', 'rug', 'bedroll'], storage: STORAGE_TAGS },
  living: { want: ['chair', 'table', 'bench', 'seat', 'shelf', 'hearth', 'lamp', 'rug', 'stool'], storage: STORAGE_TAGS },
  kitchen: { want: ['kitchen', 'stove', 'oven', 'pot', 'counter', 'table', 'cabinet', 'jar'], storage: STORAGE_TAGS },
  bath: {
    want: ['bucket', 'pail', 'basin', 'tub', 'towel', 'bathroom', 'toilet', 'porcelain', 'washing', 'wash', 'water', 'cauldron', 'vanity', 'mirror', 'drying'],
    storage: STORAGE_TAGS,
  },
  store: { want: ['shelf', 'rack', 'crate', 'box', 'barrel', 'sack', 'storage'], storage: STORAGE_TAGS },
  office: { want: ['desk', 'chair', 'shelf', 'cabinet', 'office', 'lamp'], storage: STORAGE_TAGS },
  workshop: { want: ['bench', 'tool', 'rack', 'anvil', 'workbench', 'vice', 'crate'], storage: STORAGE_TAGS },
  barracks: { want: ['bed', 'bedroll', 'rack', 'chest', 'stool'], storage: STORAGE_TAGS },
  hall: { want: ['bench', 'table', 'lamp', 'rug', 'stand'], storage: STORAGE_TAGS },
};

/** Tags of other games' themed sets that would look wrong in a gnome house. */
export const DENY_TAGS: readonly string[] = [
  'gta', 'casino', 'gambling', 'golf', 'bowling', 'snigms', 'gnomazon', 'diner', 'mole', 'loamdeep', 'slot', 'arcade',
];

const DENY = new Set(DENY_TAGS);
const STORAGE = new Set<string>(STORAGE_TAGS);

/** A catalogue prefab that can stand in a room, with its weight for one room kind. */
export interface FurnishPick {
  id: string;
  weight: number;
  def: PrefabDef;
  /** Counts as a storage piece (a container, or a storage tag). */
  storage: boolean;
}

export interface RoomPools {
  want: FurnishPick[];
  storage: FurnishPick[];
}

function eligible(def: PrefabDef): boolean {
  if (def.category !== 'furniture' && def.category !== 'container') return false;
  if (def.mount === 'wall') return false;
  if (def.tags.some((t) => DENY.has(t))) return false;
  if (def.footprint && def.footprint.r > FOOTPRINT_MAX) return false;
  return true;
}

function isStorage(def: PrefabDef): boolean {
  return def.category === 'container' || def.tags.some((t) => STORAGE.has(t));
}

const poolCache = new WeakMap<readonly PrefabDef[], Map<RoomKind, RoomPools>>();

/** Candidate pools for one room kind, computed once per catalogue (default: every prefab in @lawn/prefabs). */
export function poolsFor(kind: RoomKind, catalog: readonly PrefabDef[] = allPrefabs()): RoomPools {
  let byKind = poolCache.get(catalog);
  if (!byKind) { byKind = new Map(); poolCache.set(catalog, byKind); }
  const hit = byKind.get(kind);
  if (hit) return hit;
  const tags = ROOM_TAGS[kind];
  const want = new Set(tags.want);
  const store = new Set(tags.storage);
  const pools: RoomPools = { want: [], storage: [] };
  for (const def of catalog) {
    if (!eligible(def)) continue;
    const wWant = def.tags.filter((t) => want.has(t)).length;
    if (wWant > 0) pools.want.push({ id: def.id, weight: wWant, def, storage: isStorage(def) });
    const wStore = def.tags.filter((t) => store.has(t)).length + (def.category === 'container' ? 1 : 0);
    if (wStore > 0) pools.storage.push({ id: def.id, weight: wStore, def, storage: true });
  }
  byKind.set(kind, pools);
  return pools;
}

type Edge = 'n' | 's' | 'w' | 'e';

/** One place along a room's inner wall edge where a piece may stand. `at` is the centre cell's index along the edge. */
export interface FurnishSlot {
  room: Room;
  edge: Edge;
  at: number;
}

/** True when a door or window sits on the wall line within 2 cells of the slot's centre cell. */
function wallNear(plan: FloorPlan, room: Room, edge: Edge, at: number): boolean {
  const W = plan.w * 4;
  const H = plan.h * 4;
  for (let d = -2; d <= 2; d++) {
    const a = at + d;
    let cx: number;
    let cy: number;
    switch (edge) {
      case 'n': cx = room.x + a; cy = room.y - 1; break;
      case 's': cx = room.x + a; cy = room.y + room.h; break;
      case 'w': cx = room.x - 1; cy = room.y + a; break;
      default: cx = room.x + room.w; cy = room.y + a; break;
    }
    if (cx < 0 || cy < 0 || cx >= W || cy >= H) continue;
    const k = plan.cells[cy * W + cx];
    if (k === Cell.Door || k === Cell.Window) return true;
  }
  return false;
}

/** Slots along the four inner wall edges of a room, one per 3 cells, skipping corners and doors/windows. */
export function slotsOf(room: Room, plan: FloorPlan): FurnishSlot[] {
  const out: FurnishSlot[] = [];
  for (const edge of ['n', 's', 'w', 'e'] as const) {
    const len = edge === 'n' || edge === 's' ? room.w : room.h;
    for (let at = 1; at <= len - 2; at += SLOT_SPACING) {
      if (wallNear(plan, room, edge, at)) continue;
      out.push({ room, edge, at });
    }
  }
  return out;
}

/** Scene position and yaw of a piece in a slot, pushed in from the wall by `pushM` metres. Yaw 0 faces +z (into the room). */
function slotSpot(lot: Lot, s: FurnishSlot, pushM: number): { x: number; z: number; yaw: number } {
  const { room, edge, at } = s;
  const along = at + 0.5;
  const push = pushM / CELL;
  let cx: number;
  let cy: number;
  let yaw: number;
  switch (edge) {
    case 'n': cx = room.x + along; cy = room.y + push; yaw = 0; break;
    case 's': cx = room.x + along; cy = room.y + room.h - push; yaw = Math.PI; break;
    case 'w': cx = room.x + push; cy = room.y + along; yaw = Math.PI / 2; break;
    default: cx = room.x + room.w - push; cy = room.y + along; yaw = -Math.PI / 2; break;
  }
  return { x: lot.x * 2 + cx * CELL, z: lot.y * 2 + cy * CELL, yaw };
}

/** Furniture for one lot's building. Deterministic in (lot, plan). Empty for landmarks and open/ruined shells without rooms. */
export function furnishLot(lot: Lot, plan: FloorPlan): FurniturePlacement[] {
  return furnishLotFrom(lot, plan, allPrefabs());
}

/** furnishLot with an explicit catalogue (the tests add a fake candidate to check stability). */
export function furnishLotFrom(lot: Lot, plan: FloorPlan, catalog: readonly PrefabDef[]): FurniturePlacement[] {
  if (lot.landmark) return [];
  const a = archetypeById(plan.arch) ?? archetypeForLot(lot);
  if (a.features.includes('open')) return [];
  const out: FurniturePlacement[] = [];
  for (const room of [...plan.rooms].sort((p, q) => p.id - q.id)) {
    const slots = slotsOf(room, plan);
    if (slots.length === 0) continue;
    const pools = poolsFor(room.kind, catalog);
    let count = Math.min(slots.length, Math.round(slots.length * a.furnish));
    if (slots.length >= 2) count = Math.max(1, count);
    if (count === 0) continue;
    const chosen = slots
      .map((s, i) => ({ s, i, k: mixSeed(lot.seed, room.id, 1000 + i) }))
      .sort((p, q) => p.k - q.k || p.i - q.i)
      .slice(0, count);
    const storageN = slots.length >= 2 ? Math.max(1, Math.round(count * (room.kind === 'store' ? 0.5 : 0.3))) : 0;
    chosen.forEach(({ s, i }, n) => {
      const list = n < storageN ? pools.storage : pools.want;
      const pick = stablePick(lot.seed, mixSeed(lot.seed, room.id, i), list);
      if (!pick) return;
      const fp = pick.def.footprint;
      const spot = slotSpot(lot, s, fp?.r ?? DEFAULT_PUSH);
      out.push({
        prefab: pick.id, x: spot.x, z: spot.z, yaw: spot.yaw, room: room.id, storage: pick.storage,
        solidR: fp?.r ?? 0, solidH: fp?.h ?? 0,
      });
    });
  }
  return out;
}
