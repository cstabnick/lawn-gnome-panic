// Piece decks, wear, tipping, repair and salvage (mechanics §6: Wear, Hat-tips).
import {
  HOD_SLOT_IDS, type HodSlotId, type HodSlots, type ItemKind, type ItemStack, type Piece, type PieceKind, type Sim,
  type Terrain, type Vec3, type WorldState,
} from '../types';
import {
  PIECES, PRICES, REPAIR_FRAC, SALVAGE_FRAC, TIP_WELL_LOVED, WEAR_USE0, WEAR_USE_R,
} from '../config';
import { putFirstFit, takeItem } from './load';
import { dropLoose } from './fall';
import { rand } from './rng';

// Local tuning (not in config.ts): deck half widths, height lifts over the a->b line, stone layout.
const DECK_HALF: Partial<Record<PieceKind, number>> = { plank: 0.18, plankBridge: 0.5, ropeBridge: 0.35, path: 0.6 };
const DECK_LIFT: Partial<Record<PieceKind, number>> = { plank: 0.05, plankBridge: 0.12, path: 0.03 };
const ROPE_SAG = 0.06;
const STONE_T = [1 / 6, 1 / 2, 5 / 6];
const STONE_R = 0.45;
const PATH_POINTS = 9;

function spanLen(p: Piece): number {
  if (!p.b) return 0;
  return Math.hypot(p.b[0] - p.a[0], p.b[2] - p.a[2]);
}

/** Height of the deck at parameter t along a->b (ropeBridge sags in the middle). */
function deckY(p: Piece, t: number, len: number): number {
  const a = p.a;
  const b = p.b as Vec3;
  const base = a[1] + (b[1] - a[1]) * t;
  if (p.kind === 'ropeBridge') return base - ROPE_SAG * len * 4 * t * (1 - t);
  return base + (DECK_LIFT[p.kind] ?? 0);
}

export function pieceDeckAt(pieces: Piece[], x: number, z: number, _creekLevel: number): { y: number; piece: Piece } | null {
  let best: { y: number; piece: Piece } | null = null;
  for (const p of pieces) {
    if (!p.b || isBroken(p)) continue;
    const len = spanLen(p);
    if (p.kind === 'stones') {
      for (const st of STONE_T) {
        const cx = p.a[0] + (p.b[0] - p.a[0]) * st;
        const cz = p.a[2] + (p.b[2] - p.a[2]) * st;
        if (Math.hypot(x - cx, z - cz) > STONE_R) continue;
        const y = p.a[1] + (p.b[1] - p.a[1]) * st;
        if (!best || y > best.y) best = { y, piece: p };
      }
      continue;
    }
    const half = DECK_HALF[p.kind];
    if (half === undefined || len < 1e-6) continue;
    const dx = p.b[0] - p.a[0];
    const dz = p.b[2] - p.a[2];
    const t = ((x - p.a[0]) * dx + (z - p.a[2]) * dz) / (len * len);
    if (t < 0 || t > 1) continue;
    const px = p.a[0] + dx * t - x;
    const pz = p.a[2] + dz * t - z;
    if (px * px + pz * pz > half * half) continue;
    const y = deckY(p, t, len);
    if (!best || y > best.y) best = { y, piece: p };
  }
  return best;
}

export function wearOnUse(p: Piece, r: number): void {
  p.wear = Math.max(0, p.wear - (WEAR_USE0 + WEAR_USE_R * r));
}

export function wearStage(p: Piece): 0 | 1 | 2 {
  if (isBroken(p)) return 2;
  return p.wear <= PIECES[p.kind].wear * 0.5 ? 1 : 0;
}

export function isBroken(p: Piece): boolean {
  return p.wear <= 0;
}

export function weatherDay(world: WorldState, rainyDay: boolean): void {
  for (const p of world.pieces) {
    const well = p.tips >= TIP_WELL_LOVED ? 0.5 : 1;
    const loss = PIECES[p.kind].weathering * (rainyDay ? 2 : 1) * well;
    p.wear = Math.max(0, p.wear - loss);
  }
}

export function tipPiece(world: WorldState, id: string, by: 'me' | 'npc'): boolean {
  const p = world.pieces.find((q) => q.id === id);
  if (!p) return false;
  if (by === 'me') {
    if (p.tippedDay === world.day) return false;
    p.tippedDay = world.day;
  } else {
    if (p.npcTippedDay === world.day) return false;
    p.npcTippedDay = world.day;
    if (p.origin === 'mine') world.stats.tipsGot++;
  }
  p.tips++;
  return true;
}

