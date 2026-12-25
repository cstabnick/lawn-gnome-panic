// Forked from games/dayg/src/audio/bed.ts (E7.1); keep in step by hand.
// The wind bed: a filtered noise loop whose brightness and level follow the biome, the zone traits, the night, the
// weather and the fog (world-ambience.md). Pure: the audio controller turns these numbers into Web Audio parameters.
import type { BiomeId, Trait, Weather } from './types';

export interface BedParams {
  cutoff: number;   // Hz, lowpass on the wind noise: higher is airier
  gain: number;     // 0..1 before the Ambience bus level
  gust: number;     // 0..1 depth of the slow swell on the cutoff
}

const BIOME_BED: Record<BiomeId, BedParams> = {
  water: { cutoff: 550, gain: 0.45, gust: 0.25 },
  grass: { cutoff: 1200, gain: 0.45, gust: 0.45 },
  forest: { cutoff: 800, gain: 0.5, gust: 0.4 },
  hills: { cutoff: 1100, gain: 0.5, gust: 0.5 },
  mountain: { cutoff: 1000, gain: 0.55, gust: 0.6 },
  swamp: { cutoff: 600, gain: 0.4, gust: 0.25 },
  town: { cutoff: 700, gain: 0.4, gust: 0.3 },
  site: { cutoff: 650, gain: 0.4, gust: 0.2 },
};

export function bedFor(biome: BiomeId, traits: readonly Trait[], night: boolean, weather: Weather, fog01 = 0): BedParams {
  const base = BIOME_BED[biome];
  let { cutoff, gain } = base;
  if (traits.includes('HUSH')) gain *= 0.6;
  if (traits.includes('DARK')) cutoff *= 0.8;
  if (traits.includes('HIGH')) gain *= 1.2;
  if (night) { cutoff *= 0.8; gain *= 1.1; }
  if (weather === 'rain') { cutoff *= 1.8; gain *= 1.3; }
  if (weather === 'fog') gain *= 0.7;
  if (weather !== 'fog' && fog01 > 0) gain *= 1 - 0.3 * fog01;
  return { cutoff: Math.round(cutoff), gain: Math.min(1, gain), gust: base.gust };
}
