import { describe, expect, it } from 'vitest';
import { createGnomeModel } from './model';
import { createLocomotion, type LocomotionFrame } from './locomotion';
import { GNORMAN_LOOK } from './types';

const frame = (o: Partial<LocomotionFrame> = {}): LocomotionFrame => ({ speed: 0, load01: 0, slope: 0, turnRate: 0, ...o });

function setup() {
  const model = createGnomeModel(GNORMAN_LOOK);
  return { model, loco: createLocomotion(model) };
}

describe('createLocomotion', () => {
  it('advances the stride phase with speed, not when standing', () => {
    const { loco } = setup();
    for (let i = 0; i < 30; i++) loco.update(frame(), 1 / 60);
    const idle = loco.phase;
    for (let i = 0; i < 30; i++) loco.update(frame({ speed: 3 }), 1 / 60);
    expect(loco.phase).toBeGreaterThan(idle + 1);
    const walking = loco.phase;
    for (let i = 0; i < 120; i++) loco.update(frame(), 1 / 60);
    const settled = loco.phase;
    for (let i = 0; i < 30; i++) loco.update(frame(), 1 / 60);
    expect(loco.phase).toBeCloseTo(settled, 3);
    expect(Math.abs(settled % Math.PI) < 0.01 || Math.abs((settled % Math.PI) - Math.PI) < 0.01).toBe(true);
    expect(walking).toBeGreaterThan(idle);
  });

  it('leans more with speed and with load', () => {
    const run = (f: Partial<LocomotionFrame>): number => {
      const { model, loco } = setup();
      for (let i = 0; i < 120; i++) loco.update(frame(f), 1 / 60);
      return model.rig.rotation.x;
    };
    const slow = run({ speed: 1 });
    const fast = run({ speed: 5.5 });
    const loaded = run({ speed: 1, load01: 1 });
    expect(fast).toBeGreaterThan(slow);
    expect(loaded).toBeGreaterThan(slow);
    expect(fast).toBeLessThan(0.3);
  });

  it('stumbles for 0.7 s and ignores repeat calls', () => {
    const { model, loco } = setup();
    loco.update(frame({ speed: 3 }), 1 / 60);
    loco.stumble();
    expect(loco.stumbling).toBe(true);
    let peak = 0;
    for (let i = 0; i < 24; i++) {
      loco.update(frame({ speed: 3 }), 1 / 60);
      peak = Math.max(peak, model.rig.rotation.x);
      loco.stumble();
    }
    expect(loco.stumbling).toBe(true);
    expect(peak).toBeGreaterThan(0.4);
    for (let i = 0; i < 24; i++) loco.update(frame({ speed: 3 }), 1 / 60);
    expect(loco.stumbling).toBe(false);
  });

  it('eases to a stop without jumping the legs', () => {
    const { model, loco } = setup();
    for (let i = 0; i < 90; i++) loco.update(frame({ speed: 3 }), 1 / 60);
    let prev = model.legs!.left.rotation.x;
    let maxJump = 0;
    for (let i = 0; i < 60; i++) {
      loco.update(frame(), 1 / 60);
      const a = model.legs!.left.rotation.x;
      maxJump = Math.max(maxJump, Math.abs(a - prev));
      prev = a;
    }
    expect(maxJump).toBeLessThan(0.15);
    expect(Math.abs(prev)).toBeLessThan(0.05);
  });

  it('plants feet on terrain without throwing', () => {
    const model = createGnomeModel(GNORMAN_LOOK);
    const loco = createLocomotion(model, { heightAt: (x) => x * 0.2 });
    for (let i = 0; i < 30; i++) {
      model.rig.position.y = 0;
      loco.update(frame({ speed: 3, groundY: 0 }), 1 / 60);
      expect(Math.abs(model.rig.position.y)).toBeLessThanOrEqual(0.16);
    }
  });
});
