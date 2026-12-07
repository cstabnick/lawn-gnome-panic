// Faction politics, host-side, every in-game hour: ranks from standing, approval, succession, Reckonings, coups,
// breakaways. E1 stub; E2 (politics issue) fills it. The state and event shapes are the contract.
import type { KernelViews } from '../sim/kernelStream';
import type { FactionPolicy } from '../game/types';

export interface PoliticsState {
  officers: Record<number, { recruit?: number; base?: number; trade?: number; squad?: number }>;
  officerSince: Record<number, number>;
  lowApprovalSince: Record<number, number>;
  pledges: Record<number, Partial<FactionPolicy>>;
}

export type PoliticsEvent = {
  kind: 'succession' | 'reckoning-called' | 'reckoning-won' | 'coup' | 'breakaway' | 'appointed' | 'rank';
  faction: number;
  uid: number;
  other?: number;
};

export function createPoliticsState(): PoliticsState {
  return { officers: {}, officerSince: {}, lowApprovalSince: {}, pledges: {} };
}

export function stepPolitics(views: KernelViews, tick: number, state: PoliticsState): PoliticsEvent[] {
  void views; void tick; void state;
  return [];
}
