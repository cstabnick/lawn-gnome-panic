// North Highlands landforms (region document north-highlands.level.json, data.terrain): a rolling high moor with crags
// that fade out near roads. Paint (D12, FX12): Snowcap Rise is snow all over, with gravel on steep faces, ice on Pail
// Pond, snow aprons round the pond and Snowdrop Slope, and green only where the snow will not lie: inside a `thaw`
// feature (Capwood's spore-warmed hollow, Mittenholt's green) and in a patchy frost band along the region's inner
// border, where the Rise meets the greener yards round it. `paint()` (and the Wasm kernel) pick snow or meadow per cell
// with `frostIsSnow`; the JS paint rule (paintRules/north.ts) re-reads the same band as a soft snow *weight* with
// `frostBandAt` + `frostWeight`, so the frost is thin patchy snow over meadow, not a yes/no per 2 m cell.
import { distToPolyline, fbm, ridged, smoothstep } from './noise';
import { borderDistAt, roadDistAt } from './fields';
import type { Landform, LandformInput, GroundFacts, PaintKind } from './types';

const DEFAULTS = { swell: 4, swellScale: 240, crags: 5, cragScale: 90 };

/** The paint rule's numbers (the Wasm kernel, assembly/kernel.ts evalRegionPaint, repeats them: keep both in step). */
export const SNOW_PAINT = {
  /** Snow apron round a pond and a snowfield: metres past r, plus up to `apronWobble` of edge noise. */
  apron: 30, apronWobble: 10,
  /** Frost ring outside a thaw feature's r, metres. */
  thawFrost: 28,
  /** Frost band along the region's inner border, metres. */
  borderFrost: 45,
  /** Edge noise on the thaw and border bands, metres. */
  edgeWobble: 12,
  /** Steeper than this (rise over run) is gravel, outside the aprons. */
  gravelSlope: 0.45,
} as const;

function param(input: LandformInput, name: keyof typeof DEFAULTS): number {
  return input.params[name] ?? DEFAULTS[name];
}

/** True when a frost cell is snow: `s` 0..1 is how snowy the band is here (0 = green, 1 = white), patch noise decides. */
function frostIsSnow(x: number, z: number, s: number): boolean {
  return 0.5 + 0.5 * fbm(x / 11, z / 11, 1207, 2) < s;
}

/** The frost patch noise (feature sizes in metres, seeds), for rules that want the same patches as `frostIsSnow`. */
export const FROST_NOISE = { coarse: 11, fine: 4, seed: 1207, fineSeed: 1209, fineMix: 0.3, ramp: 0.25 } as const;

/**
 * The snow weight 0..1 of a frost cell with band strength `s` (0 = green .. 1 = white): 1 where `frostIsSnow` is clearly
 * snow, 0 where clearly meadow, a soft ramp between, with clumps at ~11 m and a finer ~4 m grain.
 */
export function frostWeight(x: number, z: number, s: number): number {
  const F = FROST_NOISE;
  const n = (1 - F.fineMix) * fbm(x / F.coarse, z / F.coarse, F.seed, 2) + F.fineMix * fbm(x / F.fine, z / F.fine, F.fineSeed, 1);
  return smoothstep(-F.ramp, F.ramp, s - (0.5 + 0.5 * n));
}

/**
 * The band strength `s` (0..1) at a point that `paint()` sends to the frost branch (steps 4-5 with s < 1), else null
 * (pond, apron, steep gravel, a thaw's green inside, or plain snow beyond the band).
 */
