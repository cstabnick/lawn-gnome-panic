// Regression for the first play-test: troopers saw the player on the first frame, and an alert never ended.
// Runs the real drain stage through stepWorld.
import { describe, it, expect } from 'vitest';
import type { GameEvent, InputState, World } from '../types';
import { STAGES, STAGE_ORDER } from './stages';
import { createWorld, stepWorld } from './world';

const DT = 1 / 60;

function idle(over: Partial<InputState> = {}): InputState {
  return {
    moveX: 0, moveZ: 0, crawl: false, ornament: false, actPressed: false, throwPressed: false,
    radioPressed: false, pausePressed: false, advancePressed: false, skipPressed: false, ...over,
  };
}

/** Steps the world for `seconds` with the same input; returns every event. */
function run(world: World, seconds: number, input: InputState = idle()): GameEvent[] {
  const events: GameEvent[] = [];
  for (let t = 0; t < seconds; t += DT) events.push(...stepWorld(world, input, DT));
  return events;
}

describe('play-through', () => {
  for (const id of STAGE_ORDER.filter((s) => !STAGES[s].boss)) {
    it(`${id}: standing still at the start for 20 s raises no suspicion`, () => {
      const world = createWorld(STAGES[id]);
      const events = run(world, 20);
      expect(events.filter((e) => e.type === 'suspicious' || e.type === 'alert')).toEqual([]);
      expect(world.phase).toBe('sneaking');
    });
  }

  it('drain: an alert ends once the player breaks line of sight and waits in the start pocket', () => {
    const world = createWorld(STAGES.drain);
    const start = { x: world.player.x, z: world.player.z };
    run(world, 3);
    // Step into the first trooper's view: 2 units in front of him.
    const g = world.guards.find((x) => x.kind === 'guard')!;
    let alerted = false;
    for (let t = 0; t < 10 && !alerted; t += DT) {
      world.player.x = g.x + Math.sin(g.facing) * 2;
      world.player.z = g.z + Math.cos(g.facing) * 2;
      alerted = stepWorld(world, idle(), DT).some((e) => e.type === 'alert');
    }
    expect(alerted).toBe(true);
    // Break line of sight: back behind the hedges at the start, then wait.
    world.player.x = start.x;
    world.player.z = start.z;
    const events = run(world, 30);
    expect(world.player.dead).toBe(false);
    expect(events.some((e) => e.type === 'evasion')).toBe(true);
    expect(events.some((e) => e.type === 'sneaking')).toBe(true);
    expect(world.phase).toBe('sneaking');
  });
});
