// Spawning the player: a fresh gnome near a settlement, taking over a living NPC gnome, or a gnome fired at a held Kiln.
// Everything is limited to the kernel's current window (2048x2048 tiles). Positions in the API are window-local tiles.
import type { KernelViews, StreamKernel } from '../sim/kernelStream';
import type { MacroWorld } from '../world/types';
import { makeRng, mixSeed } from '../world/rng';
import { AGENT_REC_BYTES, KIND_HUMAN, WINDOW } from '../world/stream/types';
import { T } from '../world/tiles';
import { SITE_PACKS } from '../sites/packs';
import { bindPlayer, playerSlot } from './playerAgent';

export type Difficulty = 'easy' | 'normal' | 'hard';
export type SpawnKind = 'fresh' | 'takeover' | 'kiln';

export interface SpawnContext {
  views: KernelViews;
  kernel: Pick<StreamKernel, 'importAgents' | 'takeUid'>;
  world: MacroWorld;
  /** Window origin, world tiles. */
  originX: number;
  originY: number;
  activeAgents: number;
  tick: number;
}

const TILE_M = 2;
const MID_LO = WINDOW / 4; // 512
const MID_HI = (WINDOW * 3) / 4; // 1536
const NO_GROUP = 0xffff;
const SOC_SOCIETY = 2; // the kernel's SOC_SOCIETY (the issue text says 1; 1 is SOC_GROUP, which an import turns into solo)
const BASE_KIND_SITE = 4;
const MATURE_AGE = 250;

const BLOCKED: ReadonlySet<number> = new Set<number>([T.WATER, T.MOUNTAIN, T.WALL, T.TREE, T.BUILDING, T.FENCE]);
const ROADS: ReadonlySet<number> = new Set<number>([T.ROAD, T.STREET, T.BRIDGE]);

// ---- Names -----------------------------------------------------------------------------------------------------
// Canon house style: first names are plants, surnames are soil, tools and household things.
const FIRST = [
  'Fernwick', 'Tansy', 'Bramble', 'Sorrel', 'Yarrow', 'Clover', 'Thistle', 'Hazel', 'Rowan', 'Juniper', 'Basil', 'Marigold',
  'Burdock', 'Sedge', 'Nettle', 'Primrose', 'Campion', 'Teasel', 'Mallow', 'Bracken', 'Willow', 'Fennel', 'Comfrey', 'Rue',
  'Dill', 'Orris', 'Pennyroyal', 'Vetch', 'Mugwort', 'Samphire', 'Tarragon', 'Lovage',
];
const LAST = [
  'Clayfoot', 'Potsworth', 'Stoutpot', 'Trowelby', 'Loamwick', 'Spadeley', 'Hoebottom', 'Marlpit', 'Kettlewell', 'Twinefield',
  'Bucketson', 'Grindle', 'Peatman', 'Rakewell', 'Dibber', 'Flintpot', 'Mulchby', 'Sandalby', 'Cloche', 'Wickerby',
  'Shearwell', 'Gravelow', 'Teapot', 'Ladleby', 'Cinderpot', 'Hearthby', 'Slatepot', 'Thimble', 'Crockery', 'Glazebrook',
  'Brickle', 'Daubwell',
];

function hash32(n: number): number {
  let h = (n | 0) ^ 0x9e3779b9;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Deterministic gnome name from a uid (two words, lore-friendly). */
export function gnomeName(uid: number): string {
  const h = hash32(uid);
  return `${FIRST[h % FIRST.length]} ${LAST[(h >>> 8) % LAST.length]}`;
}

// ---- Tiles -----------------------------------------------------------------------------------------------------
function tileAt(ctx: SpawnContext, tx: number, ty: number): number {
  return ctx.views.tile[ty * WINDOW + tx];
}

/** Passable land with all eight neighbours passable too (so the gnome is not squeezed into a corner). */
function open(ctx: SpawnContext, tx: number, ty: number): boolean {
  if (tx < 1 || ty < 1 || tx >= WINDOW - 1 || ty >= WINDOW - 1) return false;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) if (BLOCKED.has(tileAt(ctx, tx + dx, ty + dy))) return false;
  }
  return true;
}

const inMiddle = (tx: number, ty: number): boolean => tx >= MID_LO && tx < MID_HI && ty >= MID_LO && ty < MID_HI;

interface Node { id: number; wx: number; wy: number; radius: number }

function windowNodes(ctx: SpawnContext): Node[] {
  return ctx.world.nodes.map((n) => ({ id: n.id, wx: n.x, wy: n.y, radius: n.radius }));
}

