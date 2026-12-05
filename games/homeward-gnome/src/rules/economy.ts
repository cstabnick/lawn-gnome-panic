// Shops, prices and the Pothouse ration. Stub until R15 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { ItemKind, ItemStack, SettlementId, Sim, Terrain, WorldState } from '../types';

export function priceOf(_kind: ItemKind | 'oilcloth'): number { return 0; }
export function canBuy(_sim: Sim, _at: SettlementId, _kind: ItemKind | 'oilcloth', _acorns: number): string | null {
  return 'Closed';
}
export function buy(_sim: Sim, _kind: ItemKind | 'oilcloth'): boolean { return false; }
export function claimRation(_sim: Sim, _t: Terrain): ItemStack[] | null { return null; }
export function stallKinds(_world: WorldState, _at: SettlementId): (ItemKind | 'oilcloth')[] { return []; }
