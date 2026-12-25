import { describe, expect, it } from 'vitest';
import { MOVE } from '../config';
import { knockPlayer, stepMove } from './move';
import { newPlayer, type InputFrame, type PlayerState } from './types';

const DT = 1 / 60;
type Ground = { heightAt(x: number, z: number): number; slopeAt(x: number, z: number): number };
const flat: Ground = { heightAt: () => 0, slopeAt: () => 0 };

function input(over: Partial<InputFrame> = {}): InputFrame {
  return {
    moveX: 0, moveY: 0, lookX: 0, lookY: 0,
    sprint: false, crouch: false, jumpVault: false, use: false, attack: false, aim: false,
    map: false, board: false, enterExit: false,
    steer: 0, throttle: 0, brake: 0, handbrake: false, source: 'keyboard',
    ...over,
  };
}

function run(p: PlayerState, inp: InputFrame, secs: number, ground = flat, camYaw?: number): void {
  const n = Math.round(secs / DT);
  for (let i = 0; i < n; i++) stepMove(p, inp, DT, ground, camYaw);
}

function timeTo(p: PlayerState, inp: InputFrame, pred: (p: PlayerState) => boolean, maxS = 10): number {
  for (let i = 0; i < maxS / DT; i++) {
    stepMove(p, inp, DT, flat);
    if (pred(p)) return (i + 1) * DT;
  }
  return Infinity;
}

const jog = () => input({ moveY: 1 });
const sprint = () => input({ moveY: 1, sprint: true });