/** Distance from (x, z) to the piece's a->b segment (to a when the piece has no far end). */
function distToPiece(p: Piece, x: number, z: number): number {
  if (!p.b) return Math.hypot(p.a[0] - x, p.a[2] - z);
  const dx = p.b[0] - p.a[0];
  const dz = p.b[2] - p.a[2];
  const len2 = dx * dx + dz * dz;
  const t = len2 < 1e-9 ? 0 : Math.min(1, Math.max(0, ((x - p.a[0]) * dx + (z - p.a[2]) * dz) / len2));
  return Math.hypot(p.a[0] + dx * t - x, p.a[2] + dz * t - z);
}

export function nearestPiece(
  pieces: Piece[], x: number, z: number, r: number, f?: (p: Piece) => boolean,
): Piece | null {
  let best: Piece | null = null;
  let bestD = Infinity;
  for (const p of pieces) {
    if (f && !f(p)) continue;
    const d = distToPiece(p, x, z);
    if (d <= r && d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

export function piecePath(p: Piece): Vec3[] {
  if (!p.b) return [p.a];
  const len = spanLen(p);
  const out: Vec3[] = [];
  for (let i = 0; i < PATH_POINTS; i++) {
    const t = i / (PATH_POINTS - 1);
    let y = p.a[1] + (p.b[1] - p.a[1]) * t;
    if (p.kind === 'ropeBridge') y -= ROPE_SAG * len * 4 * t * (1 - t);
    out.push([p.a[0] + (p.b[0] - p.a[0]) * t, y, p.a[2] + (p.b[2] - p.a[2]) * t]);
  }
  return out;
}

/** The cheapest cost material of a piece kind, by price per unit (PRICES). */
function cheapestCost(kind: PieceKind): ItemKind | null {
  let best: ItemKind | null = null;
  let bestUnit = Infinity;
  for (const k of Object.keys(PIECES[kind].cost) as ItemKind[]) {
    const pr = PRICES[k];
    if (!pr) continue;
    const unit = pr.price / pr.count;
    if (unit < bestUnit) {
      best = k;
      bestUnit = unit;
    }
  }
  return best;
}

function hodSlotOf(hod: HodSlots, kind: ItemKind): HodSlotId | null {
  for (const s of HOD_SLOT_IDS) {
    const st = hod[s];
    if (st && st.kind === kind && st.count > 0) return s;
  }
  return null;
}

export function repairPiece(sim: Sim, id: string): boolean {
  const p = sim.world.pieces.find((q) => q.id === id);
  if (!p) return false;
  const max = PIECES[p.kind].wear;
  if (p.wear >= max) return false;
  const mat = cheapestCost(p.kind);
  if (!mat) return false;
  const hod = sim.carrier.hod;
  const slot = hodSlotOf(hod, mat);
  if (!slot || !takeItem(hod, slot, 1)) return false;
  p.wear = Math.min(max, p.wear + max * REPAIR_FRAC);
  return true;
}

export function salvagePiece(sim: Sim, t: Terrain, id: string): boolean {
  const i = sim.world.pieces.findIndex((q) => q.id === id);
  if (i < 0) return false;
  const p = sim.world.pieces[i];
  if (!isBroken(p)) return false;
  const mid: Vec3 = p.b
    ? [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, (p.a[2] + p.b[2]) / 2]
    : [...p.a] as Vec3;
  const groundY = t.heightAt(mid[0], mid[2]);
  Object.entries(PIECES[p.kind].cost).forEach(([kind, count], n) => {
    const give = Math.max(n === 0 ? 1 : 0, Math.floor((count ?? 0) * SALVAGE_FRAC));
    if (give <= 0) return;
    const stack: ItemStack = { kind: kind as ItemKind, count: give, condition: 1, soak: 0 };
    if (!putFirstFit(sim.carrier.hod, stack)) dropLoose(sim, stack, mid[0], mid[2], groundY);
  });
  sim.world.pieces.splice(i, 1);
  return true;
}

export function newPieceId(sim: Sim): string {
  let s = 'p';
  for (let i = 0; i < 8; i++) s += Math.floor(rand(sim) * 36).toString(36);
  return s;
}
