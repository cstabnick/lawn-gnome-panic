// Test-only: the CX1 allow-list. Things that look solid but are meant to be walked (or driven) through, or that may
// only be partly covered. Every entry says why. Keep it short: a new solid thing gets a collider, not a line here.
// Prefabs that are never solid are in solidProps.ts WALK_THROUGH (the world build skips them too); spots kept clear for
// stages, cutscenes and quests are in solidProps.ts KEEP_CLEAR. Used by collisionCoverage.test.ts.
import { KEEP_CLEAR } from '../solidProps';
import type { Solid } from './collisionAudit';

/** A solid counts as covered when at least this fraction of its footprint samples are stopped by a collider. */
export const COVERED_AT = 0.6;

interface Allow {
  /** Prefab ids (exact). */
  prefab?: readonly string[];
  /** Matched against `${owner}/${path}/${id}`. */
  path?: RegExp;
  /** Only allowed when its coverage is at least this (a partial collider on purpose); default 0 (no collider at all). */
  minCov?: number;
  why: string;
}

export const ALLOW: readonly Allow[] = [
  {
    prefab: ['snow-pine', 'giant-oak', 'broadleaf-tree', 'cone-pine', 'palm-tree', 'euro-plane-tree', 'pear-tree', 'croft-apple-tree'],
    minCov: 0.3,
    why: 'trees: the trunk is solid, the low skirt of branches and the root flare are brushed past',
  },
];

/** The reason a solid may be walked through (or left partly covered), or null. */
export function allowedThrough(s: Solid, cov: number): string | null {
  for (const k of KEEP_CLEAR) {
    if (Math.hypot(s.cx - k.x, s.cz - k.z) < k.r + Math.max(s.w, s.d) / 2) return `kept clear: ${k.why}`;
  }
  if (s.holdsPlant) return 'holds a mowable plant (flora THE GUARD: no collider over a plant)';
  for (const a of ALLOW) {
    if (cov < (a.minCov ?? 0)) continue;
    if (a.prefab && s.kind === 'prefab' && a.prefab.includes(s.id)) return a.why;
    if (a.path && a.path.test(`${s.owner}/${s.path}/${s.id}`)) return a.why;
  }
  return null;
}
