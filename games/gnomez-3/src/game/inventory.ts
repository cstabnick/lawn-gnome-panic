// Carried items and their use against the kernel planes. E1 stub; E6.1 fills it.
import type { KernelViews } from '../sim/kernelStream';

export type ItemId = 'food' | 'water' | 'meds' | 'serum' | 'sourgrass' | 'torch' | 'candle' | 'black-dew' | 'mats' | 'gear';

export interface Inventory { items: Partial<Record<ItemId, number>> }

export function createInventory(): Inventory {
  return { items: {} };
}

export function use(inv: Inventory, item: ItemId, views: KernelViews, uid: number): boolean {
  void inv; void item; void views; void uid;
  throw new Error('use: not implemented (E6.1)');
}
