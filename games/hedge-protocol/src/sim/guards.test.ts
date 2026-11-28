import { describe, expect, it } from 'vitest';
import { ALERT, GUARD, PLAYER } from '../config';
import type { GameEvent, Guard, StageDef, World } from '../types';
import { canSeePlayer, hearNoise, stepGuards, tryBonk } from './guards';

const GRID = [
  '############',
  '#..........#',
  '#..........#',
  '#..........#',
  '#..........#',
  '#..........#',
  '#..........#',
  '############',
];

/** A hand-built world on a 12x8 grid; the player starts at (5.5, 4.5) facing -z. */
function makeWorld(): World {
  const grid = GRID.slice();
  const stage = { id: 'drain', title: 'test', subtitle: '', theme: 'drain', grid, guards: [], radio: [], marks: {} } as StageDef;
  return {
    stage,
    cols: 12,
    rows: 8,
    tiles: grid.map((r) => r.split('')),
    time: 0,
    player: {
      x: 5.5, z: 4.5, facing: Math.PI, vx: 0, vz: 0, hp: PLAYER.maxHp, maxHp: PLAYER.maxHp,
      pose: 'stand', pebbles: 0, hasKey: false, invuln: 0, dead: false,
    },
    guards: [],
    pebbles: [],
    noises: [],
    pickups: [],
    exit: { x: 0, z: 0 },
    phase: 'sneaking',
    phaseTimer: 0,
    lastSeen: null,
    stats: { alerts: 0, bonks: 0, ornamentDodges: 0, hurt: 0, time: 0 },
    boss: null,
    firedRadio: [],
    done: false,
  };
}

/** A walking guard standing at (x, z) with the given facing, patrolling only its own spot. */
function addGuard(w: World, id: string, x: number, z: number, facing: number): Guard {
  const g: Guard = {
    id, kind: 'guard', x, z, facing, mode: 'patrol', route: [{ x, z }], routeIndex: 0, wait: 0,
    suspicion: 0, target: null, stun: 0, hitCooldown: 0, seesPlayer: false, baseFacing: facing,
    sweep: 0.9, sweepT: 0,
  };
  w.guards.push(g);
  return g;
}

/** Runs the guards for `seconds` in steps of dt, collecting events. */
function run(w: World, seconds: number, events: GameEvent[], dt = 0.1): void {
  const steps = Math.round(seconds / dt);
  for (let i = 0; i < steps; i++) {
    w.time += dt;
    stepGuards(w, dt, events);
  }
}

// A guard at (2.5, 4.5) facing +x sees a player at (5.5, 4.5), 3 units away.
const GUARD_X = 2.5, GUARD_Z = 4.5, FACING_PLAYER = Math.PI / 2;

describe('guard vision', () => {
  it('sees the player at 3 units when facing them', () => {
    const w = makeWorld();
    const g = addGuard(w, 'g1', GUARD_X, GUARD_Z, FACING_PLAYER);
    expect(canSeePlayer(w, g)).toBe(true);
  });

  it('does not see the player when facing away', () => {
    const w = makeWorld();
    const g = addGuard(w, 'g1', GUARD_X, GUARD_Z, -FACING_PLAYER);
    expect(canSeePlayer(w, g)).toBe(false);
  });

  it('is blocked by a wall between guard and player', () => {
    const w = makeWorld();
    w.tiles[4][4] = '#';
    const g = addGuard(w, 'g1', GUARD_X, GUARD_Z, FACING_PLAYER);
    expect(canSeePlayer(w, g)).toBe(false);
  });

  it('does not see a crawling player at 5 units, but does standing', () => {
    const w = makeWorld();
    w.player.x = 7.5;
    const g = addGuard(w, 'g1', GUARD_X, GUARD_Z, FACING_PLAYER);
    expect(canSeePlayer(w, g)).toBe(true);
    w.player.pose = 'crawl';
    expect(canSeePlayer(w, g)).toBe(false);
  });

  it('does not see an ornament at 3 units and pushes ornamentDodge', () => {
    const w = makeWorld();
    w.player.pose = 'ornament';
    const g = addGuard(w, 'g1', GUARD_X, GUARD_Z, FACING_PLAYER);
    expect(canSeePlayer(w, g)).toBe(false);
    const events: GameEvent[] = [];
    stepGuards(w, 0.1, events);
    expect(events).toContainEqual({ type: 'ornamentDodge', guardId: g.id });
    expect(w.stats.ornamentDodges).toBe(1);
  });
});

describe('alert phases', () => {
  it('staying in view for about 2 s raises the alert', () => {
    const w = makeWorld();
    addGuard(w, 'g1', GUARD_X, GUARD_Z, FACING_PLAYER);
    const events: GameEvent[] = [];
    run(w, 2, events);
    expect(events.some((e) => e.type === 'alert')).toBe(true);
    expect(w.phase).toBe('alert');
  });

  it('returns to sneaking after alertTime + evasionTime + 1 s unseen', () => {
    const w = makeWorld();
    addGuard(w, 'g1', GUARD_X, GUARD_Z, FACING_PLAYER);
    const events: GameEvent[] = [];
    run(w, 2, events);
    expect(w.phase).toBe('alert');

    // Wall off the player's side so nobody can see them, then move them behind it.
    for (let r = 1; r <= 6; r++) w.tiles[r][6] = '#';
    w.player.x = 9.5;
    run(w, ALERT.alertTime + ALERT.evasionTime + 1, events);
    expect(w.phase).toBe('sneaking');
    expect(events).toContainEqual({ type: 'sneaking' });
  });
});

describe('bonk and noise', () => {
  it('tryBonk stuns a guard in front of the player and pushes bonk', () => {
    const w = makeWorld();
    w.player.facing = FACING_PLAYER;
    const g = addGuard(w, 'g1', 6.1, 4.5, 0);
    const events: GameEvent[] = [];
    expect(tryBonk(w, events)).toBe(g);
    expect(g.mode).toBe('stunned');
    expect(g.stun).toBe(GUARD.stunTime);
    expect(events).toContainEqual({ type: 'bonk', guardId: 'g1' });
    expect(w.stats.bonks).toBe(1);
  });

  it('tryBonk ignores a guard behind the player', () => {
    const w = makeWorld();
    w.player.facing = -FACING_PLAYER;
    addGuard(w, 'g1', 6.1, 4.5, 0);
    expect(tryBonk(w, [])).toBeNull();
  });

  it('hearNoise sends a patrolling guard to investigate', () => {
    const w = makeWorld();
    const g = addGuard(w, 'g1', GUARD_X, GUARD_Z, 0);
    hearNoise(w, 4, 4.5, 6);
    expect(g.mode).toBe('investigate');
    expect(g.target).toEqual({ x: 4, z: 4.5 });
  });
});
