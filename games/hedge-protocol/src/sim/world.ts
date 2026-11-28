// The world: player movement, poses, pickups, doors, pebbles, radio triggers, exit and damage.
// Pure simulation: no three.js, no DOM.
import { GUARD, PLAYER } from '../config';
import type { ActContext, Cell, GameEvent, InputState, Pebble, StageDef, World } from '../types';
import { FLOOR_FOR_THEME, blocksSight, cellAt, cellCenter, moveCircle, parseGrid, tileAt, yawTo } from './grid';
import { createGuards, hearNoise, onPlayerHide, stepGuards, tryBonk } from './guards';
import { createBoss, hitBoss, stepBoss } from './boss';

export function createWorld(stage: StageDef): World {
  const g = parseGrid(stage);
  return {
    stage, cols: g.cols, rows: g.rows, tiles: g.tiles, time: 0,
    player: { x: g.start.x, z: g.start.z, facing: Math.PI, vx: 0, vz: 0, hp: PLAYER.maxHp, maxHp: PLAYER.maxHp,
      pose: 'stand', pebbles: PLAYER.startPebbles, hasKey: false, hideCell: null, invuln: 0, dead: false },
    guards: createGuards(stage), pebbles: [], noises: [], pickups: g.pickups, exit: g.exit,
    phase: 'sneaking', phaseTimer: 0, lastSeen: null,
    stats: { alerts: 0, bonks: 0, ornamentDodges: 0, hurt: 0, time: 0 },
    boss: createBoss(stage), firedRadio: [], done: false,
  };
}

const dist = (ax: number, az: number, bx: number, bz: number): number => Math.hypot(ax - bx, az - bz);

/** The closest 'D' cell within reach of the player (the 3x3 cells around the player), or null. */
function nearestDoor(world: World): Cell | null {
  const p = world.player;
  const [pc, pr] = cellAt(p.x, p.z);
  let best: Cell | null = null;
  let bestD = Infinity;
  for (let r = pr - 1; r <= pr + 1; r++) {
    for (let c = pc - 1; c <= pc + 1; c++) {
      if (tileAt(world, c, r) !== 'D') continue;
      const centre = cellCenter([c, r]);
      const d = dist(p.x, p.z, centre.x, centre.z);
      if (d <= PLAYER.reach + 0.5 && d < bestD) { best = [c, r]; bestD = d; }
    }
  }
  return best;
}

/** The 'u' pot cell among the 3x3 cells around the player within reach (closest first), or null. */
function nearestPot(world: World): Cell | null {
  const p = world.player;
  const [pc, pr] = cellAt(p.x, p.z);
  let best: Cell | null = null;
  let bestD = Infinity;
  for (let r = pr - 1; r <= pr + 1; r++) {
    for (let c = pc - 1; c <= pc + 1; c++) {
      if (tileAt(world, c, r) !== 'u') continue;
      const centre = cellCenter([c, r]);
      const d = dist(p.x, p.z, centre.x, centre.z);
      if (d <= PLAYER.reach + 0.2 && d < bestD) { best = [c, r]; bestD = d; }
    }
  }
  return best;
}

