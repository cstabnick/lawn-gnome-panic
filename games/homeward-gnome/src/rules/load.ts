// Hod loading: slots, mass, centre of mass. Stub until R1 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { HodSlotId, HodSlots, ItemStack } from '../types';
import { GNOME_COM } from '../config';

export function emptyHod(): HodSlots {
  return { low: null, mid: null, high: null, hookL: null, hookR: null, hands: null };
}
export function stackMass(_s: ItemStack | null): number { return 0; }
export function hodMass(_h: HodSlots, _oilcloth?: boolean): number { return 0; }
export function loadRatio(_h: HodSlots, _oilcloth?: boolean): number { return 0; }
export function allStacks(_h: HodSlots): ItemStack[] { return []; }
export function canPut(_h: HodSlots, _slot: HodSlotId, _s: ItemStack): string | null { return null; }
export function putItem(_h: HodSlots, _slot: HodSlotId, _s: ItemStack): boolean { return false; }
export function putFirstFit(_h: HodSlots, _s: ItemStack): boolean { return false; }
export function takeItem(_h: HodSlots, _slot: HodSlotId, _count?: number): ItemStack | null { return null; }
export function autoPack(items: ItemStack[]): { hod: HodSlots; left: ItemStack[]; reason: string | null } {
  return { hod: emptyHod(), left: items, reason: null };
}
export function centreOfMass(_h: HodSlots, _oilcloth?: boolean): { side: number; height: number; fore: number } {
  return { side: 0, height: GNOME_COM, fore: 0 };
}
export function stackHeight(_h: HodSlots): number { return 0; }
export function loadFactor(_r: number): number { return 1; }
