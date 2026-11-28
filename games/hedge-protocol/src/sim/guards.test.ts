import { describe, expect, it } from 'vitest';
import { ALERT, GUARD, PLAYER } from '../config';
import type { GameEvent, Guard, GuardDef, StageDef, World } from '../types';
import { canSeePlayer, createGuards, hearNoise, onPlayerHide, stepGuards, tryBonk } from './guards';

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

/** A hand-built world on a 12x8 grid; the player starts at (5.5, 4.5) facing -z. Time is past the start grace. */
function makeWorld(): World {
  const grid = GRID.slice();
  const stage = { id: 'drain', title: 'test', subtitle: '', theme: 'drain', grid, guards: [], radio: [], marks: {} } as StageDef;
  return {
    stage,
    cols: 12,
    rows: 8,
    tiles: grid.map((r) => r.split('')),
    time: 5,
    player: {
      x: 5.5, z: 4.5, facing: Math.PI, vx: 0, vz: 0, hp: PLAYER.maxHp, maxHp: PLAYER.maxHp,
      pose: 'stand', pebbles: 0, hasKey: false, hideCell: null, invuln: 0, dead: false,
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
    suspicion: 0, target: null, stun: 0, hitCooldown: 0, seesPlayer: false, baseFacing: facing, pauses: [0], looks: [null], sawHide: false,
    sweep: 0.9, sweepT: 0,
  };
  w.guards.push(g);
  return g;
}

/** A guard built from a GuardDef by createGuards, so its patrol fields are the real ones. */
function addDefGuard(w: World, def: GuardDef): Guard {
  const [g] = createGuards({ ...w.stage, guards: [def] });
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

  it('does not see a crawling player at 4 units, but does standing', () => {
    const w = makeWorld();
    w.player.x = 6.5;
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

  it('sees nobody during the start grace, and sees the player once it is over', () => {
    const w = makeWorld();
    w.time = 0.5;
    w.player.x = 4.5;
    const g = addGuard(w, 'g1', GUARD_X, GUARD_Z, FACING_PLAYER);
    expect(canSeePlayer(w, g)).toBe(false);
    w.time = 5;
    expect(canSeePlayer(w, g)).toBe(true);
  });

  it('a crawling player in tall grass is seen only within grassCrawlRange', () => {
    const w = makeWorld();
    for (let c = 1; c <= 10; c++) w.tiles[4][c] = 'g';
    w.player.pose = 'crawl';
    w.player.x = 4.5;
    const g = addGuard(w, 'g1', GUARD_X, GUARD_Z, FACING_PLAYER);
    expect(canSeePlayer(w, g)).toBe(false);
    w.player.x = 3.5;
    expect(canSeePlayer(w, g)).toBe(true);
  });

  it('a standing player in tall grass is seen at 2 units (range times grassFactor)', () => {
    const w = makeWorld();
    for (let c = 1; c <= 10; c++) w.tiles[4][c] = 'g';
    w.player.x = 4.5;
    const g = addGuard(w, 'g1', GUARD_X, GUARD_Z, FACING_PLAYER);
    expect(canSeePlayer(w, g)).toBe(true);
  });

  it('a hidden player is never seen, even at 1 unit straight ahead', () => {
    const w = makeWorld();
    w.player.x = 3.5;
    w.player.pose = 'hidden';
    const g = addGuard(w, 'g1', GUARD_X, GUARD_Z, FACING_PLAYER);
    expect(canSeePlayer(w, g)).toBe(false);
  });

  it('a chasing guard does not see a player directly behind it at 2 units', () => {
    const w = makeWorld();
    w.player.x = 5.5;
    w.player.z = 2.5;
    const g = addGuard(w, 'g1', 5.5, 4.5, 0);
    g.mode = 'chase';
    expect(canSeePlayer(w, g)).toBe(false);
    g.facing = Math.PI;
    expect(canSeePlayer(w, g)).toBe(true);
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

  it('phaseTimer falls twice as fast while the player is hidden and unseen', () => {
    const hidden = makeWorld();
    hidden.phase = 'alert';
    hidden.phaseTimer = 7;
    hidden.player.pose = 'hidden';
    stepGuards(hidden, 1, []);

    const open = makeWorld();
    open.phase = 'alert';
    open.phaseTimer = 7;
    stepGuards(open, 1, []);

    expect(7 - hidden.phaseTimer).toBeCloseTo(2 * (7 - open.phaseTimer));
  });

  it('a chasing guard walks to where it last saw the player, not to them, then searches', () => {
    const w = makeWorld();
    for (let r = 1; r <= 6; r++) w.tiles[r][4] = '#';
    const g = addGuard(w, 'g1', GUARD_X, GUARD_Z, FACING_PLAYER);
    g.mode = 'chase';
    w.phase = 'alert';
    w.phaseTimer = ALERT.alertTime;
    w.lastSeen = { x: 3.5, z: 2.5 };
    w.player.x = 6.5;
    w.player.z = 6.5;
    const events: GameEvent[] = [];
    let t = 0;
    while (g.mode === 'chase' && t < 10) { run(w, 0.1, events); t += 0.1; }
    expect(g.mode).toBe('search');
    expect(Math.hypot(g.x - 3.5, g.z - 2.5)).toBeLessThan(0.3);
  });
});

describe('suspicion and investigate', () => {
  it('a guard that saw the player to suspicion 0.5 and then lost them walks to where it last saw them', () => {
    const w = makeWorld();
    for (let r = 1; r <= 3; r++) w.tiles[r][4] = '#';
    const g = addGuard(w, 'g1', GUARD_X, GUARD_Z, FACING_PLAYER);
    const events: GameEvent[] = [];
    run(w, 0.8, events);
    expect(g.suspicion).toBeGreaterThanOrEqual(GUARD.investigateAt);
    w.player.x = 6.5;
    w.player.z = 2.5;
    run(w, 0.1, events);
    expect(g.mode).toBe('investigate');
    expect(g.target).toEqual({ x: 5.5, z: 4.5 });
    run(w, 1, events);
    expect(g.x).toBeGreaterThan(GUARD_X + 1);
  });
});

describe('patrol pauses and looks', () => {
  it('stands about 2 s at the first waypoint and ends that wait facing its look', () => {
    const w = makeWorld();
    w.player.x = 9.5;
    w.player.z = 6.5;
    const g = addDefGuard(w, { id: 'p1', kind: 'guard', route: [[2, 2], [6, 2]], pauses: [2, 0.5], looks: [Math.PI, null] });
    const events: GameEvent[] = [];
    run(w, 0.1, events);
    let t = 0;
    while (g.wait > 0 && t < 5) { run(w, 0.1, events); t += 0.1; }
    expect(t).toBeGreaterThan(1.8);
    expect(t).toBeLessThan(2.2);
    expect(Math.abs(g.facing - Math.PI)).toBeLessThan(0.2);
  });
});

describe('pulled out of hiding', () => {
  it('a guard that saw the player duck under a pot walks over, finds them, and raises the alert', () => {
    const w = makeWorld();
    w.player.x = 4.5;
    const g = addGuard(w, 'g1', GUARD_X, GUARD_Z, FACING_PLAYER);
    const events: GameEvent[] = [];
    stepGuards(w, 0.1, events);
    expect(g.seesPlayer).toBe(true);

    w.tiles[4][4] = 'u';
    w.player.pose = 'hidden';
    w.player.hideCell = [4, 4];
    onPlayerHide(w);
    expect(g.sawHide).toBe(true);

    run(w, 2, events);
    expect(events).toContainEqual({ type: 'found', guardId: 'g1' });
    expect(w.player.pose).toBe('stand');
    expect(w.player.hideCell).toBeNull();
    expect(w.phase).toBe('alert');
    expect(g.sawHide).toBe(false);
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