/** Advances the world by dt seconds with this frame's input. Returns the events of the frame. */
export function stepWorld(world: World, input: InputState, dt: number): GameEvent[] {
  const events: GameEvent[] = [];
  if (world.done || world.player.dead) return events;
  const p = world.player;

  world.time += dt;
  world.stats.time += dt;
  p.invuln = Math.max(0, p.invuln - dt);

  // Hidden under a pot: act or a real move input (over 0.5) comes out; the act press is used up by that.
  let act = input.actPressed;
  if (p.pose === 'hidden') {
    if (act || Math.hypot(input.moveX, input.moveZ) > 0.5) {
      p.pose = 'stand';
      p.hideCell = null;
      for (const g of world.guards) g.sawHide = false;
      events.push({ type: 'unhide' });
      act = false;
    }
  }

  // Pose (a hidden player keeps the 'hidden' pose and does not move).
  if (p.pose === 'hidden') {
    p.vx = 0;
    p.vz = 0;
  } else {
    p.pose = input.ornament ? 'ornament' : input.crawl ? 'crawl' : 'stand';
  }

  // Move (a lawn ornament does not move at all).
  if (p.pose === 'hidden' || p.pose === 'ornament') {
    p.vx = 0;
    p.vz = 0;
  } else {
    let mx = input.moveX, mz = input.moveZ;
    const len = Math.hypot(mx, mz);
    if (len > 1) { mx /= len; mz /= len; }
    const speed = p.pose === 'crawl' ? PLAYER.crawlSpeed : PLAYER.walkSpeed;
    const next = moveCircle(world, p.x, p.z, mx * speed * dt, mz * speed * dt, PLAYER.radius);
    const inv = dt > 0 ? 1 / dt : 0;
    p.vx = (next.x - p.x) * inv;
    p.vz = (next.z - p.z) * inv;
    p.x = next.x;
    p.z = next.z;
    if (mx !== 0 || mz !== 0) p.facing = yawTo(0, 0, mx, mz);
  }

  // Pickups (not while hidden).
  for (const pk of world.pickups) {
    if (p.pose === 'hidden') break;
    if (pk.taken) continue;
    if (dist(p.x, p.z, pk.x, pk.z) > PLAYER.reach + 0.2) continue;
    pk.taken = true;
    if (pk.kind === 'key') p.hasKey = true;
    else if (pk.kind === 'pebbles') p.pebbles += PLAYER.pebblePickup;
    else p.hp = Math.min(p.maxHp, p.hp + PLAYER.rationHeal);
    events.push({ type: 'pickup', kind: pk.kind });
  }

  // Act (not while hidden): open a door, duck under a pot, or bonk a guard.
  if (act && p.pose !== 'hidden') {
    const door = nearestDoor(world);
    const pot = door ? null : nearestPot(world);
    if (door) {
      if (p.hasKey) {
        world.tiles[door[1]][door[0]] = FLOOR_FOR_THEME[world.stage.theme];
        events.push({ type: 'door', cell: door });
      } else {
        events.push({ type: 'locked', cell: door });
      }
    } else if (pot) {
      const centre = cellCenter(pot);
      p.x = centre.x;
      p.z = centre.z;
      p.pose = 'hidden';
      p.hideCell = pot;
      p.vx = 0;
      p.vz = 0;
      events.push({ type: 'hide' });
      onPlayerHide(world);
    } else {
      tryBonk(world, events);
    }
  }

  // Throw a pebble (not while hidden or as an ornament).
  if (input.throwPressed && p.pebbles > 0 && p.pose !== 'ornament' && p.pose !== 'hidden') {
    p.pebbles--;
    const boss = world.boss;
    let tx: number, tz: number;
    if (boss && boss.action !== 'down' && dist(p.x, p.z, boss.x, boss.z) <= PLAYER.throwRange * 1.5) {
      tx = boss.x;
      tz = boss.z;
    } else {
      // Walk along facing in 0.2 steps; stop before the first sight-blocking cell.
      const sx = Math.sin(p.facing), sz = Math.cos(p.facing);
      const range = PLAYER.throwRange;
      tx = p.x;
      tz = p.z;
      for (let d = 0.2; ; d += 0.2) {
        const k = Math.min(d, range);
        const x = p.x + sx * k, z = p.z + sz * k;
        const [c, r] = cellAt(x, z);
        if (blocksSight(tileAt(world, c, r))) break;
        tx = x;
        tz = z;
        if (k >= range) break;
      }
    }
    const pebble: Pebble = { x0: p.x, z0: p.z, tx, tz, t: 0, dur: PLAYER.throwTime };
    world.pebbles.push(pebble);
    events.push({ type: 'throw' });
  }

  // Pebbles in flight: land the ones that are due.
  const still: Pebble[] = [];
  const landed: Pebble[] = [];
  for (const pb of world.pebbles) {
    pb.t += dt;
    if (pb.t >= pb.dur) landed.push(pb);
    else still.push(pb);
  }
  world.pebbles = still;
  for (const pb of landed) {
    world.noises.push({ x: pb.tx, z: pb.tz, radius: GUARD.hearRange, t: 0 });
    events.push({ type: 'noise', x: pb.tx, z: pb.tz });
    hearNoise(world, pb.tx, pb.tz, GUARD.hearRange);
    if (world.boss) hitBoss(world, pb.tx, pb.tz, events);
  }

  // Noise rings: expire after 1 s.
  for (const n of world.noises) n.t += dt;
  world.noises = world.noises.filter((n) => n.t <= 1);

  // Radio triggers: each fires once per stage.
  for (const trig of world.stage.radio) {
    if (world.firedRadio.includes(trig.call)) continue;
    const c = cellCenter(trig.at);
    if (dist(p.x, p.z, c.x, c.z) <= trig.radius) {
      world.firedRadio.push(trig.call);
      events.push({ type: 'radio', call: trig.call });
    }
  }

  // Guards and the boss.
  stepGuards(world, dt, events);
  if (world.boss) stepBoss(world, dt, events);

  // Exit.
  if (world.boss) {
    if (world.boss.action === 'down') world.done = true;
  } else if (dist(p.x, p.z, world.exit.x, world.exit.z) <= 0.6) {
    world.done = true;
    events.push({ type: 'exit' });
  }

  return events;
}

/** What the act button would do right now, for the button label and the HUD prompt. */
export function actContext(world: World): ActContext {
  if (world.player.pose === 'hidden') return 'leave';
  if (nearestDoor(world)) return 'open';
  if (nearestPot(world)) return 'hide';
  return 'bonk';
}

/** Damages the player (respects invuln), pushing 'hurt' and 'dead'. Used by guards.ts and boss.ts. */
export function hurtPlayer(world: World, amount: number, events: GameEvent[]): void {
  const p = world.player;
  if (p.invuln > 0 || p.dead) return;
  p.hp -= amount;
  world.stats.hurt++;
  p.invuln = PLAYER.hurtInvuln;
  events.push({ type: 'hurt', hp: p.hp });
  if (p.hp <= 0) {
    p.hp = 0;
    p.dead = true;
    events.push({ type: 'dead' });
  }
}
