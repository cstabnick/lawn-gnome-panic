// Building pieces: costs, ghost placement and the build timer. Stub until R11 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { HodSlots, InputState, ItemKind, Ghost, Piece, PieceKind, Sim, Terrain } from '../types';
import { PIECES } from '../config';
import type { Bus } from '../events';
import { zoneAt } from '../world/locations';
import { newPieceId } from './pieces';

export function costOf(kind: PieceKind, _h: HodSlots): Partial<Record<ItemKind, number>> { return PIECES[kind].cost; }
export function missingFor(_kind: PieceKind, _h: HodSlots): string | null { return null; }
export function payCost(_h: HodSlots, _cost: Partial<Record<ItemKind, number>>): boolean { return true; }
export function makePiece(sim: Sim, kind: PieceKind, g: Ghost): Piece {
  return {
    id: newPieceId(sim), kind, loc: zoneAt(g.a[0], g.a[2]), a: g.a, b: g.b, rot: g.rot,
    wear: PIECES[kind].wear, builtDay: sim.world.day, by: sim.me, origin: 'mine', tips: 0,
  };
}
export function stepBuild(_sim: Sim, _t: Terrain, _input: InputState, _dt: number, _bus: Bus): void {}