describe('stepMove', () => {
  it('speedMul 0.5 halves the top speed reached', () => {
    const full = newPlayer(1, 0, 0);
    run(full, jog(), 4);
    const hurt = newPlayer(2, 0, 0);
    hurt.speedMul = 0.5;
    run(hurt, jog(), 4);
    expect(hurt.speed).toBeCloseTo(full.speed * 0.5, 2);
  });

  it('(a) jog reaches 95% of top speed in a believable time', () => {
    const t = timeTo(newPlayer(1, 0, 0), jog(), (p) => p.speed >= 0.95 * MOVE.jog);
    expect(t).toBeLessThanOrEqual(1.3);
    expect(t).toBeGreaterThanOrEqual(0.35);
  });

  it('(b) sprint takes longer to reach than jog', () => {
    const tj = timeTo(newPlayer(1, 0, 0), jog(), (p) => p.speed >= 0.95 * MOVE.jog);
    const ts = timeTo(newPlayer(1, 0, 0), sprint(), (p) => p.speed >= 0.95 * MOVE.sprint);
    expect(ts).toBeGreaterThan(tj);
  });

  it('(c) releasing the stick at jog plants the feet', () => {
    const p = newPlayer(1, 0, 0);
    run(p, jog(), 3);
    const t = timeTo(p, input(), (q) => q.speed === 0);
    expect(t).toBeLessThanOrEqual(MOVE.stopS * 1.5);
    expect(t).toBeGreaterThanOrEqual(MOVE.stopS * 0.5);
  });

  it('(d) turns are rate limited and wider at speed', () => {
    const turnTime = (p: PlayerState, startYaw: number): number => {
      const inp = input({ moveX: 1 }); // 90 degrees from the camera forward (fixed at startYaw)
      let prev = p.yaw;
      let maxRate = 0;
      for (let i = 0; i < 6 / DT; i++) {
        stepMove(p, inp, DT, flat, startYaw);
        maxRate = Math.max(maxRate, Math.abs(p.yaw - prev) / DT);
        prev = p.yaw;
        if (Math.abs(p.yaw - startYaw) >= Math.PI / 2 - 0.01) return (i + 1) * DT + maxRate * 0;
      }
      return Infinity;
    };
    const rest = newPlayer(1, 0, 0);
    const tRest = turnTime(rest, 0);
    // sprint then turn
    const fast = newPlayer(1, 0, 0);
    run(fast, sprint(), 3, flat, 0);
    expect(fast.speed).toBeGreaterThan(0.9 * MOVE.sprint);
    const tFast = turnTime(fast, 0);
    expect(tFast).toBeGreaterThan(tRest);

    // per-step yaw change bounds
    const a = newPlayer(1, 0, 0);
    let prev = a.yaw;
    for (let i = 0; i < 120; i++) {
      stepMove(a, input({ moveX: 1 }), DT, flat, 0);
      expect(Math.abs(a.yaw - prev) / DT).toBeLessThanOrEqual(MOVE.turnRateLow + 1e-6);
      prev = a.yaw;
    }
    const b = newPlayer(1, 0, 0);
    run(b, sprint(), 3, flat, 0);
    prev = b.yaw;
    for (let i = 0; i < 2; i++) { // the first moments of the turn; braking into it then frees the rate
      stepMove(b, input({ moveX: 1, sprint: true }), DT, flat, 0);
      expect(Math.abs(b.yaw - prev) / DT).toBeLessThanOrEqual(MOVE.turnRateHigh + 0.5);
      prev = b.yaw;
    }
  });

  it('(e) a heavy pack lowers top speed; 8 kg is free', () => {
    const top = (kg: number): number => {
      const p = newPlayer(1, 0, 0);
      p.loadKg = kg;
      run(p, sprint(), 4);
      return p.speed;
    };
    expect(top(30)).toBeLessThan(top(0));
    expect(top(8)).toBeCloseTo(top(0), 9);
  });

  it('(f) uphill is slower than flat, downhill faster', () => {
    const speedOn = (g: { heightAt(x: number, z: number): number; slopeAt(x: number, z: number): number }): number => {
      const p = newPlayer(1, 0, 0);
      run(p, jog(), 3, g);
      return p.speed;
    };
    const up = speedOn({ heightAt: (_x, z) => 0.4 * z, slopeAt: () => 0.4 });
    const down = speedOn({ heightAt: (_x, z) => -0.4 * z, slopeAt: () => 0.4 });
    const level = speedOn(flat);
    expect(up).toBeLessThan(level);
    expect(down).toBeGreaterThan(level);
  });

  it('(g) the stick is relative to the camera', () => {
    const p = newPlayer(1, 0, 0);
    run(p, jog(), 3, flat, Math.PI / 2);
    expect(p.pos.x).toBeGreaterThan(3);
    expect(Math.abs(p.pos.z)).toBeLessThan(p.pos.x);
  });

  it('(h) vault at jog hops and lands; at rest it does nothing', () => {
    const p = newPlayer(1, 0, 0);
    run(p, jog(), 2);
    stepMove(p, input({ moveY: 1, jumpVault: true }), DT, flat);
    let maxY = p.pos.y;
    let landedAt = Infinity;
    for (let i = 1; i < 60; i++) {
      stepMove(p, jog(), DT, flat);
      maxY = Math.max(maxY, p.pos.y);
      if (p.vaultT === 0 && landedAt === Infinity) landedAt = (i + 1) * DT;
    }
    expect(maxY).toBeGreaterThan(0.3);
    expect(landedAt).toBeLessThanOrEqual(0.7);
    expect(p.pos.y).toBe(0);

    const q = newPlayer(1, 0, 0);
    for (let i = 0; i < 40; i++) stepMove(q, input({ jumpVault: true }), DT, flat);
    expect(q.pos.y).toBe(0);
    expect(q.vaultT).toBe(0);
  });

  it('(i) a near-reverse at full sprint stumbles', () => {
    const p = newPlayer(1, 0, 0);
    run(p, sprint(), 3, flat, 0);
    expect(p.stumbleT).toBe(0);
    stepMove(p, input({ moveY: -1, sprint: true }), DT, flat, 0);
    expect(p.stumbleT).toBeGreaterThan(0);
    expect(p.speed).toBeLessThan(0.5 * MOVE.sprint);
  });

  it('(j) is deterministic', () => {
    const go = (): PlayerState => {
      const p = newPlayer(1, 0, 0);
      for (let i = 0; i < 300; i++) {
        stepMove(p, input({ moveX: Math.sin(i / 20), moveY: 1, sprint: i % 90 < 40, jumpVault: i % 77 === 0 }), DT, flat, i / 100);
      }
      return p;
    };
    expect(go().pos).toEqual(go().pos);
  });
});

describe('knockPlayer', () => {
  it('shoves the player, clamps to 10 m/s, and the shove decays to rest', () => {
    const p = newPlayer(1, 0, 0);
    knockPlayer(p, 30, 0);
    expect(p.knockX).toBe(10);
    stepMove(p, input(), DT, flat);
    expect(p.pos.x).toBeCloseTo(10 * DT, 3);
    run(p, input(), 3, flat);
    expect(p.knockX).toBe(0);
    expect(p.knockZ).toBe(0);
    expect(p.pos.x).toBeGreaterThan(1.1);
    expect(p.pos.x).toBeLessThan(1.4);
  });

  it('no knock leaves the old behaviour unchanged', () => {
    const a = newPlayer(1, 0, 0);
    const b = newPlayer(1, 0, 0);
    b.knockX = 0;
    b.knockZ = 0;
    run(a, input({ moveY: 1 }), 1, flat);
    run(b, input({ moveY: 1 }), 1, flat);
    expect(a.knockX).toBeUndefined();
    expect(b.pos).toEqual(a.pos);
  });
});
