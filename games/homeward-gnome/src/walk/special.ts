// Special modes of the walk (stumble, brace, step-up, climb poses) layered over the gait. Stub until A4 (docs/roadmaps/homeward-gnome/E1-areas.md).
import type { Pose } from '@lawn/procedural';
import type { WalkSignals } from './signals';
import type { GaitOut } from './gait';
import type { UpperOut } from './upper';
import type { Part } from './layer';

export function solveSpecial(dt: number, s: WalkSignals, st: Record<string, number>, g: GaitOut, u: UpperOut): Pose<Part> {
  return { legL: g.legL, legR: g.legR, armL: u.armL, armR: u.armR, body: u.body, lift: g.lift };
}
