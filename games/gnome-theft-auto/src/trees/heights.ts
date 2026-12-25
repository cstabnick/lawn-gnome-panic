// Tree height variation per region (W4-18). Every tree the biome scatter places goes through `variedTreeScale`: its drawn
// scale is multiplied by a factor from its region's range, picked by a position hash (no random numbers are drawn, so
// tree placement and every later scatter stay exactly where they were), then clamped so the tree is no taller than the
// region's cap. All ranges and caps live in TREE_HEIGHTS below.
import type { RegionId } from '../worldBuild/levels';

export interface TreeHeightRule {
  /** Height factor range applied to the scale the scatter drew (log-uniform between them: sapling to old giant). */
  lo: number;
  hi: number;
  /** Tallest a tree of this region may be, in metres. */
  cap: number;
}

/** No tree anywhere is taller than this, so tree height never breaks the world's sightlines. */
export const TREE_HARD_CAP = 25;

export const TREE_HEIGHTS: Record<RegionId, TreeHeightRule> = {
  // Wide: saplings to giant old trees.
  'mossy-wood': { lo: 0.4, hi: 1.8, cap: 24 },
  'the-unmown': { lo: 0.4, hi: 1.8, cap: 6 },
  // Orchard: a narrower, even stand (still young to mature).
  'cloverfield-farms': { lo: 0.5, hi: 1.9, cap: 2.2 },
  // Scrub and a few tall palms.
  'dust-flats': { lo: 0.45, hi: 1.8, cap: 1.6 },
  // Stunted pines.
  'north-highlands': { lo: 0.4, hi: 1.2, cap: 10 },
  'frostbite-fells': { lo: 0.5, hi: 1.6, cap: 16 },
  'south-shore': { lo: 0.5, hi: 1.7, cap: 1.8 },
  'east-campus': { lo: 0.5, hi: 1.7, cap: 2 },
  'west-estates': { lo: 0.5, hi: 1.8, cap: 2.6 },
  pardonlin: { lo: 0.5, hi: 1.7, cap: 1.6 },
  'loch-moss': { lo: 0.5, hi: 1.7, cap: 3 },
  'tallgrass-commons': { lo: 0.5, hi: 1.7, cap: 3 },
  turfton: { lo: 0.5, hi: 1.7, cap: 3 },
};

/** Deterministic 0..1 from a position and a region (the same tree is the same height in every build). */
export function treeHash(region: string, x: number, z: number): number {
  let h = 2166136261;
  for (let i = 0; i < region.length; i++) h = Math.imul(h ^ region.charCodeAt(i), 16777619);
  h = Math.imul(h ^ Math.round(x * 16), 2246822519);
  h = Math.imul(h ^ Math.round(z * 16), 3266489917);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** The scale a tree is built at: `scale` times its region's factor, never taller than the cap. `unitHeight` is the prefab's height at scale 1. */
export function variedTreeScale(region: RegionId, x: number, z: number, scale: number, unitHeight: number): number {
  const rule = TREE_HEIGHTS[region];
  const f = rule.lo * Math.pow(rule.hi / rule.lo, treeHash(region, x, z));
  const cap = Math.min(rule.cap, TREE_HARD_CAP);
  return Math.min(scale * f, cap / unitHeight);
}

// ---- Hand-placed trees (W4-21) -----------------------------------------------------------------------------------------
// Trees that a level places by hand (the campus avenue, Pardonlin's planes, the west country's copses) look uniform at one
// size. They get the same treatment as the scatter: a position hash picks a factor from the area's range, no random draws,
// no tree moves. `handTreeScale` is `variedTreeScale` with an area instead of a region.

export type HandTreeArea = 'campus' | 'pardonlin' | 'west-country' | 'camp' | 'croft' | 'manor' | 'desert';

export const HAND_TREE_HEIGHTS: Record<HandTreeArea, TreeHeightRule> = {
  // Planes and oaks of every age along the drive and round the halls.
  campus: { lo: 0.45, hi: 1.7, cap: 22 },
  // Street planes: young saplings to old boulevard giants.
  pardonlin: { lo: 0.45, hi: 1.7, cap: 20 },
  // Copse trees and the lone oak: saplings to veterans.
  'west-country': { lo: 0.4, hi: 1.7, cap: 24 },
  // W4-21b: the rest. Hunter-camp copses and hedge-corner oaks: a young stand round a camp to old shelter trees.
  camp: { lo: 0.4, hi: 1.5, cap: 20 },
  // Windfall Croft's five orchard apple trees: young grafts to old leaning veterans.
  croft: { lo: 0.4, hi: 1.7, cap: 9 },
  // Brassknock Manor's four garden planes: a replanted sapling beside a century-old giant.
  manor: { lo: 0.35, hi: 1.8, cap: 22 },
  // Desert roadside palms: stunted young palms to tall old ones.
  desert: { lo: 0.45, hi: 1.8, cap: 14 },
};

/** The scale a hand-placed tree is built at: its authored `scale` times the area's factor, never taller than the cap. */
export function handTreeScale(area: HandTreeArea, x: number, z: number, scale: number, unitHeight: number): number {
  const rule = HAND_TREE_HEIGHTS[area];
  const f = rule.lo * Math.pow(rule.hi / rule.lo, treeHash(area, x, z));
  return Math.min(scale * f, Math.min(rule.cap, TREE_HARD_CAP) / unitHeight);
}
