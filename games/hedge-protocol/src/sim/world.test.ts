import { describe, it, expect } from 'vitest';
import { GUARD, PLAYER } from '../config';
import type { GameEvent, InputState, StageDef, World } from '../types';
import { actContext, createWorld, hurtPlayer, stepWorld } from './world';

function input(over: Partial<InputState> = {}): InputState {
  return {
    moveX: 0, moveZ: 0, crawl: false, ornament: false, actPressed: false, throwPressed: false,
    radioPressed: false, pausePressed: false, advancePressed: false, skipPressed: false, ...over,
  };
}

function stage(grid: string[], extra: Partial<StageDef> = {}): StageDef {
  return {
    id: 'shed', title: 'Test', subtitle: 'Test', theme: 'shed', grid, guards: [], radio: [], marks: {}, ...extra,
  };
}

// Open room: start at col 1 row 1, exit at col 8 row 5.
const OPEN = [
  '##########',
  '#@.......#',
  '#........#',
  '#........#',
  '#........#',
  '#.......X#',
  '##########',
];

function run(world: World, inp: InputState, seconds: number, dt = 1 / 60): GameEvent[] {
  const events: GameEvent[] = [];
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) events.push(...stepWorld(world, inp, dt));
  return events;
}

describe('stepWorld movement', () => {
  it('moves about walkSpeed units in one second going right', () => {
    const w = createWorld(stage(OPEN));
    const x0 = w.player.x;
    run(w, input({ moveX: 1 }), 1);
    expect(w.player.x - x0).toBeCloseTo(PLAYER.walkSpeed, 1);
    expect(w.player.z).toBeCloseTo(1.5, 5);
  });

  it('walls stop movement', () => {
    const w = createWorld(stage(OPEN));
    run(w, input({ moveX: -1 }), 1);
    expect(w.player.x).toBeGreaterThanOrEqual(1.25);
    expect(w.player.x).toBeLessThan(1.5);
  });

  it('ornament pose does not move', () => {
    const w = createWorld(stage(OPEN));
    const x0 = w.player.x;
    run(w, input({ moveX: 1, ornament: true }), 1);
    expect(w.player.x).toBe(x0);
    expect(w.player.pose).toBe('ornament');
  });
});

describe('pickups and doors', () => {
  it('picking up K sets hasKey', () => {
    const w = createWorld(stage([
      '##########',
      '#@K......#',
      '#........#',
      '##########',
    ]));
    const events = stepWorld(w, input({ moveX: 1 }), 0.1);
    expect(w.player.hasKey).toBe(true);
    expect(events).toContainEqual({ type: 'pickup', kind: 'key' });
  });

  const DOOR = [
    '##########',
    '#........#',
    '#........#',
    '#####D####',
    '#........#',
    '#........#',
    '##########',
  ];

  it('acting next to D without a key pushes locked and keeps the door shut', () => {
    const w = createWorld(stage(DOOR));
    w.player.x = 5.5;
    w.player.z = 2.5;
    const events = stepWorld(w, input({ actPressed: true }), 0.016);
    expect(events).toContainEqual({ type: 'locked', cell: [5, 3] });
    expect(w.tiles[3][5]).toBe('D');
  });

  it('acting next to D with the key opens it', () => {
    const w = createWorld(stage(DOOR));
    w.player.x = 5.5;
    w.player.z = 2.5;
    w.player.hasKey = true;
    const events = stepWorld(w, input({ actPressed: true }), 0.016);
    expect(events).toContainEqual({ type: 'door', cell: [5, 3] });
    expect(w.tiles[3][5]).toBe('_');
  });
});

describe('pebbles', () => {
  it('throwing spends a pebble and makes noise when it lands', () => {
    const w = createWorld(stage(OPEN));
    const before = w.player.pebbles;
    // Facing starts at PI (up the screen), where a wall stops the throw.
    const first = stepWorld(w, input({ throwPressed: true }), 0.016);
    expect(w.player.pebbles).toBe(before - 1);
    expect(first).toContainEqual({ type: 'throw' });
    const events = run(w, input(), PLAYER.throwTime + 0.1);
    expect(events.some((e) => e.type === 'noise')).toBe(true);
    expect(w.pebbles.length).toBe(0);
  });
});

describe('radio triggers', () => {
  it('fires once', () => {
    const w = createWorld(stage(OPEN, {
      radio: [{ at: [2, 1], radius: 1.5, call: 'test-call' }],
    }));
    const a = stepWorld(w, input(), 0.016);
    const b = stepWorld(w, input(), 0.016);
    const count = [...a, ...b].filter((e) => e.type === 'radio').length;
    expect(count).toBe(1);
    expect(w.firedRadio).toEqual(['test-call']);
  });
});

