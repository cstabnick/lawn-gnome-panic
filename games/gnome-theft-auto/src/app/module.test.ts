import { describe, expect, it } from 'vitest';
import { createRegistry, PHASES, type Frame } from './module';
import { registerActivities } from './modules/activities';
import { registerWorldLife } from './modules/worldLife';
import type { GameCtx } from './ctx';

/** A fake GameCtx where every subsystem is a recorder: calling its update logs the field name. */
function recorderCtx(calls: string[]): GameCtx {
  const special: Record<string, unknown> = {
    st: { deathT: 0 }, atmosphere: null, vehicles: [], drivenVehicle: () => null, achievements: { unlock() {} },
  };
  return new Proxy({}, {
    get(_t, name: string) {
      if (name in special) return special[name];
      return { update: () => { calls.push(name); }, step: () => false };
    },
  }) as GameCtx;
}

const frame = (): Frame => ({
  dt: 0.016, now: 1000, x: 0, y: 0, z: 0, vehicle: null,
  player: { x: 0, z: 0, vehicle: null } as unknown as Frame['player'],
  input: {} as Frame['input'], rawInput: {} as Frame['rawInput'],
});

describe('GameModule registry', () => {
  it('rejects a duplicate id and an unknown phase', () => {
    const reg = createRegistry();
    reg.register({ id: 'a', phase: 'activities' });
    expect(() => reg.register({ id: 'a', phase: 'world-life' })).toThrow(/twice/);
    expect(() => reg.register({ id: 'b', phase: 'nope' as never })).toThrow(/unknown phase/);
  });

  it('registers every module once, in a known phase, and runs them in registration order', () => {
    const calls: string[] = [];
    const reg = createRegistry();
    const ctx = recorderCtx(calls);
    registerActivities(reg, ctx);
    registerWorldLife(reg, ctx);
    const ids = reg.list().map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const m of reg.list()) expect(PHASES).toContain(m.phase);
    reg.run('activities', frame());
    expect(calls).toEqual([
      'jobs', 'workplaces', 'tubing', 'coast', 'winter', 'golf', 'court', 'skate', 'rootwell', 'countryside', 'glenLife',
      'societies', 'dewdrop', 'worldChanges', 'stageSets', 'hobbyIntros',
    ]);
    calls.length = 0;
    reg.run('world-life', frame());
    expect(calls).toEqual([
      'vibeNpcs', 'easterEggs', 'worldDetails', 'directorViews', 'ambientGnomes', 'plResidents', 'shopLife', 'plLife',
      'plSound', 'living', 'plActivities', 'cityDressing', 'garages', 'lockup', 'dealers', 'insurance', 'bag',
      'snackPickups', 'gunStore', 'culvert', 'steamVent', 'fraud',
    ]);
  });
});
