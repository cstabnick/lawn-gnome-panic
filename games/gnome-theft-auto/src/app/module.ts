// GameModule (epic 4 wave C, docs/roadmaps/gta-refactor-review.md 4.1): a per-frame participant registered once, in order.
// The frame walks a phase where it used to call each update by hand; modules within a phase run in registration order, so
// the first migration registers them in exactly the order the hand-written list had (appWiring.test.ts checks it).
import type { InputState, Player, Vehicle } from '../types';

/** What a module sees each frame (app.ts frameBody builds one per frame, after the player moved). */
export interface Frame {
  dt: number;
  /** The frame's rAF time (ms). */
  now: number;
  /** The simulation position (the interior's door or the shop stage's home while there; else the player). */
  x: number;
  y: number;
  z: number;
  player: Player;
  /** The vehicle the player is in and not falling out of (app.ts `v`), or null. */
  vehicle: Vehicle | null;
  /** Input after holds (what moves the gnome). */
  input: InputState;
  /** Raw input before holds (golf, the court and the skateboard read it themselves). */
  rawInput: InputState;
}

/** Today's section() marks that host registered modules. */
export const PHASES = ['activities', 'world-life'] as const;
export type Phase = (typeof PHASES)[number];

export interface GameModule {
  id: string;
  phase: Phase;
  update?(f: Frame): void;
}

export interface Registry {
  register(m: GameModule): void;
  /** Every module of `phase`, in registration order. */
  run(phase: Phase, f: Frame): void;
  list(phase?: Phase): readonly GameModule[];
}

export function createRegistry(): Registry {
  const mods: GameModule[] = [];
  const byPhase = new Map<Phase, GameModule[]>(PHASES.map((p) => [p, []]));
  return {
    register(m) {
      if (mods.some((o) => o.id === m.id)) throw new Error(`GameModule ${m.id} registered twice`);
      const list = byPhase.get(m.phase);
      if (!list) throw new Error(`GameModule ${m.id}: unknown phase ${m.phase}`);
      mods.push(m);
      list.push(m);
    },
    run(phase, f) {
      for (const m of byPhase.get(phase) ?? []) m.update?.(f);
    },
    list(phase) {
      return phase ? (byPhase.get(phase) ?? []) : mods;
    },
  };
}
