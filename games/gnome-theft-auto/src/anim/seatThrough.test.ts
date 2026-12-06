// W4-12: the seated body must not go back through the seat when the vehicle accelerates. Gets the real player into a
// vehicle (mount sequence, drawMount), then runs the riding frame loop (updateRiding) while the vehicle speeds up from
// 0 to 10 m/s over 3 s, and watches the rig's rotation.x (negative = leaning back into the seat back).
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GNORMAN_LOOK } from '@lawn/gnome';
import { SEAT_LEAN_MAX, VEHICLES } from '../config';
import { beginMount, stepMount } from '../vehicle/mount';
import { createPlayer } from '../player';
import type { Vehicle, VehicleKind } from '../types';

const DT = 1 / 60;
/** Head height above the hips (m), to turn a lean into a distance behind the seat back. */
const TORSO = 0.9;
const ACCEL_FRAMES = 3 / DT;

function fakeVehicle(kind: VehicleKind): Vehicle {
  return {
    id: 1, kind, spec: VEHICLES[kind], x: 0, y: 0, z: 0, yaw: 0, speed: 0, vy: 0, driver: 'none', tint: 0,
    object: new THREE.Group(), rider: null, riderLook: null, wheelSpin: 0, steerVis: 0, hp: 1, damage: 0, lastHit: 0,
  } as unknown as Vehicle;
}

/** Gets in, then rides 3 s (accelerating to 10 m/s, or standing still) plus 2 s more. Returns the most backward rig.rotation.x. */
function ride(kind: VehicleKind, accelerate: boolean): { minX: number; minFrame: number; final: number; backCm: number } {
  const player = createPlayer(new THREE.Scene(), GNORMAN_LOOK);
  const v = fakeVehicle(kind);
  const seq = beginMount('enter', v, { x: 3, y: 0, z: -3 });
  let seated = false;
  for (let i = 0; i < 20 / DT && !seq.done; i++) {
    const f = stepMount(seq, DT);
    player.drawMount(f.pose, DT, v, 0);
    seated = f.pose.seated;
  }
  expect(seated).toBe(true);
  player.enter(v, 0);
  let minX = 0, minFrame = -1, final = 0;
  for (let i = 0; i < ACCEL_FRAMES + 120; i++) {
    v.speed = accelerate ? Math.min(10, (i / ACCEL_FRAMES) * 10) : 0;
    player.updateRiding(DT, 0, false);
    final = player.model.rig!.rotation.x;
    if (final < minX) { minX = final; minFrame = i; }
  }
  return { minX, minFrame, final, backCm: Math.round(TORSO * Math.sin(Math.max(0, -minX)) * 100) };
}

const KINDS: VehicleKind[] = ['golf-cart', 'lowrider', 'taxi', 'ride-on', 'hoa-van', 'euro-hatch', 'pot-rod', 'wespa'];

describe('seated body under acceleration', () => {
  for (const kind of KINDS) {
    it(`${kind}: accelerating never leans the rider back past the seat back`, () => {
      const still = ride(kind, false);
      const fast = ride(kind, true);
      // The seat may push the body back only up to SEAT_LEAN_MAX; a driving style's own lean-back is its business.
      expect(fast.minX).toBeGreaterThanOrEqual(Math.min(still.minX, -SEAT_LEAN_MAX) - 1e-6);
    });
  }
});
