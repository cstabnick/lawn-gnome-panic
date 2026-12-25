// Deterministic weather by seed and clock. Pure: same seed and clock always give the same answer.
// Each day rolls once: a fog bank (about 22 % of days), a rain spell (about 14 %), or clear.
// Mist: clear nights carry a thin fog of up to 0.12.
import type { WorldClock } from '../game/types';
import type { SkyWeather } from './skyCurves';

const FOG_CHANCE = 0.22;
const RAIN_CHANCE = 0.36;
const MIST_MAX = 0.12;

/** Integer hash of (seed, day, salt) to [0,1). Murmur-style finaliser. */
function h(seed: number, day: number, salt: number): number {
  let x = (seed ^ Math.imul(day, 2654435761) ^ salt) | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

/** 1 for a window's middle, ramping linearly over its first and last hour; 0 outside [start, end]. */
function ramp(t: number, start: number, end: number): number {
  if (t < start || t > end) return 0;
  return Math.min(1, t - start, end - t);
}

/** Night weight: 1 from 21:00 to 04:00, fading to 0 at 06:00, zero by day, back up from 19:00 to 21:00. */
function nightness(hour: number): number {
  if (hour >= 21 || hour < 4) return 1;
  if (hour >= 4 && hour < 6) return (6 - hour) / 2;
  if (hour >= 19) return (hour - 19) / 2;
  return 0;
}

/** `fog01`: 0..1 how thick (drives the audio bed and the fog distance). Same seed and tick always give the same answer. */
export function weatherAt(seed: number, clock: WorldClock): { weather: SkyWeather; fog01: number } {
  const hour = ((clock.hour % 24) + 24) % 24;
  // Absolute time in hours: continuous across midnight and day boundaries.
  const t = clock.day * 24 + hour;

  let fogRamp = 0;
  let rainRamp = 0;
  // Today and yesterday, so a window that runs past midnight carries into the next day.
  for (const day of [clock.day - 1, clock.day]) {
    const r = h(seed, day, 1);
    if (r < FOG_CHANCE) {
      const start = day * 24 + 3 + 4 * h(seed, day, 2);
      const len = 5 + 4 * h(seed, day, 3);
      fogRamp = Math.max(fogRamp, ramp(t, start, start + len));
    } else if (r < RAIN_CHANCE) {
      const start = day * 24 + 12 + 6 * h(seed, day, 4);
      const len = 2 + 3 * h(seed, day, 5);
      rainRamp = Math.max(rainRamp, ramp(t, start, start + len));
    }
  }

  let weather: SkyWeather = 'clear';
  let fog01 = Math.max(fogRamp, 0.25 * rainRamp);
  if (fogRamp > 0.2) weather = 'fog';
  else if (rainRamp > 0.2) weather = 'rain';
  if (weather === 'clear') fog01 = Math.max(fog01, MIST_MAX * nightness(hour));

  return { weather, fog01: Math.min(1, Math.max(0, fog01)) };
}