/** Distance from a window-local tile to the nearest settlement edge (centre distance minus radius, may be negative). */
function edgeDistance(ctx: SpawnContext, nodes: readonly Node[], tx: number, ty: number): number {
  const wx = tx + ctx.originX, wy = ty + ctx.originY;
  let best = Infinity;
  for (const n of nodes) {
    const d = Math.hypot(wx - n.wx, wy - n.wy) - n.radius;
    if (d < best) best = d;
  }
  return best;
}

/** Window-local tiles along the road polylines (every tile step), optionally only those of edges touching `nodeId`. */
function roadTiles(ctx: SpawnContext, nodeId: number | null): Array<{ x: number; y: number }> {
  const out: Array<{ x: number; y: number }> = [];
  const seen = new Set<number>();
  for (const e of ctx.world.roads) {
    if (nodeId !== null && e.a !== nodeId && e.b !== nodeId) continue;
    const p = e.pts;
    for (let i = 0; i + 3 < p.length; i += 2) {
      const x0 = p[i] - ctx.originX, y0 = p[i + 1] - ctx.originY;
      const x1 = p[i + 2] - ctx.originX, y1 = p[i + 3] - ctx.originY;
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
      for (let s = 0; s <= steps; s++) {
        const x = Math.round(x0 + ((x1 - x0) * s) / steps), y = Math.round(y0 + ((y1 - y0) * s) / steps);
        if (x < 1 || y < 1 || x >= WINDOW - 1 || y >= WINDOW - 1) continue;
        const k = y * WINDOW + x;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push({ x, y });
      }
    }
  }
  return out;
}

/**
 * World tile to centre the streaming window on before spawning: the settlement nearest the world's start
 * (interior only), or null if the world has none. The start itself can lie 1+ km from any settlement, in which
 * case the start window holds none; the host shifts the window here (streamer.update) before asking for tiles.
 */
export function spawnAnchor(world: MacroWorld, start: { x: number; y: number }): { x: number; y: number } | null {
  let best: { x: number; y: number } | null = null;
  let bd = Infinity;
  for (const n of world.nodes) {
    const d = Math.hypot(n.x - start.x, n.y - start.y);
    if (d < bd) { bd = d; best = { x: n.x, y: n.y }; }
  }
  return best;
}

const RANGE: Record<Difficulty, [number, number]> = { easy: [-8, 6], normal: [40, 120], hard: [150, 300] };

/**
 * Window-local tile for a fresh spawn. easy: at the edge of the nearest settlement of the window (on its road, within
 * -8..+6 tiles of its radius); normal: on a road edge 40-120 tiles from a settlement; hard: 150-300 tiles from any
 * settlement, off roads. Passable land inside the window's middle half. `salt` varies the pick. Null if the window
 * has no settlement.
 */
export function freshSpawnTile(ctx: SpawnContext, difficulty: Difficulty, salt = 0): { tileX: number; tileY: number } | null {
  const nodes = windowNodes(ctx);
  if (nodes.length === 0) return null;
  const rng = makeRng(mixSeed(ctx.world.spec.seed, salt, 0x5a17, difficulty.length));
  const [lo, hi] = RANGE[difficulty];
  const good = (tx: number, ty: number, onRoad: boolean): boolean => {
    if (!inMiddle(tx, ty) || !open(ctx, tx, ty)) return false;
    if (difficulty === 'hard' && ROADS.has(tileAt(ctx, tx, ty))) return false;
    if (onRoad && !ROADS.has(tileAt(ctx, tx, ty)) && difficulty !== 'easy') return false;
    const d = edgeDistance(ctx, nodes, tx, ty);
    return d >= lo && d <= hi;
  };
  const pickFrom = (list: Array<{ x: number; y: number }>): { tileX: number; tileY: number } | null =>
    list.length === 0 ? null : (() => { const c = list[rng.int(list.length)]; return { tileX: c.x, tileY: c.y }; })();

  if (difficulty === 'hard') {
    for (let i = 0; i < 4000; i++) {
      const tx = MID_LO + rng.int(MID_HI - MID_LO), ty = MID_LO + rng.int(MID_HI - MID_LO);
      if (good(tx, ty, false)) return { tileX: tx, tileY: ty };
    }
    return null;
  }

  if (difficulty === 'easy') {
    // Nearest settlement to the window centre first, then the next ones, along its own roads.
    const c = WINDOW / 2;
    const order = [...nodes].sort(
      (a, b) => Math.hypot(a.wx - ctx.originX - c, a.wy - ctx.originY - c) - Math.hypot(b.wx - ctx.originX - c, b.wy - ctx.originY - c),
    );
    for (const n of order.slice(0, 8)) {
      const found = pickFrom(roadTiles(ctx, n.id).filter((t) => good(t.x, t.y, true) && Math.abs(Math.hypot(t.x + ctx.originX - n.wx, t.y + ctx.originY - n.wy) - n.radius) <= 5));
      if (found) return found;
      // No usable road: a ring just outside its edge.
      for (let i = 0; i < 400; i++) {
        const a = rng.next() * Math.PI * 2, r = n.radius - 4 + rng.next() * 8;
        const tx = Math.round(n.wx - ctx.originX + Math.cos(a) * r), ty = Math.round(n.wy - ctx.originY + Math.sin(a) * r);
        if (good(tx, ty, false)) return { tileX: tx, tileY: ty };
      }
    }
    return null;
  }

  // normal: any road tile 40-120 tiles from a settlement edge.
  const found = pickFrom(roadTiles(ctx, null).filter((t) => good(t.x, t.y, true)));
  if (found) return found;
  for (let i = 0; i < 4000; i++) {
    const tx = MID_LO + rng.int(MID_HI - MID_LO), ty = MID_LO + rng.int(MID_HI - MID_LO);
    if (good(tx, ty, false)) return { tileX: tx, tileY: ty };
  }
  return null;
}

