// Piece decks, wear, tipping, repair and salvage. Stub until R12 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { Piece, Sim, Terrain, Vec3, WorldState } from '../types';

export function pieceDeckAt(_pieces: Piece[], _x: number, _z: number, _creekLevel: number): { y: number; piece: Piece } | null {
  return null;
}
export function wearOnUse(_p: Piece, _r: number): void {}
export function wearStage(_p: Piece): 0 | 1 | 2 { return 0; }
export function isBroken(_p: Piece): boolean { return false; }
export function weatherDay(_world: WorldState, _rainyDay: boolean): void {}
export function tipPiece(_world: WorldState, _id: string, _by: 'me' | 'npc'): boolean { return false; }
export function nearestPiece(
  _pieces: Piece[], _x: number, _z: number, _r: number, _f?: (p: Piece) => boolean,
): Piece | null { return null; }
export function repairPiece(_sim: Sim, _id: string): boolean { return false; }
export function salvagePiece(_sim: Sim, _t: Terrain, _id: string): boolean { return false; }
export function newPieceId(sim: Sim): string { return 'p' + sim.t; }
export function piecePath(p: Piece): Vec3[] { return [p.a]; }
