import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { GnomeModel } from '@lawn/gnome';
import { SEAT_LEAN_MAX } from '../config';
import { newSeatWeight, stepSeatWeight } from './seatWeight';
import { createRideAnimator } from './rideAuto';

const DT = 1 / 60;

describe('seat weight', () => {
  it('stays at zero with no motion', () => {
    const s = newSeatWeight();
    for (let i = 0; i < 300; i++) expect(stepSeatWeight(s, 0, DT)).toBe(0);
  });

  it('a stop leans forward, then settles back near zero', () => {
    const s = newSeatWeight();
    let peak = 0;
    for (let i = 0; i < 60; i++) peak = Math.max(peak, stepSeatWeight(s, 8, DT)); // braking for a second
    expect(peak).toBeGreaterThan(0.05);
    expect(peak).toBeLessThanOrEqual(SEAT_LEAN_MAX * 1.3);
    let lean = 0;
    for (let i = 0; i < 240; i++) lean = stepSeatWeight(s, 0, DT); // stopped
    expect(Math.abs(lean)).toBeLessThan(0.005);
  });

  it('survives a long frame', () => {
    const s = newSeatWeight();
    const lean = stepSeatWeight(s, 30, 0.5);
    expect(Number.isFinite(lean)).toBe(true);
    expect(Math.abs(lean)).toBeLessThan(1);
  });

  it('pushes back a little when speeding up', () => {
    const s = newSeatWeight();
    let low = 0;
    for (let i = 0; i < 60; i++) low = Math.min(low, stepSeatWeight(s, -6, DT));
    expect(low).toBeLessThan(0);
    expect(low).toBeGreaterThan(-SEAT_LEAN_MAX);
  });
});

// Passenger seat lean (seat >= 1). NPC cars carry no passengers today, so this drives the seat-agnostic path: the lean
// goes to whichever rider has a speed in its info, not only the driver.
describe('passenger seat lean', () => {
  const fakeRider = (): GnomeModel => ({
    arms: { left: new THREE.Object3D(), right: new THREE.Object3D() },
    legs: { left: new THREE.Object3D(), right: new THREE.Object3D() },
    rig: new THREE.Object3D(),
  }) as unknown as GnomeModel;
  const ride = (speed: number) => ({
    kind: 'golf-cart', flies: false, fixedWing: false, boat: false, closed: false, seat: 1, speedFrac: 0.5, seed: 7, speed,
  });

  it('leans forward when the cart stops, then settles back to the seated pose', () => {
    const braked = createRideAnimator();
    // A reference rider on the same ride that never brakes: same animation clock, so its rig.rotation.x is the seated pose
    // with no seat lean (golf-cart-passenger's body sways a little on its own, so "zero" is not the right baseline).
    const cruise = createRideAnimator();
    const a = fakeRider();
    const b = fakeRider();
    for (let i = 0; i < 30; i++) {
      braked.update(a, ride(10), DT);
      cruise.update(b, ride(10), DT);
    }
    for (let i = 0; i < 6; i++) {
      braked.update(a, ride(0), DT);
      cruise.update(b, ride(10), DT);
    }
    expect(a.rig!.rotation.x - b.rig!.rotation.x).toBeGreaterThan(0.02);

    for (let i = 0; i < 120; i++) {
      braked.update(a, ride(0), DT);
      cruise.update(b, ride(10), DT);
    }
    expect(Math.abs(a.rig!.rotation.x - b.rig!.rotation.x)).toBeLessThan(0.02);
  });
});
