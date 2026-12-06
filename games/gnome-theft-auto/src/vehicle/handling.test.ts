// Handling: the config builder, the per-vehicle profiles and ranges, and headless drives that every ground vehicle must survive in every mode.
import { describe, expect, it } from 'vitest';
import {
  PRESETS, TUNING_PARAMS, VehicleController, neutralTuning, qRotate, retuneDirectDrive, scaleConfig, v3, withOverrides,
  type VehicleConfig,
} from '@lawn/vehicle';
import { VEHICLES } from '../config';
import { DEALERS } from '../dealers/config';
import {
  LEAN_CAP, LEAN_MAX, PROFILES, REFERENCE_RADIUS, TUNES, comHeightFor, profileFor, rangeFor, riderLean, stockSetup, tuneById, vehicleConfig,
  clampSetup, HANDLING_KNOBS, type Tune,
} from './handling';
import { GLAZE_KINDS } from '../glaze/glazeStore';
import type { VehicleKind } from '../types';

const GROUND: VehicleKind[] = [
  'push-bike', 'ride-on', 'zero-turn', 'combine',
  'lowrider', 'boot-float', 'snail-coach', 'mulch-spreader', 'hoa-van',
];
const SIM_MODES: Tune[] = TUNES.filter((t) => !t.arcade);
const GROUND_AT = (kind: VehicleKind) => VEHICLES[kind];

const tiltDeg = (c: VehicleController): number => (Math.acos(Math.min(1, qRotate(c.body.quat, v3(0, 1, 0)).y)) * 180) / Math.PI;

/** Drive `kind` from `frac` of top speed: steer / handbrake for `hold` seconds after 0.5 s, then release for `after` seconds. */
function drive(kind: VehicleKind, tune: Tune, o: { frac: number; steer: number; handbrake: number; hold: number; after: number }) {
  const spec = GROUND_AT(kind);
  const c = new VehicleController(vehicleConfig(spec, tune));
  c.place(v3(0, 0, 0), 0, spec.maxSpeed * o.frac);
  let maxTilt = 0, maxRear = 0, maxSpeed = 0, finite = true;
  const total = 0.5 + o.hold + o.after;
  for (let i = 0; i < total * 60; i++) {
    const t = i / 60, on = t > 0.5 && t < 0.5 + o.hold;
    c.update(1 / 60, { steer: on ? o.steer : 0, throttle: 1, brake: 0, handbrake: on ? o.handbrake : 0, source: 'stick' });
    maxTilt = Math.max(maxTilt, tiltDeg(c));
    maxRear = Math.max(maxRear, Math.abs(c.telemetry.rearSlipAngle));
    maxSpeed = Math.max(maxSpeed, c.telemetry.speed);
    finite &&= [c.body.pos, c.body.vel, c.body.angVel].every((v) => Number.isFinite(v.x + v.y + v.z));
  }
  return { maxTilt, maxRear, maxSpeed, finite, spec };
}

describe('config builder', () => {
  // The pipeline before profiles existed: mode family -> scaled to size -> retuned to top speed and pickup -> direct drive.
  const legacy = (kind: VehicleKind, tune: Tune): VehicleConfig => {
    const spec = GROUND_AT(kind);
    let cfg = scaleConfig(withOverrides(PRESETS[tune.base], tune.over ?? {}), spec.radius / REFERENCE_RADIUS, { suspension: 'geometric' });
    cfg = retuneDirectDrive(cfg, spec.maxSpeed, spec.accel);
    return withOverrides(cfg, { drivetrain: { mode: 'DirectDrive' }, mobileInput: { autoAccelerate: false } });
  };
  for (const tune of SIM_MODES) for (const kind of GROUND) {
    it(`a neutral setup reproduces the old config: ${tune.id} / ${kind}`, () => {
      // A kind with no profile has no ranges, so the neutral setup is not clamped.
      const spec = { ...GROUND_AT(kind), kind: 'whirligig' as const };
      expect(vehicleConfig(spec, tune, neutralTuning())).toEqual(legacy(kind, tune));
    });
  }

  it('stock setups differ per vehicle and stay inside their own ranges', () => {
    for (const kind of GROUND) {
      const stock = stockSetup(kind);
      for (const p of TUNING_PARAMS) {
        const [lo, hi] = rangeFor(kind, p.id);
        expect(stock[p.id]).toBeGreaterThanOrEqual(lo);
        expect(stock[p.id]).toBeLessThanOrEqual(hi);
      }
    }
    expect(stockSetup('combine').steering).toBeLessThan(stockSetup('zero-turn').steering);
  });

  it('a garage cannot push a vehicle outside its ranges (a combine is not a drift car)', () => {
    const c = clampSetup('combine', { balance: -0.5, handbrake: 2, steering: 5 });
    expect(c.balance).toBeGreaterThanOrEqual(0.1);
    expect(c.handbrake).toBeLessThanOrEqual(1);
    expect(c.steering).toBeLessThanOrEqual(1.1);
    expect(rangeFor('zero-turn', 'balance')[0]).toBeLessThan(rangeFor('combine', 'balance')[0]);
  });

  it('every ground vehicle has a profile', () => {
    for (const kind of GROUND) expect(PROFILES[kind]).toBeDefined();
  });
});

