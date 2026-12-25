import { describe, expect, it } from 'vitest';
import { VIEW } from '../config';
import { applyWeatherLook, computeAtmosphereState, timeLabelForPhase } from '../engine/atmosphere';
import { WEATHER_LOOK } from '../weather/config';
import {
  FOG_TIMES, FOG_TO_SKY_TABLE, FOG_WEATHERS, fogFade, fogToSky, hexDistance, horizonHex, toSkyAt,
  type FogWeather,
} from './fogTable';

/** A phase in the middle of each time-of-day label's range. */
const PHASE_OF = { Dawn: 0.0, Morning: 0.17, Noon: 0.3, 'Golden Hour': 0.48, Dusk: 0.6, 'Neon Night': 0.78 } as const;

describe('fog fade curve', () => {
  const { fogNear: n, fogFar: f } = VIEW;
  it('is zero at and inside the near limit', () => {
    expect(fogFade(0, n, f)).toBe(0);
    expect(fogFade(n, n, f)).toBe(0);
  });
  it('rises monotonically and ends just under 1 at the far limit', () => {
    let prev = 0;
    for (let d = n; d <= f * 1.5; d += 2) {
      const v = fogFade(d, n, f);
      expect(v).toBeGreaterThanOrEqual(prev);
      expect(v).toBeLessThanOrEqual(1);
      prev = v;
    }
    expect(fogFade(f, n, f)).toBeGreaterThan(0.98);
    expect(fogFade(f, n, f)).toBeLessThan(1);
  });
  it('has no kink at the near limit (the slope starts at zero)', () => {
    expect(fogFade(n + 1, n, f)).toBeLessThan(0.001);
  });
  it('has no step where the draw distances end', () => {
    // Nothing the cull hides beyond the far limit changes the pixel: the curve is flat there.
    expect(fogFade(f * 1.3, n, f) - fogFade(f, n, f)).toBeLessThan(0.01);
  });
});

describe('fog table', () => {
  it('covers every time of day and weather pair with a weight in (0.8, 1)', () => {
    for (const t of FOG_TIMES) {
      for (const w of FOG_WEATHERS) {
        const v = FOG_TO_SKY_TABLE[t][w];
        expect(v, `${t} / ${w}`).toBeGreaterThan(0.8);
        expect(v, `${t} / ${w}`).toBeLessThan(1);
      }
    }
  });
  it('eases between rows and wraps at the end of the day', () => {
    expect(Math.abs(toSkyAt(0.999, 'clear') - toSkyAt(0.001, 'clear'))).toBeLessThan(0.01);
    expect(fogToSky(0.3, 'cloud', 1)).toBe(fogToSky(0.3, 'clear', 1));
    expect(fogToSky(0.3, 'rain', 0)).toBeCloseTo(toSkyAt(0.3, 'clear'), 6);
  });
  it('puts the horizon colour near the sky colour for every pair', () => {
    for (const t of FOG_TIMES) {
      for (const w of FOG_WEATHERS) {
        const phase = PHASE_OF[t];
        expect(timeLabelForPhase(phase)).toBe(t);
        const kind: FogWeather = w;
        const look = WEATHER_LOOK[kind];
        for (const biome of ['city', 'desert', 'forest', 'tundra', 'farmland'] as const) {
          const s = applyWeatherLook(computeAtmosphereState(phase, 'auto', biome), look.overcast, look.mist);
          const h = horizonHex(s.fogHex, s.skyHex, fogToSky(phase, kind, 1));
          expect(hexDistance(h, s.skyHex), `${t} / ${w} / ${biome}`).toBeLessThan(40);
        }
      }
    }
  });
});
