// Gnome Pop simulation: pure functions over a plain World. No Phaser, no DOM, no randomness.
import {
  DRIFTERS, ECONOMY, MAP_H, MAP_W, PATH_WIDTH, SIM_STEP_MS, TOWER_RADIUS, TOWERS, WAVE_COUNT,
  layerTotal, type ProjectileKind, type TowerKind, type TowerLevel,
} from '../config';
import { PATH_LENGTH, distanceToPath, pointAt } from './path';
import { waveSpawns } from './waves';
import type { Drifter, Projectile, SimEvent, Tower, World } from './types';

/** Extra reach of a projectile's hit test beyond the drifter's radius. */
const HIT_PAD = 4;
/** Spacing along the path between the drifters a pop releases. */
const CHILD_SPACING_PX = 10;
/** Projectiles this far off the map are dropped. */
const OFFMAP_MARGIN = 50;

export function createWorld(): World {
  return {
    timeMs: 0, waveTimeMs: 0, acorns: ECONOMY.startAcorns, lives: ECONOMY.startLives, wave: 0, phase: 'build',
    drifters: [], towers: [], projectiles: [], spawnQueue: [], nextId: 1, pops: 0, leaksThisWave: 0,
  };
}

function isOver(world: World): boolean {
  return world.phase === 'won' || world.phase === 'lost';
}

export function canPlace(world: World, kind: TowerKind, x: number, y: number): boolean {
  if (isOver(world)) return false;
  if (world.acorns < TOWERS[kind].cost) return false;
  if (x < TOWER_RADIUS || x > MAP_W - TOWER_RADIUS || y < TOWER_RADIUS || y > MAP_H - TOWER_RADIUS) return false;
  if (distanceToPath(x, y) < PATH_WIDTH / 2 + TOWER_RADIUS) return false;
  return world.towers.every(t => Math.hypot(t.x - x, t.y - y) >= 2 * TOWER_RADIUS);
}

export function placeTower(world: World, kind: TowerKind, x: number, y: number): SimEvent[] {
  if (!canPlace(world, kind, x, y)) return [];
  const cost = TOWERS[kind].cost;
  world.acorns -= cost;
  const id = world.nextId++;
  world.towers.push({ id, kind, x, y, level: 0, cooldownMs: 0, spent: cost, pops: 0, angle: -Math.PI / 2 });
  return [{ type: 'place', towerId: id, kind }];
}

export function upgradeCost(tower: Tower): number | null {
  return tower.level === 2 ? null : TOWERS[tower.kind].upgradeCosts[tower.level];
}

export function upgradeTower(world: World, towerId: number): SimEvent[] {
  const t = world.towers.find(tw => tw.id === towerId);
  if (!t || isOver(world)) return [];
  const cost = upgradeCost(t);
  if (cost === null || world.acorns < cost) return [];
  world.acorns -= cost;
  t.spent += cost;
  const level = (t.level + 1) as 1 | 2;
  t.level = level;
  return [{ type: 'upgrade', towerId, kind: t.kind, level }];
}

export function sellValue(tower: Tower): number {
  return Math.floor(tower.spent * ECONOMY.sellRefund);
}

export function sellTower(world: World, towerId: number): SimEvent[] {
  const idx = world.towers.findIndex(tw => tw.id === towerId);
  if (idx < 0) return [];
  const refund = sellValue(world.towers[idx]);
  world.towers.splice(idx, 1);
  world.acorns += refund;
  return [{ type: 'sell', towerId, refund }];
}

export function startWave(world: World): SimEvent[] {
  if (world.phase !== 'build') return [];
  world.wave++;
  world.phase = 'wave';
  world.waveTimeMs = 0;
  world.leaksThisWave = 0;
  world.spawnQueue = [...waveSpawns(world.wave)];
  return [{ type: 'waveStart', wave: world.wave }];
}

export function step(world: World, dtMs: number): SimEvent[] {
  if (isOver(world) || !(dtMs > 0)) return [];
  const events: SimEvent[] = [];
  let left = dtMs;
  while (left > 0 && !isOver(world)) {
    const chunk = Math.min(SIM_STEP_MS, left);
    tick(world, chunk, events);
    left -= chunk;
  }
  return events;
}

// ---------- One sub-step ----------

function tick(world: World, dt: number, events: SimEvent[]): void {
  world.timeMs += dt;
  world.waveTimeMs += dt;
  if (world.phase === 'wave') {
    spawnStep(world);
    moveStep(world, dt, events);
    if (world.lives <= 0) {
      world.phase = 'lost';
      events.push({ type: 'lost' });
      return;
    }
  }
  towerStep(world, dt, events);
  projectileStep(world, dt, events);
  if (world.phase === 'wave') waveEndStep(world, events);
}