// ---- Importing -------------------------------------------------------------------------------------------------
interface Loadout { food: number; water: number; meds: number; gear: number; hunger: number; thirst: number; social: number; group: number }

function importGnome(ctx: SpawnContext, tileX: number, tileY: number, l: Loadout): number {
  const uid = ctx.kernel.takeUid();
  const rec = new Uint8Array(AGENT_REC_BYTES);
  const dv = new DataView(rec.buffer);
  const rng = makeRng(mixSeed(ctx.world.spec.seed, uid, ctx.tick, 0x9ea1));
  dv.setUint32(0, uid, true);
  dv.setFloat32(4, Math.fround(tileX + 0.5), true);
  dv.setFloat32(8, Math.fround(tileY + 0.5), true);
  dv.setInt16(20, tileX, true);
  dv.setInt16(22, tileY, true);
  dv.setUint16(24, l.group, true);
  dv.setUint16(26, rng.int(65536), true);
  dv.setUint16(28, MATURE_AGE + rng.int(200), true);
  dv.setInt16(30, -1, true);
  rec[32] = KIND_HUMAN;
  rec[33] = rng.int(4); // Scavenger, Builder, Guard, Trader
  rec[34] = 100;
  rec[35] = l.hunger;
  rec[36] = l.thirst;
  rec[37] = 100;
  rec[38] = l.food;
  rec[39] = l.water;
  rec[40] = l.gear;
  rec[41] = l.meds;
  rec[44] = l.social;
  rec[47] = 0; // infection
  rec[48] = rng.int(6);
  rec[51] = 255;
  rec[55] = 0; // gnome folk
  const n = ctx.kernel.importAgents(rec, 0, 0);
  return n === 1 ? uid : -1;
}

/** Imports one human gnome at the tile, returns its uid, or -1. Little: food 2, water 2, meds 0 (hard) / 1, gear 0-1. */
export function spawnFresh(ctx: SpawnContext, tileX: number, tileY: number, difficulty: Difficulty): number {
  const hard = difficulty === 'hard';
  return importGnome(ctx, tileX, tileY, {
    food: 2, water: 2, meds: hard ? 0 : 1, gear: hard ? 0 : (hash32(tileX * 31 + tileY) & 1),
    hunger: hard ? 70 : 90, thirst: hard ? 70 : 90, social: 0, group: NO_GROUP,
  });
}

// ---- Taking over -----------------------------------------------------------------------------------------------
export interface TakeOverCandidate {
  uid: number; name: string; tileX: number; tileY: number; distM: number;
  hp: number; hunger: number; thirst: number; infection: number;
  /** -1 none. */
  faction: number; rank: number; food: number; water: number; meds: number; gear: number; note: string;
}

function noteFor(c: Omit<TakeOverCandidate, 'note'>): string {
  if (c.infection > 0) return 'bitten';
  if (c.hp < 35) return 'on their last legs';
  if (c.rank >= 4) return 'leads a faction';
  if (c.hunger < 30 || c.thirst < 30) return 'starving and parched';
  if (c.meds >= 2) return 'carries medicine';
  if (c.faction >= 0) return 'belongs to a faction';
  if (c.hunger > 80 && c.thirst > 80 && c.hp > 80) return 'well fed';
  return 'drifting about';
}

