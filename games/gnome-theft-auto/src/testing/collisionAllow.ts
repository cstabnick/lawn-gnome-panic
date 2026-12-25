// Test-only: the CX1 allow-list. Things that look solid but are meant to be walked (or driven) through, or that may
// only be partly covered. Every entry says why. Keep it short: a new solid thing gets a collider, not a line here.
// Prefabs that are never solid are in solidProps.ts WALK_THROUGH (the world build skips them too); spots kept clear for
// stages, cutscenes and quests are in solidProps.ts KEEP_CLEAR. Used by collisionCoverage.test.ts.
import { KEEP_CLEAR } from '../worldBuild/solidProps';
import type { Solid } from './collisionAudit';

/** A solid counts as covered when at least this fraction of its footprint samples are stopped by a collider. */
export const COVERED_AT = 0.6;

interface Allow {
  /** Prefab ids (exact). */
  prefab?: readonly string[];
  /** Matched against `${owner}/${path}/${id}`. With `prefab` too, both must match. */
  path?: RegExp;
  /** Only allowed when its coverage is at least this (a partial collider on purpose); default 0 (no collider at all). */
  minCov?: number;
  /** Only this placed one: [x, z, radius]. */
  near?: readonly [number, number, number];
  why: string;
}

export const ALLOW: readonly Allow[] = [
  {
    prefab: ['snow-pine', 'giant-oak', 'broadleaf-tree', 'cone-pine', 'palm-tree', 'euro-plane-tree', 'pear-tree', 'croft-apple-tree'],
    minCov: 0.3,
    why: 'trees: the trunk is solid, the low skirt of branches and the root flare are brushed past',
  },
  // The coast (W1).
  {
    prefab: ['giant-bucket-rim-arc'],
    why: 'the giant bucket rim is sunk into the dune: the section and handle-lug boxes cover it where it stands 1 m above the sand; the rest is a low lip',
  },
  { path: /boardwalk-pierSkirt\|7/, why: 'skirt under the boardwalk deck edge, below walk level' },
  { path: /boardwalk-step\|7/, why: 'boardwalk stair: climbed, must stay open' },
  // Pardonlin (W2).
  {
    path: /pardonlin-town\/.*\/pl-quay-(wall-low|stairs)$/,
    why: 'quay pieces have their own colliders (pardonlin/quay.ts); where the street sits within a step of their top the top is walk level, and a swimmer still meets the face',
  },
  {
    prefab: ['lost-suitcase'], near: [-1564.1, -33.4, 2],
    why: 'the Hatwheel island suitcase: the island is walked 0.35 m up, so the 0.5 m suitcase is a step there',
  },
  // The east, the Underspan and the west (W4): ground sheets, decals, ropes and a slide.
  { path: /mound-dressing\/ant-paths/, why: 'flat ant-path ribbons draped on the mound, walked on' },
  { path: /anthill-story\/skid-[ab]\//, why: 'tyre-skid decal strips on the ground' },
  { path: /rootwell-field\/rootwell-tiedown-ropes/, why: 'thin tie-down ropes on the aircraft, walked through' },
  { path: /pinwheel-ridge\/pinwheel-cable-trench/, why: 'a flat dark-earth strip draped down the slope, no ground cut' },
  { path: /underspan-roost\/underspan-chute-/, why: 'the chute is a 0.08 m slide, ridden and walked on' },
  // Turfton, the skyways and the waterworks (W3).
  {
    prefab: ['site-rubble', 'site-cone', 'site-hazard-tape'], path: /skyway-sites\/skyway-crack-/,
    why: 'crack dressing on viaduct decks: a box has no floor, so a collider would be a pillar on the ground below',
  },
  { path: /skyways\/.*-(deck|rails|edges)-\d/, why: 'skyway decks, rails and lane edges are walked on (highways/deck.ts and the embankment walls handle them)' },
  { path: /skyways\/skyway-barrier-(boards|posts)/, why: 'open-end barriers stand on elevated decks (y 3 to 6), not on the ground' },
  { prefab: ['canal-road-bridge', 'arch-road-bridge'], why: 'bridges are driven over (deck at ground height, abutments buried); their parapets collide on land runs' },
  { prefab: ['wharf'], why: 'the quay top is a 0.3 m step on the bank, walked on; its crates have boxes' },
  { prefab: ['ribbon-podium'], why: 'a low podium the city-hall-steps stage walks Juniper over (11..12, -71)' },
  { prefab: ['model-estate-display'], minCov: 0.5, why: 'stands against the Double Pot tunnel wall, whose box covers most of it' },
  { prefab: ['hose-nozzle'], why: 'a hose nozzle lying in the grass; the birdbath-basin stage walks Pip over it (17.3, -341)' },
  // The last hand-built meshes (W7).
  {
    near: [-90, -84, 12],
    why: 'amphitheatre seat tiers 0 and 1 (0.65 and 1.3 m): the amphitheater stage marks stand on them (tiers 2 and 3 are solid)',
  },
  { near: [-10, -10, 3], why: 'downtown culvert portal: Sal and the centre mark stand on its bollards, the portal-low camera sits in its end panel' },
  { near: [-7.5, 12.5, 0.5], why: 'a stage lamp left walk-through for a stage walk (STAGE_LAMPS in world.ts)' },
  { near: [-7.5, 162.5, 0.5], why: 'a stage lamp left walk-through for a stage walk (STAGE_LAMPS in world.ts)' },
  { near: [-7.5, 212.5, 0.5], why: 'a stage lamp left walk-through for a stage walk (STAGE_LAMPS in world.ts)' },
  { near: [66.8, -41.8, 1], why: 'sq-big-lou-embargo-intro: the mayor walks past this greenhouse planter bollard' },
  { near: [-160, 75.3, 1], why: 'm30-cams-big-night-outro: the camera and a gnome stand at this warm-light pole' },
  { near: [9.1, -340.9, 2.5], why: 'tundra-intro: a camera gap in the Frozen Birdbath rim' },
  { near: [5.0, -338.1, 2.5], why: 'kiln-resin-intro and tundra-intro: a walk gap in the Frozen Birdbath rim' },
  { near: [-212.5, -52.5, 0.5], why: 'a street lamp on a skyway landing (STAGE_LAMPS in world.ts)' },
  { near: [0, 230, 200], path: /^Mesh\/#[0-3]\// , why: 'the drainage canal concrete lips (0.9 m on the carved bank slope): wadeable; walls would trap a swimmer' },
  { near: [40, -538, 6], why: 'the Frostbite ley launch ramp and its rails: driven up, rails flush on its slope' },
  { path: /home-plate$/, why: 'a name plate fixed to something already solid (a podium, a signpost, a sign stake)' },
];

/** The reason a solid may be walked through (or left partly covered), or null. */
export function allowedThrough(s: Solid, cov: number): string | null {
  for (const k of KEEP_CLEAR) {
    if (Math.hypot(s.cx - k.x, s.cz - k.z) < k.r + Math.max(s.w, s.d) / 2) return `kept clear: ${k.why}`;
  }
  if (s.holdsPlant) return 'holds a mowable plant (flora THE GUARD: no collider over a plant)';
  for (const a of ALLOW) {
    if (cov < (a.minCov ?? 0)) continue;
    if (a.near && Math.hypot(s.cx - a.near[0], s.cz - a.near[1]) > a.near[2]) continue;
    // Every given condition must hold (prefab and path together: that prefab under that path only).
    if (a.prefab && !(s.kind === 'prefab' && a.prefab.includes(s.id))) continue;
    if (a.path && !a.path.test(`${s.owner}/${s.path}/${s.id}`)) continue;
    if (a.prefab || a.path || a.near) return a.why;
  }
  return null;
}