describe('every ground vehicle survives every mode', () => {
  for (const tune of SIM_MODES) for (const kind of GROUND) {
    it(`${tune.id} / ${kind}: full lock plus handbrake at top speed does not flip or blow up`, () => {
      const r = drive(kind, tune, { frac: 1, steer: 1, handbrake: 1, hold: 3, after: 3 });
      expect(r.finite).toBe(true);
      expect(r.maxTilt).toBeLessThan(60);
      expect(r.maxSpeed).toBeLessThan(r.spec.maxSpeed * 1.3);
    });
    it(`${tune.id} / ${kind}: a hard slalom does not flip`, () => {
      const spec = GROUND_AT(kind);
      const c = new VehicleController(vehicleConfig(spec, tune));
      c.place(v3(0, 0, 0), 0, spec.maxSpeed * 0.9);
      let worst = 0;
      for (let i = 0; i < 60 * 8; i++) {
        c.update(1 / 60, { steer: Math.sin(i / 60 * 2.5) > 0 ? 1 : -1, throttle: 1, brake: 0, handbrake: 0, source: 'keyboard' });
        worst = Math.max(worst, tiltDeg(c));
      }
      expect(worst).toBeLessThan(60);
    });
  }
});

describe('ride height', () => {
  const LIMITS = TUNING_PARAMS.find((p) => p.id === 'comHeight')!;
  it('is neutral at 0 for the ride-on (its stock comHeight is 1)', () => {
    expect(comHeightFor('ride-on', 0)).toBe(1);
  });
  it('-1 lowers the centre of mass and +1 raises it', () => {
    for (const kind of GLAZE_KINDS) {
      expect(comHeightFor(kind, -1)).toBeLessThan(comHeightFor(kind, 0));
      expect(comHeightFor(kind, 1)).toBeGreaterThan(comHeightFor(kind, 0));
    }
  });
  it('stays within the global tuning limits for every model and ride height', () => {
    for (const kind of GLAZE_KINDS) {
      for (let r = -1; r <= 1; r += 0.05) {
        const h = comHeightFor(kind, r);
        expect(h).toBeGreaterThanOrEqual(LIMITS.min);
        expect(h).toBeLessThanOrEqual(LIMITS.max);
      }
    }
  });
  it('changes the chassis centre-of-mass height in the driving model', () => {
    const tune = tuneById('casual')!;
    const low = vehicleConfig(VEHICLES['ride-on'], tune, stockSetup('ride-on'), -1);
    const high = vehicleConfig(VEHICLES['ride-on'], tune, stockSetup('ride-on'), 1);
    expect(low.chassis.comHeightM).toBeLessThan(high.chassis.comHeightM);
  });
  it('leaves the garage knobs without comHeight', () => {
    expect(HANDLING_KNOBS.some((p) => p.id === 'comHeight')).toBe(false);
    expect(HANDLING_KNOBS).toHaveLength(TUNING_PARAMS.length - 1);
  });
});

describe('vehicles feel different', () => {
  const slide = (kind: VehicleKind) => drive(kind, tuneById('casual')!, { frac: 0.7, steer: 1, handbrake: 1, hold: 1, after: 2 }).maxRear;
  it('the handbrake kicks the zero-turn tail out further than the ride-on, and the combine barely at all', () => {
    expect(slide('zero-turn')).toBeGreaterThan(slide('ride-on'));
    expect(slide('ride-on')).toBeGreaterThan(slide('combine') * 2);
  });
});