export function frostBandAt(x: number, z: number, g: GroundFacts, input: LandformInput): number | null {
  const P = SNOW_PAINT;
  // Cheap reject first: the band only lies near the border or a thaw.
  const bd0 = borderDistAt(x, z);
  let nearThaw = false;
  for (const f of input.features) {
    if (f.r === undefined || f.points.length === 0 || f.kind !== 'thaw') continue;
    if (distToPolyline(x, z, f.points) < f.r + P.thawFrost + P.edgeWobble + 1) { nearThaw = true; break; }
  }
  if (bd0 > P.borderFrost + P.edgeWobble + 1 && !nearThaw) return null;
  const wobble = fbm(x / 40, z / 40, 1201, 2);
  for (const f of input.features) {
    if (f.r === undefined || f.points.length === 0) continue;
    const reach = f.r + P.apron + P.apronWobble * wobble;
    if (f.kind === 'pond') {
      if (Math.hypot(x - f.points[0][0], z - f.points[0][1]) < reach) return null;
    } else if (f.kind === 'snowfield' && distToPolyline(x, z, f.points) < reach) return null;
  }
  if (g.slope > P.gravelSlope) return null;
  const edge = P.edgeWobble * fbm(x / 60, z / 60, 1203, 2);
  let s = 1;
  for (const f of input.features) {
    if (f.r === undefined || f.points.length === 0 || f.kind !== 'thaw') continue;
    const d = distToPolyline(x, z, f.points) - f.r + edge;
    if (d < 0) return null;
    if (d < P.thawFrost) s = Math.min(s, d / P.thawFrost);
  }
  const bd = bd0 + edge;
  if (bd < P.borderFrost) s = Math.min(s, 0.35 + (0.65 * Math.max(0, bd)) / P.borderFrost);
  return s < 1 ? s : null;
}

export const landform: Landform = {
  id: 'gta-highland-relief',
  version: 1,
  relief(x, z, input) {
    const swell = param(input, 'swell') * fbm(x / param(input, 'swellScale'), z / param(input, 'swellScale'), 61, 3);
    const crags =
      param(input, 'crags') *
      Math.max(0, ridged(x / param(input, 'cragScale'), z / param(input, 'cragScale'), 63, 2) - 0.4) *
      smoothstep(10, 50, roadDistAt(x, z));
    return swell + crags;
  },
  paint(x, z, g: GroundFacts, input: LandformInput): PaintKind | null {
    const P = SNOW_PAINT;
    // 1. Pail Pond is ice (a `pond` feature, within r of its point).
    for (const f of input.features) {
      if (f.r === undefined || f.points.length === 0 || f.kind !== 'pond') continue;
      const [px, pz] = f.points[0];
      if (Math.hypot(x - px, z - pz) < f.r) return 'ice';
    }
    // 2. Snow aprons: within r + apron of a pond, or of a `snowfield` line (Snowdrop Slope), steep or not.
    const wobble = fbm(x / 40, z / 40, 1201, 2);
    for (const f of input.features) {
      if (f.r === undefined || f.points.length === 0) continue;
      const reach = f.r + P.apron + P.apronWobble * wobble;
      if (f.kind === 'pond') {
        const [px, pz] = f.points[0];
        if (Math.hypot(x - px, z - pz) < reach) return 'snow';
      } else if (f.kind === 'snowfield') {
        if (distToPolyline(x, z, f.points) < reach) return 'snow';
      }
    }
    // 3. Steep faces are gravel.
    if (g.slope > P.gravelSlope) return 'gravel';
    // 4. Thaws: green inside r, frost out to r + thawFrost (noisy edge).
    const edge = P.edgeWobble * fbm(x / 60, z / 60, 1203, 2);
    let s = 1;
    for (const f of input.features) {
      if (f.r === undefined || f.points.length === 0 || f.kind !== 'thaw') continue;
      const d = distToPolyline(x, z, f.points) - f.r + edge;
      if (d < 0) return 'meadow';
      if (d < P.thawFrost) s = Math.min(s, d / P.thawFrost);
    }
    // 5. The border frost band: 0.35 snowy at the border, all white borderFrost metres in.
    const bd = borderDistAt(x, z) + edge;
    if (bd < P.borderFrost) s = Math.min(s, 0.35 + (0.65 * Math.max(0, bd)) / P.borderFrost);
    if (s < 1) return frostIsSnow(x, z, s) ? 'snow' : 'meadow';
    return 'snow';
  },
};
