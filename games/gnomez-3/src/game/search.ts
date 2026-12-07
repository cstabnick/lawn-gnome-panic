// Searching containers by room kind against the tile loot planes. E1 stub; E6.2 fills it.
import type { KernelViews } from '../sim/kernelStream';
import type { ItemId } from './inventory';

export function searchAt(views: KernelViews, tileX: number, tileY: number, room: string | null): Partial<Record<ItemId, number>> {
  void views; void tileX; void tileY; void room;
  throw new Error('searchAt: not implemented (E6.2)');
}
