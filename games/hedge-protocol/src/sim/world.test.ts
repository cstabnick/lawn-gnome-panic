import { describe, it, expect } from 'vitest';
import { PLAYER } from '../config';
import type { GameEvent, InputState, StageDef, World } from '../types';
import { createWorld, hurtPlayer, stepWorld } from './world';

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
