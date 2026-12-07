import { describe, expect, it, vi } from 'vitest';
import type { GameCtx } from '../ctx';
import { createPlayState } from '../ctx';

vi.mock('../../vehicle/vehicles', () => ({
  damageVehicle: vi.fn((v: { hp: number }, amount: number) => { v.hp -= amount; }),
  explodeVehicle: vi.fn((v: { exploded: boolean }) => { v.exploded = true; }),
}));

import { createDeath, DEATH_SECONDS } from './death';
import { createBullets } from './bullets';

const noHit = () => null;
/** A fake GameCtx: only what the rule under test reads; everything else stays undefined. */
function fakeCtx(over: Record<string, unknown> = {}) {
  const st = createPlayState();
  const player = {
    x: 1, y: 0, z: 2, vehicle: null as unknown, health: 1, model: { object: { visible: true } },
    exit: vi.fn(function (this: { vehicle: unknown }) { this.vehicle = null; }), respawn: vi.fn(),
  };
  const base = {
    st, stats: { cracked: 0, driven: new Set(), whirligigStolen: false, trespassed: false },
    player, world: { hospital: { x: 50, z: 60, yaw: 1 }, dewBarrels: [] as unknown[], hitLamp: () => false },
    hud: { toast: vi.fn(), banner: vi.fn() }, watch: { clear: vi.fn(), addHeat: vi.fn(), hitTest: noHit, knockArea: vi.fn() },
    achievements: { unlock: vi.fn(), increment: vi.fn() }, play: vi.fn(),
    ambulances: { dispatch: vi.fn() }, quests: { onPlayerDown: vi.fn(() => false), onCracked: vi.fn() },
    weapons: { setVisible: vi.fn(), spec: () => ({ damage: 1 }), gun: 'pistol' }, fx: { crack: vi.fn(), explode: vi.fn(), spark: vi.fn() },
    chase: { shake: vi.fn(), yaw: 0 }, radio: { stop: vi.fn() }, taxi: { cancel: vi.fn() },
    economy: { chargeHospital: vi.fn(() => ({ receipt: 'Hospital: 40 Acorns' })) },
    canvas: { style: { transition: '', filter: '' } }, myLook: { shirt: 0x123456 },
    vehicles: [] as unknown[], npcs: { hitTest: noHit, list: [] as unknown[], knock: vi.fn(), crack: vi.fn(), spawnFleeing: vi.fn() },
    ambientGnomes: { hitTest: noHit, hitWhere: () => [] }, plResidents: { hitTest: noHit, hitWhere: () => [] },
    traffic: { ejectDriver: () => null }, sky: { hitTest: () => false }, onlineSync: null,
    remotes: { hitTest: noHit }, net: { hit: vi.fn() }, hunting: { hitTest: () => false }, critters: { hitTest: () => false },
    destructibles: { hitTest: () => false },
    ...over,
  };
  return base as typeof base & GameCtx;
}

describe('death', () => {
  it('cracks the player out of the vehicle they drive, then wakes them at the hospital', () => {
    const ctx = fakeCtx();
    const car = { driver: 'player', speed: 9, sim: {} };
    ctx.player.vehicle = car as never;
    const cancelMount = vi.fn();
    const death = createDeath(ctx, { cancelMount });
    death.crackedUp();
    expect(ctx.st.deathT).toBe(DEATH_SECONDS);
    expect(cancelMount).toHaveBeenCalled();
    expect(car).toEqual({ driver: 'none', speed: 0, sim: undefined });
    expect(ctx.st.deathTarget).toEqual({ x: 1, y: 0, z: 2 });
    expect(ctx.player.model.object.visible).toBe(false);
    expect(ctx.canvas.style.filter).toContain('grayscale');
    ctx.st.hadChute = true;
    death.wakeAtHospital();
    expect(ctx.st.deathT).toBe(0);
    expect(ctx.canvas.style.filter).toBe('');
    expect(ctx.hud.toast).toHaveBeenCalledWith('Hospital: 40 Acorns', 6000);
    expect(ctx.player.respawn).toHaveBeenCalledWith(50, 60, 1);
    expect(ctx.chase.yaw).toBe(1);
    expect(ctx.st.hadChute).toBe(false);
  });

  it('leaves a ride it only sits in to its driver, and lets a quest place the player', () => {
    const ctx = fakeCtx({ quests: { onPlayerDown: vi.fn(() => true), onCracked: vi.fn() } });
    const ride = { driver: 'remote', speed: 9 };
    ctx.player.vehicle = ride as never;
    const death = createDeath(ctx, { cancelMount: vi.fn() });
    death.crackedUp();
    expect(ride.driver).toBe('remote');
    death.wakeAtHospital();
    expect(ctx.player.respawn).not.toHaveBeenCalled();
  });
});

describe('bullets', () => {
  it('a Black Dew barrel blows once, knocks gnomes within 8 m and blows up a weak vehicle within 7 m', () => {
    const barrel = { x: 10, y: 0.5, z: 0, blown: false, mesh: { visible: true } };
    const near = { x: 12, z: 0 };
    const far = { x: 30, z: 0 };
    const car = { x: 14, y: 0, z: 0, hp: 0.5, exploded: false, kind: 'ride-on', spec: { name: 'Ride-On', radius: 1 } };
    const ctx = fakeCtx();
    ctx.world.dewBarrels = [barrel] as never;
    ctx.npcs.list = [near, far] as never;
    ctx.vehicles = [car] as never;
    const b = createBullets(ctx, { cancelMount: vi.fn() });
    expect(b.hitTest(10, 1, 0)).toBe(true);
    expect(barrel.blown).toBe(true);
    expect(barrel.mesh.visible).toBe(false);
    expect(ctx.npcs.knock).toHaveBeenCalledTimes(1);
    expect(car.exploded).toBe(true);
    expect(ctx.achievements.unlock).toHaveBeenCalledWith('gta-kaboom');
    // A blown barrel is not hit again, and an empty spot hits nothing.
    expect(b.hitTest(10, 1, 0)).toBe(false);
  });

  it('a pedestrian hit cracks them and counts', () => {
    const n = { name: 'Fern', x: 3, z: 2, look: { shirt: 1 } };
    const ctx = fakeCtx();
    ctx.npcs.hitTest = (() => n) as never;
    const b = createBullets(ctx, { cancelMount: vi.fn() });
    expect(b.hitTest(3, 1, 2)).toBe(true);
    expect(ctx.npcs.crack).toHaveBeenCalledWith(n, 1, 2);
    expect(ctx.stats.cracked).toBe(1);
    expect(ctx.watch.addHeat).toHaveBeenCalled();
  });

  it('blowing up the vehicle being mounted cancels the mount', () => {
    const ctx = fakeCtx();
    const car = { x: 0, y: 0, z: 0, hp: 0, exploded: false, kind: 'ride-on', spec: { name: 'Ride-On', radius: 1 } };
    ctx.st.mount = { seq: { vehicle: car }, prev: 'none', pulled: false } as never;
    const cancelMount = vi.fn();
    createBullets(ctx, { cancelMount }).blowUp(car as never);
    expect(cancelMount).toHaveBeenCalled();
    expect(car.exploded).toBe(true);
  });
});
