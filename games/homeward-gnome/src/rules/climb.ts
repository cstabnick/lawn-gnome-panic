// Ladders, rope climbs, zips and hauling. Stub until R13 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { InputState, Piece, Sim, Terrain } from '../types';
import { ZIP_SPEED0 } from '../config';
import type { Bus } from '../events';

export function canClimb(_sim: Sim, _p: Piece): string | null { return 'Not yet'; }
export function startClimb(_sim: Sim, _p: Piece): boolean { return false; }
export function startZip(_sim: Sim, _p: Piece): boolean { return false; }
export function startHaul(_sim: Sim, _p: Piece): boolean { return false; }
export function stepClimb(sim: Sim, _t: Terrain, _input: InputState, _dt: number, _bus: Bus): void {
  sim.carrier.mode = 'walk';
}
export function zipSpeed(_r: number): number { return ZIP_SPEED0; }
