// W4-24: the distance fade, in one place. Two things live here: the CURVE (how much of the fog colour a surface at
// distance d wears) and the TABLE (how far the fog colour is pulled to the sky colour, per time of day and weather).
//
// The fade is an exponential-squared curve measured from the fog's near limit: f(t) = 1 - exp(-(K t)^2), t = 0 at fogNear
// and 1 at fogFar. It is exactly 0 at the near limit with zero slope (no kink where the haze begins), rises smoothly, and
// reaches 0.992 at the far end, so the last of the world (the cull boundary, the far skyline) is already the fog colour
// and no edge shows. The old curve was a smoothstep that hit 1.0 at the far limit with a steep middle (a visible wall).
//
// The fog colour at the far end is the sky colour, nearly: `horizonHex` pulls the time-of-day fog colour toward the sky
// colour by a table weight, so terrain and towers dissolve into the sky and what is left is a soft, slightly warm
// band at the horizon rather than a silhouette against a different colour.
import * as THREE from 'three';

export type FogTime = 'Dawn' | 'Morning' | 'Noon' | 'Golden Hour' | 'Dusk' | 'Neon Night';
export type FogWeather = 'clear' | 'mist' | 'rain' | 'snow';

export const FOG_TIMES: readonly FogTime[] = ['Dawn', 'Morning', 'Noon', 'Golden Hour', 'Dusk', 'Neon Night'];
export const FOG_WEATHERS: readonly FogWeather[] = ['clear', 'mist', 'rain', 'snow'];

/** Steepness of the exp-squared curve: f(1) = 1 - exp(-K^2) = 0.992. */
export const FOG_CURVE_K = 2.2;

/** The fade: 0 at or inside `near`, rising monotonically to just under 1 at `far`, 1 beyond. Mirrors the shader patch. */
export function fogFade(d: number, near: number, far: number): number {
  if (d <= near) return 0;
  if (far <= near) return 1;
  const t = Math.min(1.5, (d - near) / (far - near));
  const a = FOG_CURVE_K * t;
  return 1 - Math.exp(-a * a);
}

/**
 * How far the fog colour is pulled toward the sky colour (0 = the time-of-day fog colour, 1 = exactly the sky). High
 * values hide the far world completely; the gap to 1 leaves a faint horizon glow. Warm hours keep a little more of
 * their own colour (a sunset horizon is not the zenith); rain and mist are grey all through so they sit near 1.
 */
export const FOG_TO_SKY_TABLE: Record<FogTime, Record<FogWeather, number>> = {
  Dawn: { clear: 0.9, mist: 0.96, rain: 0.95, snow: 0.95 },
  Morning: { clear: 0.93, mist: 0.97, rain: 0.95, snow: 0.96 },
  Noon: { clear: 0.94, mist: 0.97, rain: 0.95, snow: 0.96 },
  'Golden Hour': { clear: 0.88, mist: 0.96, rain: 0.94, snow: 0.95 },
  Dusk: { clear: 0.9, mist: 0.96, rain: 0.95, snow: 0.95 },
  'Neon Night': { clear: 0.95, mist: 0.97, rain: 0.96, snow: 0.96 },
};

/** Phase of the day each table row is centred on (0 = dawn, 0.25 = noon, 0.5 = golden hour, 0.75 = night). */
const ANCHORS: readonly { time: FogTime; phase: number }[] = [
  { time: 'Dawn', phase: 0.0 },
  { time: 'Morning', phase: 0.17 },
  { time: 'Noon', phase: 0.31 },
  { time: 'Golden Hour', phase: 0.48 },
  { time: 'Dusk', phase: 0.6 },
  { time: 'Neon Night', phase: 0.78 },
];

/** The table weight for a kind at a phase (0..1, wrapped), eased between the two neighbouring rows. */
export function toSkyAt(phase: number, weather: FogWeather): number {
  const p = ((phase % 1) + 1) % 1;
  let i = ANCHORS.length - 1;
  for (let k = 0; k < ANCHORS.length; k++) if (ANCHORS[k].phase <= p) i = k;
  const a = ANCHORS[i];
  const b = ANCHORS[(i + 1) % ANCHORS.length];
  const span = (((b.phase - a.phase) % 1) + 1) % 1 || 1;
  const t = ((((p - a.phase) % 1) + 1) % 1) / span;
  const s = t * t * (3 - 2 * t);
  return FOG_TO_SKY_TABLE[a.time][weather] * (1 - s) + FOG_TO_SKY_TABLE[b.time][weather] * s;
}

/** The weight at a phase and weather (a kind at an intensity 0..1; 'cloud' counts as clear). */
export function fogToSky(phase: number, kind: FogWeather | 'cloud', intensity: number): number {
  const w: FogWeather = kind === 'cloud' ? 'clear' : kind;
  const i = Math.max(0, Math.min(1, intensity));
  const clear = toSkyAt(phase, 'clear');
  return clear + (toSkyAt(phase, w) - clear) * i;
}

function mix(a: number, b: number, t: number): number {
  const k = Math.max(0, Math.min(1, t));
  const r = Math.round(((a >> 16) & 0xff) * (1 - k) + ((b >> 16) & 0xff) * k);
  const g = Math.round(((a >> 8) & 0xff) * (1 - k) + ((b >> 8) & 0xff) * k);
  const bl = Math.round((a & 0xff) * (1 - k) + (b & 0xff) * k);
  return (r << 16) | (g << 8) | bl;
}

/** The colour of the far end of the world: the time-of-day fog colour pulled toward the sky by the table weight. */
export function horizonHex(fogHex: number, skyHex: number, weight: number): number {
  return mix(fogHex, skyHex, weight);
}

/** RGB distance between two hex colours (0..441). */
export function hexDistance(a: number, b: number): number {
  const dr = ((a >> 16) & 0xff) - ((b >> 16) & 0xff);
  const dg = ((a >> 8) & 0xff) - ((b >> 8) & 0xff);
  const db = (a & 0xff) - (b & 0xff);
  return Math.hypot(dr, dg, db);
}

let installed = false;

/**
 * Swap three's linear fog (a smoothstep) for the curve above, in every material that uses scene fog, so the existing
 * THREE.Fog object, its near/far animation (porch, interiors, flyers) and every `fog: true` material keep working.
 * Idempotent; call before the first material compiles.
 */
export function installSoftFog(): void {
  if (installed) return;
  installed = true;
  const chunk = THREE.ShaderChunk as unknown as Record<string, string>;
  const src = chunk.fog_fragment;
  const linear = 'float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );';
  if (!src || !src.includes(linear)) return;
  const k = FOG_CURVE_K.toFixed(3);
  chunk.fog_fragment = src.replace(
    linear,
    `float fogT = clamp( ( vFogDepth - fogNear ) / max( fogFar - fogNear, 0.001 ), 0.0, 1.5 );
		float fogA = ${k} * fogT;
		float fogFactor = 1.0 - exp( - fogA * fogA );`,
  );
}
