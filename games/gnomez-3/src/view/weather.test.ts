import { describe, expect, it } from 'vitest';
import { weatherAt } from './weather';

const clockAt = (day: number, hour: number) => ({ tick: 0, day, hour, season: 1 });

describe('weatherAt', () => {
  it('same seed and clock give the same answer', () => {
    for (let d = 0; d < 10; d++) {
      for (const hour of [0, 4.5, 12, 18.25, 23.9]) {
        expect(weatherAt(7, clockAt(d, hour))).toEqual(weatherAt(7, clockAt(d, hour)));
      }
    }
  });

  it('over seeds 1..20 and days 0..49 gives some fog and rain, with fog under 35 % of hours', () => {
    let fogHours = 0;
    let rainHours = 0;
    let total = 0;
    for (let seed = 1; seed <= 20; seed++) {
      for (let day = 0; day < 50; day++) {
        for (let hour = 0; hour < 24; hour += 0.5) {
          const { weather } = weatherAt(seed, clockAt(day, hour));
          total++;
          if (weather === 'fog') fogHours++;
          if (weather === 'rain') rainHours++;
        }
      }
    }
    expect(fogHours).toBeGreaterThan(0);
    expect(rainHours).toBeGreaterThan(0);
    expect(fogHours / total).toBeLessThan(0.35);
  });

  it('fog01 stays within [0, 1]', () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (let day = 0; day < 50; day++) {
        for (let hour = 0; hour < 24; hour += 0.25) {
          const { fog01 } = weatherAt(seed, clockAt(day, hour));
          expect(fog01).toBeGreaterThanOrEqual(0);
          expect(fog01).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('fog weather implies fog01 above 0.2', () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (let day = 0; day < 50; day++) {
        for (let hour = 0; hour < 24; hour += 0.5) {
          const { weather, fog01 } = weatherAt(seed, clockAt(day, hour));
          if (weather === 'fog') expect(fog01).toBeGreaterThan(0.2);
        }
      }
    }
  });

  it('fog01 never jumps more than 0.2 between 0.1 hour samples, across midnight and days', () => {
    for (let seed = 1; seed <= 20; seed++) {
      let prev = weatherAt(seed, clockAt(0, 0)).fog01;
      for (let step = 1; step < 50 * 240; step++) {
        const t = step / 10;
        const day = Math.floor(t / 24);
        const hour = t - day * 24;
        const cur = weatherAt(seed, clockAt(day, hour)).fog01;
        expect(Math.abs(cur - prev)).toBeLessThanOrEqual(0.2);
        prev = cur;
      }
    }
  });
});
