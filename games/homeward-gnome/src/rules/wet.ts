// Wetness grid, sprinklers and soaking. Stub until R5 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { CarrierState, EnvState, Terrain, Vec2, WorldState } from '../types';
import { WET_D, WET_W } from '../config';

export function wetIndex(_x: number, _z: number): number { return -1; }
export function wetnessAt(_world: WorldState, _x: number, _z: number): number { return 0; }
export function sprinklerAt(_simT: number, _x: number, _z: number): { wet: number; push: Vec2 } {
  return { wet: 0, push: [0, 0] };
}
export function stepWetness(_world: WorldState, _env: EnvState, _t: Terrain, _simT: number, _dt: number): void {}
export function stepSoak(_c: CarrierState, _env: EnvState, _depth: number, _dt: number): void {}
export function emptyWetness(): number[] { return new Array<number>(WET_W * WET_D).fill(0); }
