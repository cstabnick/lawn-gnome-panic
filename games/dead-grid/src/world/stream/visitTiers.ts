// Visit bands for full tile-level simulation outside the camera window (degrades with distance).
// Near blocks are visited most often, far blocks least often. Pure integer math: same inputs, same output.
import { AWAKE_RANGE, TIER_MID_RANGE } from './summary';
import { CHUNK as CHUNK_SIZE, chunksPerSide, type WindowState } from './types';

export type VisitBand = 'near' | 'mid' | 'far';

/** Eight visit slots: 4 near, 2 mid, 2 far. Near blocks get half the slots, far blocks a quarter. */
export const VISIT_PATTERN: readonly VisitBand[] = ['near', 'mid', 'near', 'far', 'near', 'mid', 'near', 'far'];

/** Band for a block at Chebyshev distance `dist` (in chunks) from the window. Distance 0 is inside the window. */
export function visitBandOf(dist: number): VisitBand {
  if (dist <= AWAKE_RANGE) return 'near';
  if (dist <= TIER_MID_RANGE) return 'mid';
  return 'far';
}

/**
 * Every 2x2 block (origin chunk cx, cy) in `band`, row-major. A block is 2x2 chunks; its distance is the
 * Chebyshev distance from its nearest chunk to the window. Blocks that overlap the window are never listed.
 */
export function visitBlocks(regions: number, win: WindowState, band: VisitBand): Array<{ cx: number; cy: number }> {
  const side = chunksPerSide(regions);
  const wx0 = Math.floor(win.originX / CHUNK_SIZE);
  const wy0 = Math.floor(win.originY / CHUNK_SIZE);
  const out: Array<{ cx: number; cy: number }> = [];
  for (let cy = 0; cy + 1 < side; cy++) {
    // Block spans chunk rows cy..cy+1; the window spans wy0..wy0+1.
    const dy = Math.max(0, wy0 - (cy + 1), cy - (wy0 + 1));
    for (let cx = 0; cx + 1 < side; cx++) {
      const dx = Math.max(0, wx0 - (cx + 1), cx - (wx0 + 1));
      const dist = Math.max(dx, dy);
      if (dist === 0) continue;
      if (visitBandOf(dist) === band) out.push({ cx, cy });
    }
  }
  return out;
}
