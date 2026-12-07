// Near tier: kernel agents within NEAR.radiusM of a player are steered by the host at 30 Hz (ctrl 1). E1 stub; E5.4 fills it.
import type { KernelViews } from '../sim/kernelStream';
import type { AgentSnap, PlayerState } from '../game/types';

export function createNearTier(): {
  step(dt: number, players: PlayerState[], views: KernelViews, originX: number, originY: number): AgentSnap[];
  flush(views: KernelViews): void;
} {
  return { step: () => [], flush() {} };
}
