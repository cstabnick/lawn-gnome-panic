import type { Pose, Signals } from './types';

export interface ProceduralSpec<P extends string = string, S extends Signals = Signals> {
  id: string;
  /** The parts the layer drives (the others keep what the rig's own update gave them). */
  parts: readonly P[];
  /** The pose returned when the world gives no signals. Default {}. */
  rest?: Pose<P>;
  /** Solve the pose at full weight. `state` is a per-layer object kept between frames (springs, clocks). */
  update(dt: number, signals: S, state: Record<string, number>): Pose<P>;
}

export interface ProceduralLayer<P extends string = string, S extends Signals = Signals> {
  readonly id: string;
  readonly parts: readonly P[];
  readonly rest: Pose<P>;
  /** With null or undefined signals: a copy of the rest pose, state untouched. */
  update(dt: number, signals?: S | null): Pose<P>;
}

export function createProceduralLayer<P extends string = string, S extends Signals = Signals>(
  spec: ProceduralSpec<P, S>,
): ProceduralLayer<P, S> {
  const state: Record<string, number> = {};
  const rest = spec.rest ?? {};
  return {
    id: spec.id,
    parts: spec.parts,
    rest,
    update(dt, signals) {
      if (!signals) return { ...rest };
      return spec.update(dt, signals, state);
    },
  };
}
