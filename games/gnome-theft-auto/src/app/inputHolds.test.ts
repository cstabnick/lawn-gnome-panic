import { describe, expect, it } from 'vitest';
import type { InputState } from '../types';
import { holdDead, holdMenu, holdMount, holdNoGun, holdScope, holdShooterSeat, holdStill, holdTaxi, holdWheel } from './inputHolds';

const raw = {
  moveX: 1, moveY: 1, lift: 1, jump: true, fire: true, enterExit: true, switchGun: true, reload: true, radio: true, banger: true,
  camYaw: 0.3, camPitch: 0.2, boost: true, horn: true, aim: true,
} as unknown as InputState;

describe('input holds', () => {
  it('never mutate the raw input', () => {
    holdMount(raw); holdTaxi(raw); holdStill(raw); holdMenu(raw);
    expect(raw.moveX).toBe(1);
    expect(raw.fire).toBe(true);
  });
  it('mount and dead hold movement, gun and entering; dead also pans the camera', () => {
    const m = holdMount(raw);
    expect([m.moveX, m.moveY, m.lift, m.jump, m.fire, m.enterExit, m.switchGun, m.reload]).toEqual([0, 0, 0, false, false, false, false, false]);
    expect(m.boost).toBe(true);
    const d = holdDead(raw, 0.1, 0.2);
    expect([d.camYaw, d.camPitch, d.fire]).toEqual([0.1, 0.2, false]);
  });
  it('taxi also drops the driving buttons', () => {
    const t = holdTaxi(raw);
    expect([t.boost, t.horn, t.radio, t.banger]).toEqual([false, false, false, false]);
  });
  it('still holds aim and boost too; menu leaves aim and reload alone', () => {
    const s = holdStill(raw);
    expect([s.aim, s.boost, s.reload, s.enterExit]).toEqual([false, false, false, false]);
    const m = holdMenu(raw);
    expect([m.aim, m.reload, m.fire, m.boost]).toEqual([true, true, false, false]);
  });
  it('no-gun leaves movement; scope zeroes the look; wheel zeroes look and fire', () => {
    expect(holdNoGun(raw)).toMatchObject({ moveX: 1, fire: false, aim: false, reload: false, switchGun: false });
    expect(holdScope(raw)).toMatchObject({ moveX: 0, camYaw: 0, camPitch: 0, lift: 1 });
    expect(holdWheel(raw)).toMatchObject({ moveX: 1, fire: false, enterExit: false, camYaw: 0, aim: false });
  });
  it('shooter seat turns the aim from the move keys', () => {
    const s = holdShooterSeat(raw, 0.5, 2);
    expect(s.camYaw).toBeCloseTo(0.3 - 1 * 0.5 * 2);
    expect(s.camPitch).toBeCloseTo(0.2 + 1 * 0.5 * 2 * 0.6);
    expect(s.fire).toBe(true);
  });
});
