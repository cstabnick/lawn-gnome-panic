// The JS paint rules, in the order terrainPaint.ts runs them (after the kernel and the rock rule, before the feather).
// One file per area; each owns its own cells. Contract: types.ts.
import { coastPaintRule } from './coast';
import { eastPaintRule } from './east';
import { northPaintRule } from './north';
import type { PaintRule } from './types';
import { westPaintRule } from './west';

export const PAINT_RULES: readonly PaintRule[] = [eastPaintRule, northPaintRule, coastPaintRule, westPaintRule];
export { GROUND_BLEND, OVERLAY_SOLID, type PaintGrids, type PaintRule } from './types';
