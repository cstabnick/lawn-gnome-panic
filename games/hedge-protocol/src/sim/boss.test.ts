import { describe, expect, it } from 'vitest';
import { BOSS } from '../config';
import type { GameEvent, StageDef, World } from '../types';
import { createBoss, hitBoss, stepBoss } from './boss';

function makeWorld(): World {
  const cols = 22;
  const rows = 18;
  const grid: string[] = [];
  for (let r = 0; r < rows; r++) {
    let line = '';
    for (let c = 0; c < cols; c++) {
      line += r === 0 || r === rows - 1 || c === 0 || c === cols - 1 ? '#' : '.';
    }
    grid.push(line);
  }
  const stage: StageDef = {
    id: 'pit', title: 'Test', subtitle: '', theme: 'pit', grid,
    guards: [], radio: [], marks: { mower: [10, 4] }, boss: true,
  };
  return {
    stage, cols, rows, tiles: grid.map((l) => l.split('')), time: 0,
    player: {
      x: 10.5, z: 12.5, facing: 0, vx: 0, vz: 0, hp: 6, maxHp: 6, pose: 'stand',
      pebbles: 4, hasKey: false, hideCell: null, invuln: 0, dead: false,
    },
    guards: [], pebbles: [], noises: [], pickups: [], exit: { x: 1.5, z: 1.5 },
    phase: 'sneaking', phaseTimer: 0, lastSeen: null,
    stats: { alerts: 0, bonks: 0, ornamentDodges: 0, hurt: 0, time: 0 },
    boss: createBoss(stage), firedRadio: [], done: false,
  };
}

describe('createBoss', () => {
  it('places the Metal Gnome at the mower mark, facing the player', () => {
    const w = makeWorld();
    const b = createBoss(w.stage);
    expect(b).not.toBeNull();
    expect(b!.x).toBe(10.5);
    expect(b!.z).toBe(4.5);
    expect(b!.facing).toBe(0);
    expect(b!.hp).toBe(BOSS.maxHp);
    expect(b!.maxHp).toBe(BOSS.maxHp);
    expect(b!.phase).toBe(1);
    expect(b!.action).toBe('walk');
    expect(b!.next).toBe('stomp');
    expect(b!.ventOpen).toBe(false);
  });

  it('is null for a stage without a boss', () => {
    const w = makeWorld();
    expect(createBoss({ ...w.stage, boss: false })).toBeNull();
  });
});

describe('stepBoss', () => {
  it('cycles walk, windup, stomp, vent, walk', () => {
    const w = makeWorld();
    const events: GameEvent[] = [];
    const seen: string[] = [];
    for (let i = 0; i < 20 / 0.05; i++) {
      stepBoss(w, 0.05, events);
      const a = w.boss!.action;
      if (seen[seen.length - 1] !== a) seen.push(a);
    }
    expect(seen.slice(0, 5)).toEqual(['walk', 'windup', 'stomp', 'vent', 'walk']);
    const types = events.map((e) => e.type);
    expect(types).toContain('bossWindup');
    expect(types).toContain('bossStomp');
    expect(types).toContain('bossVent');
  });
});

describe('hitBoss', () => {
  it('pebbles hurt only while the vent is open', () => {
    const w = makeWorld();
    const b = w.boss!;
    const events: GameEvent[] = [];

    hitBoss(w, b.x, b.z, events);
    expect(b.hp).toBe(BOSS.maxHp);
    expect(events.some((e) => e.type === 'bossHit')).toBe(false);

    for (let i = 0; i < 400 && b.action !== 'vent'; i++) stepBoss(w, 0.05, events);
    expect(b.action).toBe('vent');
    expect(b.ventOpen).toBe(true);

    hitBoss(w, b.x, b.z, events);
    expect(b.hp).toBe(BOSS.maxHp - BOSS.pebbleDamage);
    expect(events).toContainEqual({ type: 'bossHit', hp: BOSS.maxHp - BOSS.pebbleDamage });

    hitBoss(w, b.x + 5, b.z, events);
    expect(b.hp).toBe(BOSS.maxHp - BOSS.pebbleDamage);

    for (let i = 0; i < 400 && b.action === 'vent'; i++) stepBoss(w, 0.05, events);
    expect(b.action).toBe('walk');
    expect(b.ventOpen).toBe(false);

    hitBoss(w, b.x, b.z, events);
    expect(b.hp).toBe(BOSS.maxHp - BOSS.pebbleDamage);
  });

  it('changes phase at the thresholds', () => {
    const w = makeWorld();
    const b = w.boss!;
    const events: GameEvent[] = [];

    b.ventOpen = true;
    b.hp = BOSS.phase2Hp + 1;
    hitBoss(w, b.x, b.z, events);
    expect(b.hp).toBe(BOSS.phase2Hp);
    expect(b.phase).toBe(2);
    expect(events).toContainEqual({ type: 'bossPhase', phase: 2 });

    b.hp = BOSS.phase3Hp + 1;
    hitBoss(w, b.x, b.z, events);
    expect(b.hp).toBe(BOSS.phase3Hp);
    expect(b.phase).toBe(3);
    expect(events).toContainEqual({ type: 'bossPhase', phase: 3 });
  });

  it('goes down at 0 hp', () => {
    const w = makeWorld();
    const b = w.boss!;
    const events: GameEvent[] = [];

    b.ventOpen = true;
    b.hp = 1;
    hitBoss(w, b.x, b.z, events);
    expect(b.hp).toBe(0);
    expect(b.action).toBe('down');
    expect(b.ventOpen).toBe(false);
    expect(events).toContainEqual({ type: 'bossDown' });

    stepBoss(w, 1, events);
    expect(b.action).toBe('down');
  });
});
