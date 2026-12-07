// Capsule vs building boxes and blocked tiles (deep water, Fence, walls). E1 stub; E5.3 fills it.
import type { Box } from '../view/buildings';
import type { PlayerState } from './types';

export function resolve(p: PlayerState, boxes: Box[], tileBlocked: (tx: number, ty: number) => boolean): void {
  void p; void boxes; void tileBlocked;
}
