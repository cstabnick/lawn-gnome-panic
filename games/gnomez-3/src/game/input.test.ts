import { describe, expect, it } from 'vitest';
import { driveKeys, keyboardAxes, radialDeadzone, touchStick } from './input';

describe('radialDeadzone', () => {
  it('returns zero inside the deadzone', () => {
    expect(radialDeadzone(0.1, 0.1, 0.15)).toEqual({ x: 0, y: 0 });
  });

  it('reaches magnitude 1 at full tilt, keeping direction', () => {
    const v = radialDeadzone(1, 0, 0.15);
    expect(v.x).toBeCloseTo(1, 9);
    expect(v.y).toBeCloseTo(0, 9);
  });

  it('rescales the range past the deadzone linearly', () => {
    // magnitude 0.575 with deadzone 0.15 is halfway through (0.575 - 0.15) / 0.85 = 0.5
    const v = radialDeadzone(0.575, 0, 0.15);
    expect(v.x).toBeCloseTo(0.5, 9);
    expect(v.y).toBeCloseTo(0, 9);
  });

  it('never exceeds magnitude 1, even for an out-of-range input', () => {
    const v = radialDeadzone(3, 4, 0.15);
    expect(Math.hypot(v.x, v.y)).toBeLessThanOrEqual(1 + 1e-9);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1, 9);
  });
});

describe('keyboardAxes', () => {
  it('maps W to forward and D to right', () => {
    expect(keyboardAxes(new Set(['KeyW']), false)).toEqual({ x: 0, y: 1 });
    expect(keyboardAxes(new Set(['KeyD']), false)).toEqual({ x: 1, y: 0 });
  });

  it('maps the arrow keys the same way as WASD', () => {
    expect(keyboardAxes(new Set(['ArrowUp']), false)).toEqual({ x: 0, y: 1 });
    expect(keyboardAxes(new Set(['ArrowLeft']), false)).toEqual({ x: -1, y: 0 });
    expect(keyboardAxes(new Set(['ArrowDown']), false)).toEqual({ x: 0, y: -1 });
  });

  it('normalises a diagonal to unit length', () => {
    const v = keyboardAxes(new Set(['KeyW', 'KeyD']), false);
    expect(Math.hypot(v.x, v.y)).toBeCloseTo(1, 9);
    expect(v.x).toBeCloseTo(Math.SQRT1_2, 9);
    expect(v.y).toBeCloseTo(Math.SQRT1_2, 9);
  });

  it('cancels opposite keys', () => {
    expect(keyboardAxes(new Set(['KeyA', 'KeyD']), false)).toEqual({ x: 0, y: 0 });
  });

  it('scales to 0.4 while walking', () => {
    const v = keyboardAxes(new Set(['KeyW']), true);
    expect(v.y).toBeCloseTo(0.4, 9);
    expect(v.x).toBe(0);
  });

  it('returns zero with no keys held', () => {
    expect(keyboardAxes(new Set(), false)).toEqual({ x: 0, y: 0 });
  });
});

describe('touchStick', () => {
  it('gives forward (+y) for a drag up the screen', () => {
    const v = touchStick(0, -56, 56, 0.1);
    expect(v.x).toBeCloseTo(0, 9);
    expect(v.y).toBeCloseTo(1, 9);
  });

  it('gives backward (-y) for a drag down the screen', () => {
    expect(touchStick(0, 56, 56, 0.1).y).toBeCloseTo(-1, 9);
  });

  it('clamps a drag past the radius to magnitude 1', () => {
    const v = touchStick(500, 0, 56, 0.1);
    expect(v.x).toBeCloseTo(1, 9);
    expect(v.y).toBeCloseTo(0, 9);
  });

  it('is zero inside the deadzone', () => {
    // 3 px of a 56 px radius is about 0.05, under the 10 percent deadzone
    expect(touchStick(3, 0, 56, 0.1)).toEqual({ x: 0, y: 0 });
  });

  it('is zero with no offset', () => {
    expect(touchStick(0, 0, 56, 0.1)).toEqual({ x: 0, y: 0 });
  });
});

describe('driveKeys', () => {
  it('steers with A/D and the arrows', () => {
    expect(driveKeys(new Set(['KeyD'])).steer).toBe(1);
    expect(driveKeys(new Set(['ArrowLeft'])).steer).toBe(-1);
    expect(driveKeys(new Set(['KeyA', 'KeyD'])).steer).toBe(0);
  });

  it('throttles on W/Up and brakes on S/Down', () => {
    expect(driveKeys(new Set(['KeyW']))).toMatchObject({ throttle: 1, brake: 0 });
    expect(driveKeys(new Set(['ArrowDown']))).toMatchObject({ throttle: 0, brake: 1 });
  });

  it('holds the handbrake while Space is down', () => {
    expect(driveKeys(new Set(['Space'])).handbrake).toBe(true);
    expect(driveKeys(new Set()).handbrake).toBe(false);
  });
});
