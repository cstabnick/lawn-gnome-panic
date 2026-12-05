// Falls, spilled cargo and loose items. Stub until R7 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { CarrierState, HodSlotId, ItemStack, LooseItem, Sim, Terrain } from '../types';

export function spillSlots(_fromHeight: number): HodSlotId[] { return []; }
export function startFall(_sim: Sim, _t: Terrain, _fromHeight: number): number { return 0; }
export function fallIntoWater(_sim: Sim, _t: Terrain): number { return 0; }
export function stepFallModes(c: CarrierState, _dt: number): void { c.mode = 'walk'; }
export function stepLoose(_sim: Sim, _t: Terrain, _dt: number): void {}
export function looseNear(_sim: Sim, _x: number, _z: number, _r: number): LooseItem | null { return null; }
export function pickUpLoose(_sim: Sim, _id: string): boolean { return false; }
export function dropLoose(_sim: Sim, _s: ItemStack, _x: number, _z: number, _y: number): void {}