function spawnStep(world: World): void {
  while (world.spawnQueue.length > 0 && world.spawnQueue[0].atMs <= world.waveTimeMs) {
    const s = world.spawnQueue.shift();
    if (!s) break;
    world.drifters.push({
      id: world.nextId++, tier: s.tier, hp: DRIFTERS[s.tier].hp, dist: 0, slowFactor: 1, slowUntilMs: 0,
    });
  }
}

function moveStep(world: World, dt: number, events: SimEvent[]): void {
  const alive: Drifter[] = [];
  for (const d of world.drifters) {
    const mult = world.timeMs < d.slowUntilMs ? d.slowFactor : 1;
    d.dist += DRIFTERS[d.tier].speed * mult * dt / 1000;
    if (d.dist < PATH_LENGTH) {
      alive.push(d);
      continue;
    }
    const before = world.lives;
    world.lives = Math.max(0, world.lives - layerTotal(d.tier));
    world.leaksThisWave++;
    events.push({ type: 'leak', tier: d.tier, livesLost: before - world.lives });
  }
  world.drifters = alive;
}

function inRange(t: Tower, range: number, d: Drifter): boolean {
  const p = pointAt(d.dist);
  return Math.hypot(p.x - t.x, p.y - t.y) <= range + DRIFTERS[d.tier].radius;
}

/** The in-range drifter furthest along the path ("first"). */
function pickTarget(world: World, t: Tower, range: number): Drifter | undefined {
  let best: Drifter | undefined;
  for (const d of world.drifters) {
    if (inRange(t, range, d) && (!best || d.dist > best.dist)) best = d;
  }
  return best;
}

function towerStep(world: World, dt: number, events: SimEvent[]): void {
  for (const t of world.towers) {
    t.cooldownMs = Math.max(0, t.cooldownMs - dt);
    if (world.phase !== 'wave' || t.cooldownMs > 0) continue;
    const level = TOWERS[t.kind].levels[t.level];
    const target = pickTarget(world, t, level.range);
    if (!target) continue;
    t.cooldownMs = level.fireMs;
    const aim = pointAt(target.dist);
    t.angle = Math.atan2(aim.y - t.y, aim.x - t.x);
    events.push({ type: 'fire', towerId: t.id, kind: t.kind });
    fire(world, t, level, aim, events);
  }
}

function fire(world: World, t: Tower, level: TowerLevel, aim: { x: number; y: number }, events: SimEvent[]): void {
  const projectile = TOWERS[t.kind].projectile;
  if (projectile === null) {
    soak(world, t, level, events);
    return;
  }
  const dx = aim.x - t.x;
  const dy = aim.y - t.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  if (projectile === 'pebble') {
    addProjectile(world, 'pebble', t, {
      vx: ux * level.projectileSpeed, vy: uy * level.projectileSpeed,
      ttlMs: (level.range * 1.3 / level.projectileSpeed) * 1000,
      pierce: level.pierce, damage: level.damage, splash: 0,
    });
  } else if (projectile === 'thorn') {
    for (let i = 0; i < level.count; i++) {
      const a = (i * 2 * Math.PI) / level.count;
      addProjectile(world, 'thorn', t, {
        vx: Math.cos(a) * level.projectileSpeed, vy: Math.sin(a) * level.projectileSpeed,
        ttlMs: level.range / level.projectileSpeed * 1000,
        pierce: level.pierce, damage: level.damage, splash: 0,
      });
    }
  } else {
    addProjectile(world, 'acorn', t, {
      vx: ux * level.projectileSpeed, vy: uy * level.projectileSpeed,
      ttlMs: dist / level.projectileSpeed * 1000,
      pierce: 1, damage: level.damage, splash: level.splash,
    });
  }
}

interface ShotSpec {
  vx: number; vy: number; ttlMs: number; pierce: number; damage: number; splash: number;
}

function addProjectile(world: World, kind: ProjectileKind, t: Tower, s: ShotSpec): void {
  const p: Projectile = {
    id: world.nextId++, kind, towerId: t.id, x: t.x, y: t.y, vx: s.vx, vy: s.vy,
    ttlMs: s.ttlMs, pierceLeft: s.pierce, damage: s.damage, splash: s.splash, hitIds: [],
  };
  world.projectiles.push(p);
}

/** Sprinkler: wets every drifter in range, and hits them directly if the level does damage. */
function soak(world: World, t: Tower, level: TowerLevel, events: SimEvent[]): void {
  events.push({ type: 'soak', towerId: t.id, x: t.x, y: t.y, radius: level.range });
  for (const d of [...world.drifters]) {
    if (!inRange(t, level.range, d)) continue;
    d.slowFactor = 1 - (1 - level.slow) * DRIFTERS[d.tier].slowable;
    d.slowUntilMs = world.timeMs + level.slowMs;
    if (level.damage > 0) damageDrifter(world, d, level.damage, t.id, events);
  }
}

