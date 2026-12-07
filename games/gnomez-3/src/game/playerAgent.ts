// The player's kernel agent (ctrl 2): pose written each tick, needs read back. E1 stub; E5.5 fills it.
import type { KernelViews } from '../sim/kernelStream';
import type { PlayerState } from './types';

export interface Needs { hp: number; hunger: number; thirst: number; energy: number; infection: number; serum: number }

export function bindPlayer(views: KernelViews, uid: number): void {
  void views; void uid;
  throw new Error('bindPlayer: not implemented (E5.5)');
}

export function writePlayer(views: KernelViews, p: PlayerState, originX: number, originY: number): void {
  void views; void p; void originX; void originY;
  throw new Error('writePlayer: not implemented (E5.5)');
}

export function readNeeds(views: KernelViews, uid: number): Needs {
  void views; void uid;
  throw new Error('readNeeds: not implemented (E5.5)');
}
