import { describe, expect, it } from 'vitest';
import type { CarrierState, EnvState, ItemStack, Terrain, WorldState } from '../types';
import { DRY_RATE, RAIN_WET, SOAK_RATE, SPRINKLER, WET_D, WET_W } from '../config';
import { emptyWetness, sprinklerAt, stepSoak, stepWetness, wetIndex } from './wet';

function terrain(cover: number): Terrain {
  return { coverAt: () => cover } as unknown as Terrain;
}

function world(): WorldState {
  return { wetness: emptyWetness() } as unknown as WorldState;
}

function env(kind: EnvState['spell']['kind'], rainNow: number): EnvState {
  return { spell: { kind, start: 0, end: 1440 }, rainNow } as unknown as EnvState;
}

function stack(kind: ItemStack['kind']): ItemStack {
  return { kind, count: 1, condition: 1, soak: 0 };
}

function carrier(hod: Partial<CarrierState['hod']>, oilcloth = false): CarrierState {
  const slots = { low: null, mid: null, high: null, hookL: null, hookR: null, hands: null, ...hod };
  return { hod: slots, oilcloth } as unknown as CarrierState;
}

describe('wetIndex', () => {
  it('maps the map to 4 m cells and -1 outside', () => {
    expect(wetIndex(-150, -110)).toBe(0);
    expect(wetIndex(-146, -110)).toBe(1);
    expect(wetIndex(-149.9, -106)).toBe(WET_W);
    expect(wetIndex(150, 110)).toBe(-1);
    expect(wetIndex(-151, 0)).toBe(-1);
  });
});

describe('stepWetness', () => {
  it('rises by RAIN_WET * 10 after 10 s of rain, and a third of that under cover', () => {
    const i = wetIndex(0, 0);
    const w = world();
    for (let s = 0; s < 10; s++) stepWetness(w, env('rain', 1), terrain(0), 0, 1);
    expect(w.wetness[i]).toBeCloseTo(RAIN_WET * 10, 6);

    const u = world();
    for (let s = 0; s < 10; s++) stepWetness(u, env('rain', 1), terrain(1), 0, 1);
    expect(u.wetness[i]).toBeCloseTo((RAIN_WET * 10) / 3, 6);
  });

  it('falls in clear weather (half under cover) and holds in overcast', () => {
    const i = wetIndex(0, 0);
    const w = world();
    w.wetness[i] = 0.5;
    for (let s = 0; s < 10; s++) stepWetness(w, env('clear', 0), terrain(0), 0, 1);
    expect(w.wetness[i]).toBeCloseTo(0.5 - DRY_RATE * 10, 6);

    const u = world();
    u.wetness[i] = 0.5;
    for (let s = 0; s < 10; s++) stepWetness(u, env('clear', 0), terrain(1), 0, 1);
    expect(u.wetness[i]).toBeCloseTo(0.5 - DRY_RATE * 5, 6);

    const o = world();
    o.wetness[i] = 0.5;
    for (let s = 0; s < 10; s++) stepWetness(o, env('overcast', 0), terrain(0), 0, 1);
    expect(o.wetness[i]).toBeCloseTo(0.5, 6);
  });

  it('keeps the grid length and clamps to 0..1', () => {
    const w = world();
    stepWetness(w, env('rain', 1), terrain(0), 0, 1000);
    expect(w.wetness.length).toBe(WET_W * WET_D);
    expect(Math.max(...w.wetness)).toBeLessThanOrEqual(1);
    expect(Math.min(...w.wetness)).toBeGreaterThanOrEqual(0);
  });
});

describe('sprinklerAt', () => {
  // a point 5 m due +z of the sprinkler: its yaw is 0, which the spray reaches at the middle of the on-time
  const px = SPRINKLER.x;
  const pz = SPRINKLER.z + 5;

  it('wets a point in the arc while on, pushing away from the head', () => {
    const on = sprinklerAt(SPRINKLER.on / 2, px, pz);
    expect(on.wet).toBe(SPRINKLER.wet);
    expect(on.push[0]).toBeCloseTo(0, 6);
    expect(on.push[1]).toBeCloseTo(SPRINKLER.push * (1 - 5 / SPRINKLER.r), 6);
  });

  it('does not wet while off, or outside the arc or radius', () => {
    expect(sprinklerAt(SPRINKLER.on + 1, px, pz).wet).toBe(0);
    expect(sprinklerAt(SPRINKLER.period + SPRINKLER.on + 1, px, pz).wet).toBe(0);
    // yaw pi/2 (due +x) is outside the spray at the middle of the on-time
    expect(sprinklerAt(SPRINKLER.on / 2, SPRINKLER.x + 5, SPRINKLER.z).wet).toBe(0);
    expect(sprinklerAt(SPRINKLER.on / 2, SPRINKLER.x, SPRINKLER.z + SPRINKLER.r + 1).wet).toBe(0);
  });
});

describe('stepSoak', () => {
  it('soaks uncovered letters in rain', () => {
    const c = carrier({ low: stack('letter') });
    stepSoak(c, env('rain', 1), 0, 1);
    expect(c.hod.low!.soak).toBeCloseTo(SOAK_RATE, 6);
  });

  it('does not soak low, mid or high under oilcloth, but hooks and hands still soak', () => {
    const c = carrier({ low: stack('letter'), mid: stack('letter'), high: stack('letter'), hookL: stack('letter') }, true);
    stepSoak(c, env('rain', 1), 0, 1);
    expect(c.hod.low!.soak).toBe(0);
    expect(c.hod.mid!.soak).toBe(0);
    expect(c.hod.high!.soak).toBe(0);
    expect(c.hod.hookL!.soak).toBeGreaterThan(0);
  });

  it('soaks the low slot while wading', () => {
    const c = carrier({ low: stack('letter') });
    stepSoak(c, env('clear', 0), 0.2, 1);
    expect(c.hod.low!.soak).toBeCloseTo(SOAK_RATE * 10, 6);
  });

  it('leaves non-paper cargo alone', () => {
    const c = carrier({ low: stack('plank'), hands: stack('clayJar') });
    stepSoak(c, env('rain', 1), 0.2, 1);
    expect(c.hod.low!.soak).toBe(0);
    expect(c.hod.hands!.soak).toBe(0);
  });
});
