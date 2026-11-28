// Guard and security-camera AI: patrol, vision cone, suspicion, the alert phases, chase, search, bonks,
// and pulling a player out from under a flower pot.
// Pure simulation: no three.js, no DOM.
import { ALERT, GUARD, PLAYER, SECURITY_CAM, TILE } from '../config';
import type { GameEvent, Guard, StageDef, Vec2, World } from '../types';
import { angleDiff, cellAt, cellCenter, isFloor, lineOfSight, moveCircle, tileAt, yawTo } from './grid';
import { hurtPlayer } from './world';

/** Seconds a search or investigate point may take before the guard gives up on it. */
const SEARCH_GIVE_UP = 3;
/** Search points are picked within this many cells of world.lastSeen. */
const SEARCH_RADIUS = 4;
/** Distance at which a walk counts as arrived. */
const POINT_REACHED = 0.15;
/** Turn rate while walking, radians per second. */
const TURN_RATE = 4;
/** Turn rate while chasing, radians per second. */
const CHASE_TURN_RATE = 8;
/** Look-around spin rate at an investigate point, radians per second. */
const LOOK_SPIN = 1.5;
/** Seconds between ornament dodge events for one guard. */
const DODGE_COOLDOWN = 5;
/** Half-angle of the bonk arc in front of the player, radians. */
const BONK_ARC = 1.2;
/** Suspicion needed to raise the alert while evading. */
const EVASION_SUSPICION = 0.35;

/** Ornament dodge cooldown per guard, seconds left. */
const dodgeCooldown = new WeakMap<Guard, number>();

function isWalker(g: Guard): boolean {
  return g.kind === 'guard';
}

function dist(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(bx - ax, bz - az);
}

/** Builds the guards of a stage from its GuardDefs. */
export function createGuards(stage: StageDef): Guard[] {
  return stage.guards.map((def): Guard => {
    const route: Vec2[] = def.route.length ? def.route.map(cellCenter) : [cellCenter([0, 0])];
    const facing = def.facing ?? 0;
    return {
      id: def.id,
      kind: def.kind,
      x: route[0].x,
      z: route[0].z,
      facing,
      mode: 'patrol',
      route,
      routeIndex: 0,
      wait: 0,
      suspicion: 0,
      target: null,
      stun: 0,
      hitCooldown: 0,
      seesPlayer: false,
      baseFacing: facing,
      sweep: def.sweep ?? 0.9,
      sweepT: 0,
      pauses: route.map((_, i) => def.pauses?.[i] ?? GUARD.waypointPause),
      looks: route.map((_, i) => def.looks?.[i] ?? null),
      sawHide: false,
    };
  });
}

/** True if the player's cell is tall grass ('g'). */
function playerInGrass(world: World): boolean {
  const p = world.player;
  const [c, r] = cellAt(p.x, p.z);
  return tileAt(world, c, r) === 'g';
}

/** Sight range for this guard's kind, reduced by the player's pose and the grass they stand in. */
function sightRange(world: World, g: Guard): number {
  const base = g.kind === 'camera' ? SECURITY_CAM.viewRange : GUARD.viewRange;
  const pose = world.player.pose;
  const grass = playerInGrass(world);
  if (pose === 'crawl') return grass ? GUARD.grassCrawlRange : base * GUARD.crawlFactor;
  if (pose === 'ornament') return base * GUARD.ornamentFactor;
  if (grass) return base * GUARD.grassFactor;
  return base;
}

function sightHalfAngle(g: Guard): number {
  return g.kind === 'camera' ? SECURITY_CAM.viewHalfAngle : GUARD.viewHalfAngle;
}

/** True if the player is within range and inside the cone (facing +- halfAngle) with a clear line of sight. */
function inCone(world: World, g: Guard, range: number, halfAngle: number): boolean {
  const p = world.player;
  const d = dist(g.x, g.z, p.x, p.z);
  if (d > range) return false;
  if (d > 1e-6 && Math.abs(angleDiff(yawTo(g.x, g.z, p.x, p.z), g.facing)) > halfAngle) return false;
  return lineOfSight(world, g.x, g.z, p.x, p.z);
}