describe('exit', () => {
  it('reaching X pushes exit and ends the stage', () => {
    const w = createWorld(stage(OPEN));
    w.player.x = 8.5;
    w.player.z = 5.5;
    const events = stepWorld(w, input(), 0.016);
    expect(events).toContainEqual({ type: 'exit' });
    expect(w.done).toBe(true);
    expect(stepWorld(w, input({ moveX: 1 }), 0.016)).toEqual([]);
  });
});

describe('hurtPlayer', () => {
  it('respects invuln and kills at 0 hp', () => {
    const w = createWorld(stage(OPEN));
    w.player.hp = 4;
    const events: GameEvent[] = [];
    hurtPlayer(w, 2, events);
    expect(w.player.hp).toBe(2);
    expect(w.player.invuln).toBeCloseTo(PLAYER.hurtInvuln, 5);
    expect(w.stats.hurt).toBe(1);

    hurtPlayer(w, 2, events);
    expect(w.player.hp).toBe(2);
    expect(w.stats.hurt).toBe(1);

    w.player.invuln = 0;
    hurtPlayer(w, 10, events);
    expect(w.player.hp).toBe(0);
    expect(w.player.dead).toBe(true);
    expect(events).toContainEqual({ type: 'dead' });
  });
});

describe('pot hiding', () => {
  // Start at col 1 row 1 (centre 1.5, 1.5); the pot 'u' is directly to the right at col 2 row 1.
  const POT = [
    '##########',
    '#@u......#',
    '#........#',
    '#........#',
    '##########',
  ];
  // Door right next to the start.
  const DOOR_NEAR = [
    '##########',
    '#@D......#',
    '#........#',
    '##########',
  ];

  it('actContext is hide next to the pot, bonk away from it, leave while hidden, open next to a door', () => {
    const w = createWorld(stage(POT));
    expect(actContext(w)).toBe('hide');
    w.player.x = 6.5;
    expect(actContext(w)).toBe('bonk');
    w.player.x = 1.5;
    act(w);
    expect(actContext(w)).toBe('leave');
    const d = createWorld(stage(DOOR_NEAR));
    expect(actContext(d)).toBe('open');
  });

  it('act next to the pot hides the player under it', () => {
    const w = createWorld(stage(POT));
    w.time = GUARD.startGrace + 1;
    const events = stepWorld(w, input({ actPressed: true }), 0.016);
    expect(w.player.pose).toBe('hidden');
    expect(w.player.hideCell).toEqual([2, 1]);
    expect(w.player.x).toBeCloseTo(2.5, 5);
    expect(w.player.z).toBeCloseTo(1.5, 5);
    expect(events).toContainEqual({ type: 'hide' });
  });

  it('while hidden, move input below 0.5 does nothing', () => {
    const w = createWorld(stage(POT));
    act(w);
    const x0 = w.player.x;
    const events = run(w, input({ moveX: 0.3 }), 0.5);
    expect(w.player.pose).toBe('hidden');
    expect(w.player.x).toBe(x0);
    expect(w.player.vx).toBe(0);
    expect(events.some((e) => e.type === 'unhide')).toBe(false);
  });

  it('while hidden, move input above 0.5 comes out with an unhide event', () => {
    const w = createWorld(stage(POT));
    act(w);
    const events = stepWorld(w, input({ moveX: 1 }), 0.016);
    expect(w.player.pose).not.toBe('hidden');
    expect(w.player.hideCell).toBeNull();
    expect(events).toContainEqual({ type: 'unhide' });
  });

  it('act while hidden comes out and does not bonk or hide again', () => {
    const w = createWorld(stage(POT));
    act(w);
    const events = stepWorld(w, input({ actPressed: true }), 0.016);
    expect(w.player.pose).toBe('stand');
    expect(w.player.hideCell).toBeNull();
    expect(events).toContainEqual({ type: 'unhide' });
    expect(events.some((e) => e.type === 'hide' || e.type === 'bonk')).toBe(false);
  });

  it('while hidden, throwPressed does not throw', () => {
    const w = createWorld(stage(POT));
    act(w);
    const before = w.player.pebbles;
    const events = stepWorld(w, input({ throwPressed: true }), 0.016);
    expect(w.player.pebbles).toBe(before);
    expect(events.some((e) => e.type === 'throw')).toBe(false);
  });

  it('the pose input (crawl / ornament) does not replace hidden', () => {
    const w = createWorld(stage(POT));
    act(w);
    stepWorld(w, input({ crawl: true }), 0.016);
    expect(w.player.pose).toBe('hidden');
    stepWorld(w, input({ ornament: true }), 0.016);
    expect(w.player.pose).toBe('hidden');
  });
});

/** Presses act once to hide under the pot next to the start. */
function act(w: World): void {
  stepWorld(w, input({ actPressed: true }), 0.016);
}
