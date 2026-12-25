import { describe, expect, it } from 'vitest';
import type { CarrierState, Sim } from '../types';
import { GROUND } from '../types';
import { STEP, WALK_SPEED } from '../config';
import { emptyHod, loadRatio, putItem } from './load';
import type { MoveResult } from './move';
import { addChip, eatFood, restCarrier, staminaMax, stepStamina } from './stamina';

function carrier(over: Partial<CarrierState> = {}): CarrierState {
  return {
    pos: [0, 0, 0], vel: [0, 0, 0], facing: 0, yawRate: 0, accel: 0, tilt: [0, 0], tiltVel: [0, 0], zone: 'steady',
    stamina: 100, weariness: 0, chips: 0, hod: emptyHod(), oilcloth: false, hodOn: true,
    mode: 'walk', modeT: 0, stumbleT: 0, climb: null, sink: 0, stepUp: null, fallDir: [0, 0], fallFrom: 0,
    lastSafe: [0, 0, 0], respawn: null, lean: 0, brace: false, hurry: false, movingS: 0, ...over,
  };
}

function simOf(c: CarrierState): Sim {
  return { carrier: c } as unknown as Sim;
}

function move(speed: number, grade = 0, drain = 1): MoveResult {
  return {
    speed, accel: 0, slope: [0, 0], grade, drop: 0, enteredDeep: false, slid: false, pit: false,
    surface: { type: GROUND.grass, height: 0, depth: 0, current: [0, 0], wetness: 0, speed: 1, drain, bump: 0, slip: 0, pieceId: null },
  };
}

function fifteenKg(): CarrierState['hod'] {
  const hod = emptyHod();
  putItem(hod, 'low', { kind: 'stone', count: 3, condition: 1, soak: 0 });
  putItem(hod, 'mid', { kind: 'clayJar', count: 3, condition: 1, soak: 0 });
  return hod;
}

function run(c: CarrierState, m: MoveResult | null, seconds: number, dt = STEP): void {
  const sim = simOf(c);
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) stepStamina(sim, m, dt);
}

describe('stamina', () => {
  it('staminaMax is 100 minus weariness', () => {
    expect(staminaMax(carrier({ weariness: 25 }))).toBe(75);
  });

  it('15 kg on flat grass at full speed drains 30 in 10 s', () => {
    const hod = fifteenKg();
    expect(loadRatio(hod, false)).toBeCloseTo(1, 5);
    const c = carrier({ hod, stamina: 100 });
    run(c, move(WALK_SPEED), 10);
    expect(100 - c.stamina).toBeGreaterThan(29.5);
    expect(100 - c.stamina).toBeLessThan(30.5);
  });

  it('hurry doubles the drain', () => {
    const c = carrier({ hod: fifteenKg(), stamina: 100, hurry: true });
    run(c, move(WALK_SPEED), 10);
    expect(100 - c.stamina).toBeGreaterThan(59.5);
    expect(100 - c.stamina).toBeLessThan(60.5);
  });

  it('standing with the hod on regens 6 per second', () => {
    const c = carrier({ stamina: 50, hodOn: true });
    run(c, move(0), 1);
    expect(c.stamina).toBeCloseTo(56, 1);
  });

  it('weariness rises 4 after 60 s on the move', () => {
    const c = carrier({ stamina: 100 });
    run(c, move(WALK_SPEED), 60, 1);
    expect(c.weariness).toBe(4);
  });

  it('a climb drains S_CLIMB per second and a sit regens', () => {
    const climbing = carrier({ mode: 'climb', stamina: 50 });
    run(climbing, null, 1);
    expect(climbing.stamina).toBeCloseTo(44, 1);
    const sitting = carrier({ mode: 'sit', stamina: 50, hodOn: false });
    run(sitting, null, 1);
    expect(sitting.stamina).toBeCloseTo(62, 1);
  });

  it('a chip lowers staminaMax by 10', () => {
    const c = carrier({ stamina: 100 });
    addChip(c);
    expect(c.chips).toBe(1);
    expect(staminaMax(c)).toBe(90);
    expect(c.stamina).toBe(90);
  });

  it('eatFood consumes a cake and restores stamina', () => {
    const hod = emptyHod();
    putItem(hod, 'low', { kind: 'seedCake', count: 2, condition: 1, soak: 0 });
    const c = carrier({ hod, stamina: 50 });
    expect(eatFood(c)).toBe(true);
    expect(c.stamina).toBe(90);
    expect(c.hod.low?.count).toBe(1);
    expect(eatFood(carrier({ stamina: 50 }))).toBe(false);
  });

  it('restCarrier clears weariness and chips', () => {
    const c = carrier({ weariness: 30, chips: 3, stamina: 20, movingS: 12 });
    restCarrier(c);
    expect(c.weariness).toBe(0);
    expect(c.chips).toBe(0);
    expect(c.stamina).toBe(100);
    expect(c.movingS).toBe(0);
  });
});