/**
 * True if this guard can see the player right now. No one sees during the start grace, nobody sees a player
 * hiding under a pot, and a chasing guard sees only inside a forward cone.
 */
export function canSeePlayer(world: World, guard: Guard): boolean {
  if (guard.mode === 'stunned' || world.player.dead) return false;
  if (world.time < GUARD.startGrace) return false;
  if (world.player.pose === 'hidden') return false;
  if (guard.mode === 'chase') {
    return inCone(world, guard, sightRange(world, guard) * GUARD.chaseRangeFactor, GUARD.chaseHalfAngle);
  }
  return inCone(world, guard, sightRange(world, guard), sightHalfAngle(guard));
}

/** Pushes 'ornamentDodge' when the player stands still as an ornament just outside the reduced range. */
function checkOrnamentDodge(world: World, g: Guard, events: GameEvent[]): void {
  if (world.player.pose !== 'ornament' || world.player.dead || g.seesPlayer) return;
  if ((dodgeCooldown.get(g) ?? 0) > 0) return;
  const fullRange = g.kind === 'camera' ? SECURITY_CAM.viewRange : GUARD.viewRange;
  if (!inCone(world, g, fullRange, sightHalfAngle(g))) return;
  dodgeCooldown.set(g, DODGE_COOLDOWN);
  events.push({ type: 'ornamentDodge', guardId: g.id });
  world.stats.ornamentDodges++;
}

/**
 * Builds suspicion while the guard sees the player (and remembers where), drains it otherwise.
 * A suspicious guard that loses the player with enough suspicion walks to where it last saw them.
 * Returns true when suspicion has reached the level that raises the alert.
 */
function updateSuspicion(world: World, g: Guard, dt: number, events: GameEvent[]): boolean {
  const threshold = world.phase === 'evasion' ? EVASION_SUSPICION : 1;
  if (g.seesPlayer) {
    const p = world.player;
    const range = sightRange(world, g);
    const d = dist(g.x, g.z, p.x, p.z);
    const closeness = range > 0 ? Math.min(1, Math.max(0, 1 - d / range)) : 0;
    const wasZero = g.suspicion <= 0;
    g.suspicion = Math.min(1, g.suspicion + GUARD.suspicionRate * dt * (1 + 1.5 * closeness));
    g.target = { x: p.x, z: p.z };
    if (g.mode !== 'suspicious') g.mode = 'suspicious';
    if (wasZero) events.push({ type: 'suspicious', guardId: g.id });
  } else {
    g.suspicion = Math.max(0, g.suspicion - GUARD.suspicionDecay * dt);
    if (g.mode === 'suspicious' && g.suspicion >= GUARD.investigateAt && g.target) {
      g.mode = 'investigate';
      g.wait = 0;
    } else if (g.suspicion === 0 && g.mode === 'suspicious') {
      g.mode = world.phase === 'sneaking' ? 'patrol' : 'search';
    }
  }
  return g.suspicion >= threshold;
}

/** Turns the facing towards yaw by at most maxStep radians. */
function turnTowards(g: Guard, yaw: number, maxStep: number): void {
  const diff = angleDiff(yaw, g.facing);
  g.facing += Math.max(-maxStep, Math.min(maxStep, diff));
}

/**
 * Walks towards (tx, tz), turning to face the walk. Returns true when arrived,
 * or when blocked by a wall (so the caller moves on instead of getting stuck).
 */
function walkTo(world: World, g: Guard, tx: number, tz: number, speed: number, dt: number, turnRate: number): boolean {
  const dx = tx - g.x, dz = tz - g.z;
  const d = Math.hypot(dx, dz);
  if (d < POINT_REACHED) return true;
  turnTowards(g, Math.atan2(dx, dz), turnRate * dt);
  const step = Math.min(speed * dt, d);
  const next = moveCircle(world, g.x, g.z, (dx / d) * step, (dz / d) * step, GUARD.radius);
  const moved = Math.hypot(next.x - g.x, next.z - g.z);
  g.x = next.x;
  g.z = next.z;
  return moved < 1e-6;
}