describe('rider weight shift', () => {
  const ride = profileFor('ride-on');
  it('leans the rider to the outside of a turn: a left turn (negative sideways accel) leans them right (positive)', () => {
    expect(riderLean(-14, ride)).toBeGreaterThan(0);
    expect(riderLean(14, ride)).toBeLessThan(0);
    expect(riderLean(0, ride)).toBeCloseTo(0);
  });
  it('is a subtle lean, capped', () => {
    expect(Math.abs(riderLean(14, ride))).toBeCloseTo(LEAN_MAX);
    expect(Math.abs(riderLean(1000, profileFor('push-bike')))).toBeLessThanOrEqual(LEAN_CAP);
    expect(Math.abs(riderLean(14, ride))).toBeLessThan(0.2);
  });
  it('is bigger on the bike than the combine', () => {
    expect(Math.abs(riderLean(10, profileFor('push-bike')))).toBeGreaterThan(Math.abs(riderLean(10, profileFor('combine'))));
  });
});

// ---- Keyboard feel (G7#6) and profile coverage (G7#8) -----------------------------------------------------------------
const isGround = (kind: VehicleKind): boolean => {
  const s = VEHICLES[kind];
  return !s.flies && !s.boat && !s.stand && !s.air;
};
const GROUND_ALL = (Object.keys(VEHICLES) as VehicleKind[]).filter((k) => isGround(k) && PROFILES[k]);

/** 0 to 90 % of top speed from rest, stock setup, keyboard, straight: seconds (Infinity if never). */
function zeroTo90(kind: VehicleKind, tune: Tune): number {
  const spec = VEHICLES[kind];
  const c = new VehicleController(vehicleConfig(spec, tune));
  c.place(v3(0, 0, 0), 0, 0);
  for (let i = 0; i < 60 * 25; i++) {
    c.update(1 / 60, { steer: 0, throttle: 1, brake: 0, handbrake: 0, source: 'keyboard' });
    if (c.telemetry.forwardSpeed >= spec.maxSpeed * 0.9) return (i + 1) / 60;
  }
  return Infinity;
}

/** Hold full keyboard lock and throttle for 3 s from 0.9 of top speed: worst sideslip (rad) and the final forward speed. */
function fullLock(kind: VehicleKind, tune: Tune): { slip: number; fwd: number } {
  const spec = VEHICLES[kind];
  const c = new VehicleController(vehicleConfig(spec, tune));
  c.place(v3(0, 0, 0), 0, spec.maxSpeed * 0.9);
  let slip = 0;
  for (let i = 0; i < 60 * 3; i++) {
    c.update(1 / 60, { steer: 1, throttle: 1, brake: 0, handbrake: 0, source: 'keyboard' });
    slip = Math.max(slip, Math.abs(c.telemetry.sideslip));
  }
  return { slip, fwd: c.telemetry.forwardSpeed };
}

describe('profile coverage', () => {
  it('every kind a dealer sells that drives on the ground has a PROFILES row', () => {
    const kinds = new Set<VehicleKind>();
    for (const d of Object.values(DEALERS)) for (const s of d.stock) {
      const spec = VEHICLES[s.kind as VehicleKind];
      if (spec && isGround(spec.kind)) kinds.add(spec.kind);
    }
    expect(kinds.size).toBeGreaterThan(10);
    for (const k of kinds) expect(PROFILES[k], k).toBeDefined();
    for (const k of ['cone-van', 'golf-cart', 'taxi'] as VehicleKind[]) expect(PROFILES[k], k).toBeDefined();
  });
});

describe('keyboard feel', () => {
  const KINDS = [...new Set<VehicleKind>([...GROUND_ALL, 'ride-on', 'golf-cart', 'taxi', 'cone-van'])];
  for (const id of ['casual', 'hybrid']) {
    it(`${id}: no stock ground vehicle spins at keyboard full lock`, () => {
      const tune = tuneById(id)!;
      for (const kind of KINDS) {
        const r = fullLock(kind, tune);
        expect(r.slip, `${kind} sideslip`).toBeLessThan(0.6);
        expect(r.fwd, `${kind} forward speed`).toBeGreaterThan(0);
      }
    });
  }
  it('simcade reaches 90 % of top speed within 6 s for every ground vehicle', () => {
    const tune = tuneById('simcade')!;
    for (const kind of KINDS) expect(zeroTo90(kind, tune), kind).toBeLessThan(6);
  });
});
