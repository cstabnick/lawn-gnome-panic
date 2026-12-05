// Quest sim: the passenger-shoot solver on a throwaway objective: seated in seat 1, wreck two chasers, ride to a stop.
import '../globals';
import { describe, expect, it } from 'vitest';
import { SIDE_VALVE } from '../../config';
import type { ObjectiveDef } from '../../quests/types';
import { buildSimWorld } from '../harness';
import { objectiveSession, TEST_QUEST } from '../testkit';
import { stepDone } from '../util';
import { passengerShootSolver } from './passengerShoot';

describe('passenger-shoot solver', () => {
  const sim = buildSimWorld();

  it('seats the player in seat 1, counts two wrecked chasers and parks at the end', async () => {
    const x = SIDE_VALVE.bay.x;
    const z = SIDE_VALVE.bay.z;
    const obj: Extract<ObjectiveDef, { kind: 'passenger-shoot' }> = {
      kind: 'passenger-shoot',
      text: 'Shoot the chasers.',
      driverName: 'Pip',
      driverWho: 'pip',
      rideKind: 'ride-on',
      start: [x, z, 0],
      route: [[x, z], [x, z + 80], [x + 60, z + 80]],
      speed: 12,
      chaserKind: 'zero-turn',
      chasers: 2,
      kills: 2,
      range: 40,
      endAt: [x + 60, z + 80],
      hint: 'the end of the road',
    };
    const s = await objectiveSession(sim, obj);
    try {
      await passengerShootSolver.solve(obj, s, { questId: TEST_QUEST, step: 0, budget: 240 });
      expect(stepDone(s, TEST_QUEST, 0)).toBe(true);
      expect(s.player.vehicle).toBeNull(); // put on foot when the ride stopped
    } finally {
      s.dispose();
    }
  }, 120_000);
});