function nearestRouteIndex(g: Guard): number {
  let best = 0, bestD = Infinity;
  g.route.forEach((w, i) => {
    const d = dist(g.x, g.z, w.x, w.z);
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

/**
 * Patrol: walk to waypoint i, stand for pauses[i] seconds while turning to looks[i], then go on to i + 1.
 * The routeIndex already points at the next waypoint during the pause, so the look is the previous one.
 */
function stepPatrol(world: World, g: Guard, dt: number): void {
  const n = g.route.length;
  const wp = g.route[g.routeIndex];
  if (!wp) return;
  if (g.wait > 0) {
    g.wait = Math.max(0, g.wait - dt);
    const look = g.looks[(g.routeIndex - 1 + n) % n];
    if (typeof look === 'number') turnTowards(g, look, TURN_RATE * dt);
    return;
  }
  if (walkTo(world, g, wp.x, wp.z, GUARD.walkSpeed, dt, TURN_RATE)) {
    g.wait = g.pauses[g.routeIndex] ?? GUARD.waypointPause;
    g.routeIndex = (g.routeIndex + 1) % n;
  }
}

function stepInvestigate(world: World, g: Guard, dt: number): void {
  const t = g.target;
  if (!t) { g.mode = 'patrol'; return; }
  if (g.wait > 0) {
    // Looking around at the noise.
    g.wait -= dt;
    g.facing += LOOK_SPIN * dt;
    if (g.wait <= 0) {
      g.wait = 0;
      g.mode = 'patrol';
      g.target = null;
      // Walk back to the nearest route point first, then continue the loop from there.
      g.routeIndex = nearestRouteIndex(g);
    }
    return;
  }
  if (walkTo(world, g, t.x, t.z, GUARD.investigateSpeed, dt, TURN_RATE)) {
    g.wait = GUARD.investigateTime;
  }
}

/**
 * Chase. While the guard sees the player it runs at them and can hit. Once the sight is broken it runs to
 * world.lastSeen, and switches to search when it gets there. It never homes in on a player it cannot see.
 */
function stepChase(world: World, g: Guard, dt: number, events: GameEvent[]): void {
  const p = world.player;
  if (g.seesPlayer) {
    g.target = { x: p.x, z: p.z };
    world.lastSeen = { x: p.x, z: p.z };
    walkTo(world, g, p.x, p.z, GUARD.chaseSpeed, dt, CHASE_TURN_RATE);
    if (!p.dead && g.hitCooldown <= 0 && dist(g.x, g.z, p.x, p.z) <= GUARD.catchRange) {
      hurtPlayer(world, GUARD.hitDamage, events);
      g.hitCooldown = GUARD.hitCooldown;
    }
    return;
  }
  const t: Vec2 = world.lastSeen ?? { x: g.x, z: g.z };
  g.target = { x: t.x, z: t.z };
  if (walkTo(world, g, t.x, t.z, GUARD.chaseSpeed, dt, CHASE_TURN_RATE)) {
    g.mode = 'search';
    g.target = null;
    g.wait = 0;
  }
}

/** Deterministic pseudo-random value in [0, 1). */
function hash01(n: number): number {
  const s = Math.sin(n) * 43758.5453;
  return s - Math.floor(s);
}

/** Picks a floor point within SEARCH_RADIUS cells of lastSeen (or of the guard if there is none). */
function pickSearchPoint(world: World, g: Guard): void {
  const centre: Vec2 = world.lastSeen ?? { x: g.x, z: g.z };
  const seed = g.x * 37.1 + g.z * 91.7 + world.time * 13.3;
  let pick: Vec2 = { x: centre.x, z: centre.z };
  for (let i = 0; i < 6; i++) {
    const a = hash01(seed + i * 2.1) * Math.PI * 2;
    const r = hash01(seed + i * 2.1 + 0.7) * SEARCH_RADIUS * TILE;
    const x = centre.x + Math.cos(a) * r;
    const z = centre.z + Math.sin(a) * r;
    const [c, row] = cellAt(x, z);
    if (isFloor(tileAt(world, c, row))) { pick = { x, z }; break; }
  }
  g.target = pick;
  g.wait = SEARCH_GIVE_UP;
}

function stepSearch(world: World, g: Guard, dt: number): void {
  if (!g.target || g.wait <= 0) pickSearchPoint(world, g);
  g.wait = Math.max(0, g.wait - dt);
  const t = g.target as Vec2;
  if (walkTo(world, g, t.x, t.z, GUARD.investigateSpeed, dt, TURN_RATE)) pickSearchPoint(world, g);
}

/** Raises the alert: the phase becomes 'alert' and every walking guard chases. */
function raiseAlert(world: World, guardId: string, events: GameEvent[]): void {
  const p = world.player;
  events.push({ type: 'alert', guardId });
  world.stats.alerts++;
  world.phase = 'alert';
  world.phaseTimer = ALERT.alertTime;
  world.lastSeen = { x: p.x, z: p.z };
  for (const g of world.guards) {
    if (!isWalker(g) || g.mode === 'stunned') continue;
    g.mode = 'chase';
    g.target = null;
    g.suspicion = 0;
  }
}

/** A guard that saw the player hide walks to the pot and pulls them out: found, hurt, and the alert. */
function foundPlayer(world: World, g: Guard, events: GameEvent[]): void {
  const p = world.player;
  events.push({ type: 'found', guardId: g.id });
  p.pose = 'stand';
  p.hideCell = null;
  for (const other of world.guards) other.sawHide = false;
  hurtPlayer(world, 1, events);
  raiseAlert(world, g.id, events);
}

/** Walks a guard that saw the player hide to the centre of the pot. */
function stepFindHidden(world: World, g: Guard, dt: number, events: GameEvent[]): void {
  const cell = world.player.hideCell;
  if (!cell) { g.sawHide = false; return; }
  const c = cellCenter(cell);
  walkTo(world, g, c.x, c.z, GUARD.chaseSpeed, dt, CHASE_TURN_RATE);
  if (dist(g.x, g.z, c.x, c.z) <= GUARD.findRange) foundPlayer(world, g, events);
}

/** Advances every guard and the world's alert phase by dt seconds, pushing events. */
export function stepGuards(world: World, dt: number, events: GameEvent[]): void {
  const p = world.player;
  const alertNow = world.phase === 'alert';
  // Timers run faster while the player is hidden under a pot.
  const timerBoost = p.pose === 'hidden' ? GUARD.hiddenTimerBoost : 1;
  if (p.pose !== 'hidden') for (const g of world.guards) g.sawHide = false;
  let raisedBy: Guard | null = null;
  let seenNow = false;

  // Pass 1: sight, suspicion, cameras, dodges. Decides whether the alert is raised this frame.
  for (const g of world.guards) {
    g.hitCooldown = Math.max(0, g.hitCooldown - dt);
    dodgeCooldown.set(g, Math.max(0, (dodgeCooldown.get(g) ?? 0) - dt));

    if (g.kind === 'camera') {
      if (!alertNow) {
        const s = Math.max(g.sweep, 0.05);
        g.sweepT += dt;
        g.facing = g.baseFacing + Math.sin((g.sweepT * SECURITY_CAM.sweepSpeed) / s) * s;
      }
      g.seesPlayer = canSeePlayer(world, g);
      if (g.seesPlayer) {
        seenNow = true;
        if (!alertNow && !raisedBy) raisedBy = g;
      } else {
        checkOrnamentDodge(world, g, events);
      }
      continue;
    }

    if (g.mode === 'stunned') {
      g.seesPlayer = false;
      g.sawHide = false;
      g.stun -= dt;
      if (g.stun <= 0) {
        g.stun = 0;
        g.mode = world.phase === 'sneaking' ? 'patrol' : 'search';
        g.target = null;
        g.wait = 0;
      }
      continue;
    }

    g.seesPlayer = canSeePlayer(world, g);
    if (g.seesPlayer) {
      seenNow = true;
      if (alertNow && g.mode !== 'chase') { g.mode = 'chase'; g.target = null; }
    } else {
      checkOrnamentDodge(world, g, events);
    }
    if (!alertNow && g.mode !== 'chase') {
      if (updateSuspicion(world, g, dt, events) && !raisedBy) raisedBy = g;
    }
  }

  // Pass 2: alert phase transitions.
  if (raisedBy) {
    raiseAlert(world, raisedBy.id, events);
  } else if (world.phase === 'alert') {
    if (seenNow) {
      world.phaseTimer = ALERT.alertTime;
      world.lastSeen = { x: p.x, z: p.z };
    } else {
      world.phaseTimer -= dt * timerBoost;
      if (world.phaseTimer <= 0) {
        events.push({ type: 'evasion' });
        world.phase = 'evasion';
        world.phaseTimer = ALERT.evasionTime;
        for (const g of world.guards) {
          if (isWalker(g) && g.mode === 'chase') { g.mode = 'search'; g.target = null; g.wait = 0; }
        }
      }
    }
  } else if (world.phase === 'evasion') {
    world.phaseTimer -= dt * timerBoost;
    if (world.phaseTimer <= 0) {
      events.push({ type: 'sneaking' });
      world.phase = 'sneaking';
      world.phaseTimer = 0;
      for (const g of world.guards) {
        if (!isWalker(g) || g.mode === 'stunned') continue;
        g.mode = 'patrol';
        g.suspicion = 0;
        g.target = null;
        g.wait = 0;
      }
    }
  }

  // Pass 3: movement by mode.
  for (const g of world.guards) {
    if (!isWalker(g) || g.mode === 'stunned') continue;
    if (g.sawHide) { stepFindHidden(world, g, dt, events); continue; }
    switch (g.mode) {
      case 'patrol': stepPatrol(world, g, dt); break;
      case 'suspicious': turnTowards(g, yawTo(g.x, g.z, p.x, p.z), 6 * dt); break;
      case 'investigate': stepInvestigate(world, g, dt); break;
      case 'chase': stepChase(world, g, dt, events); break;
      case 'search': stepSearch(world, g, dt); break;
    }
  }
}

/**
 * Called by world.ts the frame the player ducks under a pot. Each walking guard that saw them a moment ago and is
 * within seeHideRange walks over to pull them out (see stepGuards).
 */
export function onPlayerHide(world: World): void {
  const p = world.player;
  if (p.pose !== 'hidden') return;
  for (const g of world.guards) {
    if (!isWalker(g) || g.mode === 'stunned') continue;
    if (!g.seesPlayer) continue;
    if (dist(g.x, g.z, p.x, p.z) > GUARD.seeHideRange) continue;
    g.sawHide = true;
    g.mode = 'chase';
    g.target = null;
  }
}

/** Called by world.ts when a pebble lands: guards in earshot go to investigate. */
export function hearNoise(world: World, x: number, z: number, radius: number): void {
  for (const g of world.guards) {
    if (!isWalker(g)) continue;
    if (dist(g.x, g.z, x, z) > radius) continue;
    if (g.mode === 'patrol' || g.mode === 'suspicious' || g.mode === 'investigate') {
      g.mode = 'investigate';
      g.target = { x, z };
      g.wait = 0;
    } else if (g.mode === 'search' && world.phase !== 'sneaking') {
      g.target = { x, z };
      g.wait = SEARCH_GIVE_UP;
    }
  }
}

/** Called by world.ts when the player bonks: returns the guard knocked out, or null. */
export function tryBonk(world: World, events: GameEvent[]): Guard | null {
  const p = world.player;
  if (p.dead) return null;
  let best: Guard | null = null;
  let bestD = Infinity;
  for (const g of world.guards) {
    if (!isWalker(g) || g.mode === 'stunned') continue;
    const d = dist(g.x, g.z, p.x, p.z);
    if (d > PLAYER.bonkRange || d >= bestD) continue;
    if (d > 1e-6 && Math.abs(angleDiff(yawTo(p.x, p.z, g.x, g.z), p.facing)) > BONK_ARC) continue;
    best = g;
    bestD = d;
  }
  if (!best) return null;
  best.mode = 'stunned';
  best.stun = GUARD.stunTime;
  best.suspicion = 0;
  best.target = null;
  events.push({ type: 'bonk', guardId: best.id });
  world.stats.bonks++;
  return best;
}