/** Living ctrl-0 gnome-folk humans of the window, nearest first to (fromTileX, fromTileY), at most `max` (default 12). */
export function listTakeOverCandidates(ctx: SpawnContext, fromTileX: number, fromTileY: number, max = 12): TakeOverCandidate[] {
  const v = ctx.views;
  const n = Math.min(ctx.activeAgents, v.agUid.length);
  const found: TakeOverCandidate[] = [];
  for (let i = 0; i < n; i++) {
    if (v.agKind[i] !== KIND_HUMAN || v.agHp[i] === 0 || v.ctrl[i] !== 0 || v.folk[i] !== 0) continue;
    const tileX = Math.floor(v.agX[i]), tileY = Math.floor(v.agY[i]);
    const uid = v.agUid[i];
    const base = {
      uid, name: gnomeName(uid), tileX, tileY,
      distM: Math.hypot(v.agX[i] - fromTileX - 0.5, v.agY[i] - fromTileY - 0.5) * TILE_M,
      hp: v.agHp[i], hunger: v.agHunger[i], thirst: v.agThirst[i], infection: v.agInfection[i],
      faction: v.agSocial[i] === SOC_SOCIETY && v.agGroup[i] !== NO_GROUP ? v.agGroup[i] : -1,
      rank: v.rank[i], food: v.agInvFood[i], water: v.agInvWater[i], meds: v.agInvMeds[i], gear: v.agInvGear[i],
    };
    found.push({ ...base, note: noteFor(base) });
  }
  found.sort((a, b) => a.distM - b.distM || a.uid - b.uid);
  return found.slice(0, Math.max(0, max));
}

/** Becomes that gnome: sets ctrl 2 and nothing else. Throws for a goblin, a dead or ctrl != 0 agent. */
export function takeOver(views: KernelViews, uid: number): void {
  const slot = playerSlot(views, uid);
  if (slot < 0) throw new Error(`takeOver: no agent ${uid}`);
  if (views.agKind[slot] !== KIND_HUMAN) throw new Error(`takeOver: agent ${uid} is not a gnome`);
  if (views.folk[slot] !== 0) throw new Error(`takeOver: agent ${uid} is a goblin`);
  if (views.agHp[slot] === 0) throw new Error(`takeOver: agent ${uid} is dead`);
  if (views.ctrl[slot] !== 0) throw new Error(`takeOver: agent ${uid} is already controlled`);
  bindPlayer(views, uid);
}

// ---- Kiln ------------------------------------------------------------------------------------------------------
const KILN_DEF = SITE_PACKS.findIndex((p) => p.id === 'kiln');

/** The window-local centre of the window's Kiln, if one stands in it, with the base slot owned by `faction` (or -1 for any). */
function kilnBase(ctx: SpawnContext, faction: number): { x: number; y: number } | null {
  if (KILN_DEF < 0) return null;
  const site = ctx.world.sites?.find((s) => s.id === 'kiln');
  if (!site) return null;
  const x = site.tileX - ctx.originX, y = site.tileY - ctx.originY;
  if (x < 0 || y < 0 || x >= WINDOW || y >= WINDOW) return null;
  const v = ctx.views;
  for (let b = 0; b < v.baseSite.length; b++) {
    if (v.baseSite[b] !== KILN_DEF + 1 || v.baseKind[b] !== BASE_KIND_SITE) continue;
    const raw = v.baseOwner[b];
    const owner = raw <= -2 ? -2 - raw : -1; // sites hold -(faction + 2)
    if (owner === faction) return { x, y };
  }
  return null;
}

/** Is there a Kiln site base owned by `faction` in the window? */
export function kilnSpawnAvailable(ctx: SpawnContext, faction: number): boolean {
  return faction >= 0 && kilnBase(ctx, faction) !== null;
}

/** Imports a gnome at the Kiln owned by `faction` (next to its base tile), member of that faction, returns uid or -1. */
export function spawnAtKiln(ctx: SpawnContext, faction: number, difficulty: Difficulty): number {
  const k = kilnBase(ctx, faction);
  if (!k) return -1;
  const rng = makeRng(mixSeed(ctx.world.spec.seed, faction, ctx.tick, 0x4b11));
  const a0 = rng.next() * Math.PI * 2;
  let spot: { x: number; y: number } | null = null;
  for (let r = 3; r <= 60 && !spot; r += 3) {
    for (let i = 0; i < 16 && !spot; i++) {
      const a = a0 + (i * Math.PI * 2) / 16;
      const tx = Math.round(k.x + Math.cos(a) * r), ty = Math.round(k.y + Math.sin(a) * r);
      if (open(ctx, tx, ty)) spot = { x: tx, y: ty };
    }
  }
  if (!spot) return -1;
  const hard = difficulty === 'hard';
  return importGnome(ctx, spot.x, spot.y, {
    food: 2, water: 2, meds: hard ? 0 : 1, gear: hard ? 0 : 1,
    hunger: hard ? 70 : 90, thirst: hard ? 70 : 90, social: SOC_SOCIETY, group: faction,
  });
}