function projectileStep(world: World, dt: number, events: SimEvent[]): void {
  const keep: Projectile[] = [];
  for (const p of world.projectiles) {
    p.x += p.vx * dt / 1000;
    p.y += p.vy * dt / 1000;
    p.ttlMs -= dt;
    if (p.kind === 'acorn') {
      if (p.ttlMs <= 0 || touchesAny(world, p)) {
        explode(world, p, events);
        continue;
      }
    } else {
      hitPierce(world, p, events);
      if (p.pierceLeft <= 0 || p.ttlMs <= 0) continue;
    }
    if (isOffMap(p)) continue;
    keep.push(p);
  }
  world.projectiles = keep;
}

/** Distance from a projectile to a drifter's position on the path. */
function distTo(p: Projectile, d: Drifter): number {
  const pos = pointAt(d.dist);
  return Math.hypot(pos.x - p.x, pos.y - p.y);
}

function touchesAny(world: World, p: Projectile): boolean {
  return world.drifters.some(d => distTo(p, d) < DRIFTERS[d.tier].radius + HIT_PAD);
}

/** Pebbles and thorns: hit the nearest unhit drifters until the pierce runs out. */
function hitPierce(world: World, p: Projectile, events: SimEvent[]): void {
  const hits = world.drifters
    .map(d => ({ d, gap: distTo(p, d) - DRIFTERS[d.tier].radius - HIT_PAD }))
    .filter(h => h.gap < 0 && !p.hitIds.includes(h.d.id))
    .sort((a, b) => a.gap - b.gap);
  for (const { d } of hits) {
    if (p.pierceLeft <= 0) break;
    p.hitIds.push(d.id);
    p.pierceLeft--;
    damageDrifter(world, d, p.damage, p.towerId, events);
  }
}

function explode(world: World, p: Projectile, events: SimEvent[]): void {
  events.push({ type: 'splash', x: p.x, y: p.y, radius: p.splash });
  for (const d of [...world.drifters]) {
    const pos = pointAt(d.dist);
    if (Math.hypot(pos.x - p.x, pos.y - p.y) <= p.splash) {
      damageDrifter(world, d, p.damage, p.towerId, events);
    }
  }
}

function isOffMap(p: Projectile): boolean {
  return p.x < -OFFMAP_MARGIN || p.x > MAP_W + OFFMAP_MARGIN || p.y < -OFFMAP_MARGIN || p.y > MAP_H + OFFMAP_MARGIN;
}

function waveEndStep(world: World, events: SimEvent[]): void {
  if (world.spawnQueue.length > 0 || world.drifters.length > 0) return;
  const bonus = ECONOMY.waveBonusBase + world.wave;
  world.acorns += bonus;
  events.push({ type: 'waveEnd', wave: world.wave, bonus, leaks: world.leaksThisWave });
  world.projectiles = [];
  if (world.wave >= WAVE_COUNT) {
    world.phase = 'won';
    events.push({ type: 'won' });
  } else {
    world.phase = 'build';
  }
}

/** Takes `dmg` off a drifter; a popped layer releases its children, which take any excess damage. */
function damageDrifter(world: World, d: Drifter, dmg: number, towerId: number, events: SimEvent[]): void {
  d.hp -= dmg;
  if (d.hp > 0) return;
  const excess = -d.hp;
  const idx = world.drifters.indexOf(d);
  if (idx >= 0) world.drifters.splice(idx, 1);
  world.pops++;
  world.acorns += ECONOMY.acornsPerPop;
  const tower = world.towers.find(t => t.id === towerId);
  if (tower) tower.pops++;
  const pos = pointAt(d.dist);
  events.push({ type: 'pop', x: pos.x, y: pos.y, tier: d.tier, towerId });

  const children = DRIFTERS[d.tier].children;
  if (!children) return;
  const released: Drifter[] = [];
  for (let k = 1; k <= children.count; k++) {
    const child: Drifter = {
      id: world.nextId++,
      tier: children.tier,
      hp: DRIFTERS[children.tier].hp,
      dist: Math.max(0, d.dist - k * CHILD_SPACING_PX),
      slowFactor: d.slowFactor,
      slowUntilMs: d.slowUntilMs,
    };
    world.drifters.push(child);
    released.push(child);
  }
  if (excess > 0) {
    for (const child of released) damageDrifter(world, child, excess, towerId, events);
  }
}
