import { describe, expect, it, vi } from 'vitest';
import type { Vehicle } from '../../types';
import { createCulvert } from './culvert';
import { createFraud } from './fraud';
import { createNearMiss } from './nearMiss';
import { createSteamVent, STEAM_VENT } from './steamVent';

const veh = (o: Record<string, unknown> = {}): Vehicle =>
  ({ id: 1, x: 0, y: 0, z: 0, vy: 0, speed: 0, yaw: 0, driver: 'player', exploded: false, spec: { radius: 1, flies: false }, ...o }) as unknown as Vehicle;

describe('culvert', () => {
  const portals = { downtown: { x: 0, z: 0 }, canal: { x: 100, z: 0 } };
  const mk = () => {
    const player = { x: 1, z: 0, yaw: 0, airborne: false, respawn: vi.fn(), updateRiding: vi.fn() };
    const toast = vi.fn();
    return { player, toast, rule: createCulvert({ portals, player, syncVehicleMesh: vi.fn(), play: vi.fn(), toast }) };
  };
  it('carries a walker to the other portal, then waits out the cooldown', () => {
    const { player, rule, toast } = mk();
    rule.update(0.1, null, false);
    expect(player.respawn).toHaveBeenCalledWith(106, 6, 0);
    expect(toast).toHaveBeenCalledTimes(1);
    rule.update(0.1, null, false);
    expect(player.respawn).toHaveBeenCalledTimes(1);
    rule.update(4, null, false);
    expect(player.respawn).toHaveBeenCalledTimes(2);
  });
  it('slows a driven vehicle, and ignores aircraft and the dead', () => {
    const { player, rule } = mk();
    const v = veh({ speed: 10 });
    rule.update(0.1, v, false);
    expect(v.x).toBe(106);
    expect(v.speed).toBeCloseTo(4);
    expect(player.updateRiding).toHaveBeenCalled();
    const m = mk();
    m.rule.update(0.1, veh({ spec: { radius: 1, flies: true } }), false);
    m.rule.update(0.1, null, true);
    expect(m.player.respawn).not.toHaveBeenCalled();
  });
});

describe('steam vent', () => {
  it('throws a ground vehicle up once per cooldown', () => {
    const toast = vi.fn();
    const rule = createSteamVent({ hopLowrider: () => false, airBlast: vi.fn(), play: vi.fn(), toast });
    const v = veh({ x: STEAM_VENT.x, z: STEAM_VENT.z });
    rule.update(0.1, v);
    expect(v.vy).toBe(9);
    rule.update(0.1, v);
    expect(toast).toHaveBeenCalledTimes(1);
  });
});

describe('fraud', () => {
  it('pays out when a fast npc vehicle hits a walker, once per cooldown', () => {
    const player = { x: 0, z: 0, airborne: false, ragdolling: false, hurt: vi.fn(), ragdoll: vi.fn() };
    const toast = vi.fn();
    const rule = createFraud({ player, playerRadius: 0.4, setWeaponsVisible: vi.fn(), onRagdollImpact: () => 25, play: vi.fn(), toast });
    const car = veh({ driver: 'npc', speed: 12, x: 1, z: 0 });
    rule.update(0.1, [car], true, false);
    expect(player.hurt).toHaveBeenCalledWith(0.12);
    expect(player.ragdoll).toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith('KILN-SHIELD FRAUD: +25 Acorns!', 4000);
    rule.update(0.1, [car], true, false);
    expect(player.hurt).toHaveBeenCalledTimes(1);
  });
});

describe('near miss', () => {
  it('rewards threading traffic and grows a streak', () => {
    const earn = vi.fn();
    const callout = vi.fn();
    const rule = createNearMiss({ aboveGround: () => 0, earn, callout });
    const me = veh({ speed: 20 });
    rule.update(0.1, me, [me, veh({ id: 2, driver: 'npc', x: 3 })]);
    expect(earn).toHaveBeenCalledWith(15, 'Near Miss');
    rule.update(5, me, [me]); // cooldowns clear, streak resets
    rule.update(0.1, me, [me, veh({ id: 2, driver: 'npc', x: 3 })]);
    expect(earn).toHaveBeenLastCalledWith(15, 'Near Miss');
    expect(me.boost).toBeGreaterThan(100 - 1);
  });
});
