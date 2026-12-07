// Melee and shots against kernel agents; noise into the scent plane. E1 stub; E6.3 fills it.
import type { KernelViews } from '../sim/kernelStream';

export function attack(
  views: KernelViews,
  attackerUid: number,
  targetUid: number,
  weapon: 'fist' | 'tool' | 'gun',
): { hit: boolean; noise: number } {
  void views; void attackerUid; void targetUid; void weapon;
  throw new Error('attack: not implemented (E6.3)');
}
