// A tiny typed event bus. The slice notes' names are final; the ones marked "added" are extra and owned as noted.
import type { DayPhase, GnomeId, Grade, GroundType, JobId, Piece, SettlementId, Spell } from './types';

export interface DeliveryReport {
  jobId: JobId; grade: Grade; condition: number; soakMax: number; ms: number;
  acorns: number; trust: number; delivered: number; expected: number; late: boolean; lostReturn: boolean;
}
export interface GameEvents {
  delivered: DeliveryReport;
  fell: { fromHeight: number; spilled: number };
  stumbled: Record<string, never>;
  chipped: { chips: number };
  built: { piece: Piece };
  pieceUsed: { pieceId: string; by: 'me' | 'npc' };
  tipped: { pieceId: string; by: 'me' | 'npc' };
  zipArrived: { mass: number };
  rested: { day: number };
  dayPhase: { phase: DayPhase };
  weather: { spell: Spell };
  jobTaken: { jobId: JobId };
  // added
  footstep: { foot: 0 | 1; ground: GroundType; load: number; speed: number; x: number; y: number; z: number }; // view/carrier.ts
  gustWarn: { strength: number };                         // rules/world.ts, 1 s before a gust
  say: { who: GnomeId; key: string };                     // a line key in data/lines.ts (rules/interact.ts, rules/story.ts)
  openPanel: { panel: 'jobs' | 'stall'; at: SettlementId }; // rules/interact.ts
  pickedUp: { stack: number };                            // rules/interact.ts (count picked up)
  splash: { x: number; z: number; size: number };         // rules/world.ts
  hammer: { on: boolean };                                // rules/build.ts: a build started (true) or ended (false)
}
export type EventName = keyof GameEvents;
export interface Bus {
  on<K extends EventName>(name: K, fn: (p: GameEvents[K]) => void): () => void;
  emit<K extends EventName>(name: K, p: GameEvents[K]): void;
}

export function createBus(): Bus {
  const subs = new Map<EventName, Set<(p: unknown) => void>>();
  return {
    on(name, fn) {
      let set = subs.get(name);
      if (!set) subs.set(name, (set = new Set()));
      set.add(fn as (p: unknown) => void);
      return () => set!.delete(fn as (p: unknown) => void);
    },
    emit(name, p) {
      for (const fn of subs.get(name) ?? []) fn(p);
    },
  };
}
