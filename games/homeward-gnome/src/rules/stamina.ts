// Stamina, weariness, chips and food. Stub until R3 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { CarrierState, Sim } from '../types';
import type { MoveResult } from './move';

export function staminaMax(c: CarrierState): number { return 100 - c.weariness; }
export function stepStamina(_sim: Sim, _m: MoveResult | null, _dt: number): void {}
export function addChip(c: CarrierState): void { c.chips++; }
export function eatFood(_c: CarrierState): boolean { return false; }
export function restCarrier(_c: CarrierState): void {}
