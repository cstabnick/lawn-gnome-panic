// The Metal Gnome, a bipedal mower. Pure simulation: no three.js, no DOM.
import { BOSS } from '../config';
import type { BossAction, BossState, GameEvent, StageDef, World } from '../types';
import { angleDiff, cellCenter, moveCircle, yawTo } from './grid';
import { hurtPlayer } from './world';

const SWEEP_TIME = 0.5;
const CHARGE_MAX = 1.6;
const CHARGE_HIT = BOSS.radius + 0.4;
const STOMP_MOVE = 3;
const TURN_RATE = 1.5;

function dist(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(bx - ax, bz - az);
}

function walkTime(phase: 1 | 2 | 3): number {
  return phase === 1 ? 2.5 : phase === 2 ? 1.8 : 1.2;
}

function windupTime(b: BossState): number {
  return BOSS.windup * (b.phase === 3 ? 0.75 : 1);
}

/** Picks the attack that follows a walk. Phase 2 and 3 alternate stomp and charge. */
function pickNext(world: World, b: BossState): 'stomp' | 'sweep' | 'charge' {
  const p = world.player;
  if (dist(b.x, b.z, p.x, p.z) <= BOSS.sweepRadius + 0.5) return 'sweep';
  if (b.phase === 1) return 'stomp';
  return b.next === 'stomp' ? 'charge' : 'stomp';
}

/** Switches action (resetting t) and runs the entry effects of the new action. */
function enter(world: World, b: BossState, action: BossAction, events: GameEvent[]): void {
  b.action = action;
  b.t = 0;
  const p = world.player;
  switch (action) {
    case 'windup':
      events.push({ type: 'bossWindup', next: b.next });
      break;
    case 'stomp': {
      // Lands at once: the boss moves up to STOMP_MOVE towards the target, then the shockwave hits.
      const d = dist(b.x, b.z, b.target.x, b.target.z);
      if (d > 0) {
        const step = Math.min(STOMP_MOVE, d);
        const q = moveCircle(world, b.x, b.z,
          ((b.target.x - b.x) / d) * step, ((b.target.z - b.z) / d) * step, BOSS.radius);
        b.x = q.x;
        b.z = q.z;
      }
      events.push({ type: 'bossStomp', x: b.x, z: b.z });
      if (dist(b.x, b.z, p.x, p.z) < BOSS.stompRadius) hurtPlayer(world, BOSS.stompDamage, events);
      break;
    }
    case 'sweep': {
      events.push({ type: 'bossSweep' });
      const inRange = dist(b.x, b.z, p.x, p.z) <= BOSS.sweepRadius;
      const inArc = Math.abs(angleDiff(yawTo(b.x, b.z, p.x, p.z), b.facing)) <= BOSS.sweepHalfAngle;
      if (inRange && inArc) hurtPlayer(world, BOSS.sweepDamage, events);
      break;
    }
    case 'charge':
      events.push({ type: 'bossCharge' });
      break;
    case 'vent':
      events.push({ type: 'bossVent' });
      b.ventOpen = true;
      break;
    default:
      break;
  }
}

/** The boss for a boss stage (at marks.mower), or null. */
export function createBoss(stage: StageDef): BossState | null {
  if (!stage.boss) return null;
  const cols = Math.max(...stage.grid.map((r) => r.length));
  const at = stage.marks.mower ? cellCenter(stage.marks.mower) : cellCenter([Math.floor(cols / 2), 1]);
  return {
    x: at.x, z: at.z, facing: 0,
    hp: BOSS.maxHp, maxHp: BOSS.maxHp, phase: 1,
    action: 'walk', t: 0, next: 'stomp',
    target: { x: at.x, z: at.z }, ventOpen: false, gait: 0,
  };
}

/** Advances the boss by dt seconds, pushing events. Hurts the player through hurtPlayer from world.ts. */
export function stepBoss(world: World, dt: number, events: GameEvent[]): void {
  const b = world.boss;
  if (!b || b.action === 'down') return;
  b.t += dt;
  const p = world.player;
  switch (b.action) {
    case 'walk': {
      const speed = BOSS.walkSpeed * (b.phase === 3 ? 1.3 : 1);
      const want = yawTo(b.x, b.z, p.x, p.z);
      const maxTurn = TURN_RATE * dt;
      b.facing += Math.max(-maxTurn, Math.min(maxTurn, angleDiff(want, b.facing)));
      const step = Math.min(speed * dt, dist(b.x, b.z, p.x, p.z));
      const q = moveCircle(world, b.x, b.z, Math.sin(b.facing) * step, Math.cos(b.facing) * step, BOSS.radius);
      b.x = q.x;
      b.z = q.z;
      b.gait += dt * 4;
      if (b.t >= walkTime(b.phase)) {
        b.next = pickNext(world, b);
        b.target = { x: p.x, z: p.z };
        enter(world, b, 'windup', events);
      }
      break;
    }
    case 'windup':
      if (b.t >= windupTime(b)) enter(world, b, b.next, events);
      break;
    case 'stomp':
      // The landing happened on entry; this step only ends the (one-frame) stomp pose.
      enter(world, b, 'vent', events);
      break;
    case 'sweep':
      if (b.t >= SWEEP_TIME) enter(world, b, 'vent', events);
      break;
    case 'charge': {
      const step = BOSS.chargeSpeed * dt;
      const q = moveCircle(world, b.x, b.z, Math.sin(b.facing) * step, Math.cos(b.facing) * step, BOSS.radius);
      const blocked = q.x === b.x && q.z === b.z;
      b.x = q.x;
      b.z = q.z;
      if (dist(b.x, b.z, p.x, p.z) < CHARGE_HIT) {
        hurtPlayer(world, BOSS.chargeDamage, events);
        enter(world, b, 'vent', events);
      } else if (blocked || b.t >= CHARGE_MAX) {
        enter(world, b, 'vent', events);
      }
      break;
    }
    case 'vent':
      if (b.t >= BOSS.ventTime) {
        b.ventOpen = false;
        enter(world, b, 'walk', events);
      }
      break;
    default:
      break;
  }
}

/** Called by world.ts when a pebble lands on the boss stage. Damages the boss if the vent is open and the pebble is close. */
export function hitBoss(world: World, x: number, z: number, events: GameEvent[]): void {
  const b = world.boss;
  if (!b || b.action === 'down' || !b.ventOpen) return;
  if (dist(b.x, b.z, x, z) > BOSS.ventHitRadius) return;
  b.hp = Math.max(0, b.hp - BOSS.pebbleDamage);
  events.push({ type: 'bossHit', hp: b.hp });
  if (b.phase < 2 && b.hp <= BOSS.phase2Hp) {
    b.phase = 2;
    events.push({ type: 'bossPhase', phase: 2 });
  }
  if (b.phase < 3 && b.hp <= BOSS.phase3Hp) {
    b.phase = 3;
    events.push({ type: 'bossPhase', phase: 3 });
  }
  if (b.hp <= 0) {
    b.hp = 0;
    b.action = 'down';
    b.t = 0;
    b.ventOpen = false;
    events.push({ type: 'bossDown' });
  }
}
