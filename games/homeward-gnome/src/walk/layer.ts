// The one procedural layer that owns locomotion (walk-and-animation.md "The layer").
import { createProceduralLayer, type ProceduralLayer } from '@lawn/procedural';
import type { WalkSignals } from './signals';
import { solveGait } from './gait';
import { solveUpper } from './upper';
import { solveSpecial } from './special';

export type Part = 'legL' | 'legR' | 'armL' | 'armR' | 'body';
export const PARTS: readonly Part[] = ['legL', 'legR', 'armL', 'armR', 'body'];
export interface CarryWalk { layer: ProceduralLayer<Part, WalkSignals>; state: Record<string, number> }

export function createCarryWalk(): CarryWalk {
  const state: Record<string, number> = {};
  const layer = createProceduralLayer<Part, WalkSignals>({
    id: 'carry-walk',
    parts: PARTS,
    update(dt, s) {
      const g = solveGait(dt, s, state);
      const u = solveUpper(dt, s, state, g);
      return solveSpecial(dt, s, state, g, u);
    },
  });
  return { layer, state };
}
