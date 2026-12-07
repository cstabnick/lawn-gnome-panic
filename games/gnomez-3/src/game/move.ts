// Weighted on-foot movement (pure). E1 stub; E5.2 fills it from MOVE in src/config.ts.
import type { InputFrame, PlayerState } from './types';

export function stepMove(
  p: PlayerState,
  input: InputFrame,
  dt: number,
  ground: { heightAt(x: number, z: number): number; slopeAt(x: number, z: number): number },
): void {
  void p; void input; void dt; void ground;
}
