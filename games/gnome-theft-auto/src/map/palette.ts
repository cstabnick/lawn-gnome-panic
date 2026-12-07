// The map's region colours: the one place they are defined. The big map and the minimap (src/hud.ts) both read them.
//
// Each region's colour is the ground the 3D world shows there (SAMPLED_GROUND: the area-weighted average of the ground
// textures over the region, painted ground included; printed by src/map/colourProbe.test.ts and checked against a fresh
// sample by palette.test.ts), lifted a little for legibility (liftColour). Nothing else may define a region colour.
import type { RegionBiome } from '../worldBuild/levels';
import { GROUND_AVERAGE } from './groundAverages';
import type { GroundKind } from '../terrain/textures';

/** Sampled ground colour per region (0xRRGGBB), keyed by the region's biome. Measured, not chosen: re-run the probe. */
export const SAMPLED_GROUND: Readonly<Record<RegionBiome, number>> = {
  city: 0x60ab4b, desert: 0xd2b578, forest: 0x46793e, tundra: 0xe2eaf0, farmland: 0x8db04e, loch: 0x537569,
  parkland: 0xafd34d, highland: 0xdfe8e7, coast: 0xc5b573, campus: 0x62aa4b, estate: 0x85b24d, continental: 0x65ab4b,
  preserve: 0x989850,
};

const rgb = (n: number): [number, number, number] => [(n >> 16) & 255, (n >> 8) & 255, n & 255];
const pack = (r: number, g: number, b: number): number => (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b);
// local on purpose: clamps to 0..255 with one argument (core/math clamp takes lo and hi).
const clamp = (v: number): number => Math.max(0, Math.min(255, v));

/**
 * The legibility lift: a little more saturation (the map is read small and in sun) and the lightness eased 12% toward
 * mid-tone, so very pale ground (snow) and very dark ground (forest) keep markers and their outlines readable.
 */
export function liftColour(c: number): number {
  const [r, g, b] = rgb(c);
  const mid = 0.55 * 255;
  const grey = 0.299 * r + 0.587 * g + 0.114 * b;
  const sat = 1.12;
  const f = (v: number): number => clamp((grey + (v - grey) * sat) + (mid - grey) * 0.12);
  return pack(f(r), f(g), f(b));
}

/** The map colour of each region (by biome). */
export const REGION_MAP: Readonly<Record<RegionBiome, number>> = Object.fromEntries(
  (Object.keys(SAMPLED_GROUND) as RegionBiome[]).map((k) => [k, liftColour(SAMPLED_GROUND[k])]),
) as Record<RegionBiome, number>;

/** Map colour of a painted ground kind (the painted-ground overlay on the big map), lifted from the texture's average. */
export function groundMapColour(kind: GroundKind): number {
  const [r, g, b] = GROUND_AVERAGE[kind];
  return liftColour(pack(r, g, b));
}

/** Colour distance (Euclidean RGB, 0..441). */
export function colourDistance(a: number, b: number): number {
  const [ar, ag, ab] = rgb(a);
  const [br, bg, bb] = rgb(b);
  return Math.hypot(ar - br, ag - bg, ab - bb);
}
