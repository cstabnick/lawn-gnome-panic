// Pedestrians: townsgnomes that wander the sidewalks. A speeding mower scares them into running with their hands up;
// a bullet cracks them apart into clay shards (no gore) and another townsgnome wanders in.
import * as THREE from 'three';
import type { GnomeLook, GnomeModel } from '@lawn/gnome';
import { angleDiff, clampToWorld, pushOutOfBoxes } from '../vehicle/collide';
import { PEDESTRIANS, biomeAt } from '../config';
import { biomeLookFor, clearHandsUp, makeGnome, poseHandsUp, randomGnomeName, randomTownLook } from './gnomes';
import { createRagdoll, impulse, poseRagdoll, ragdollCentre, resetPose, stepRagdoll, type Ragdoll } from './ragdoll';
import { aboveGround, heightAt } from '../terrain/terrain';
import { runOverHit } from '../police/runOver';
import type { Fx, Npc, Npcs, Vehicle, World } from '../types';
import { inKeepOut, type KeepOutZone } from '../cutscene/liveArea';
import { createAnimator, type Animator } from '../anim/animator';
import { PAIR_GAP } from '../anim/types';
import { angerFor, cheerFor, fleeStyleFor, gaitFor, idleFor, pairFor, personaFor, startleFor, yawToward, type Persona } from '../anim/persona';
import { animStride, newAnimClock, stepAnimClock, type AnimClock } from './animStride';
import { SOCIAL, SOCIAL_ANIMS, freshMemory, type ReactionKind, type SocialMemory, type Temper } from '../social/types';
import { temperFor } from '../social/mood';

type PlayerStateLike = Parameters<GnomeModel['update']>[0];

/** Hit test: horizontal radius and the height band of a gnome's body. */
const HIT_RADIUS = 0.5;
const HIT_TOP = 1.2;
/** Body radius used for walls and boxes. */
const BODY_R = 0.4;
/** Max yaw change, radians per second. */
const TURN_RATE = 10;
/** Distance at which a walking gnome counts as arrived. */
const ARRIVE_DIST = 0.6;
const WALK_TARGET_RANGE = 30;
const IDLE_MIN = 1;
const IDLE_MAX = 4;
/** Vehicles faster than this scare pedestrians. */
const SCARE_SPEED = 4;
const SCARE_HEADING = 0.5;
/** Spawn pedestrians at least this far from the player. */
const SPAWN_MIN_PLAYER = 8;
/** Recycled pedestrians reappear this far from the player. */
const RECYCLE_MIN = 30;
const RECYCLE_MAX = 80;
/** Extra gnomes above PEDESTRIANS.count tolerated before the farthest idle ones are removed. */
const EXTRA_SLACK = 4;
/** A walking gnome that has not moved this far in STUCK_WINDOW seconds picks a new target. */
const STUCK_WINDOW = 2;
const STUCK_DIST = 0.5;
/** A downed gnome gets up after lying this still for this long, or after RAGDOLL_MAX seconds in all. */
const RAGDOLL_LIE = 1.1;
const RAGDOLL_MAX = 7;

type NpcTrait = 'normal' | 'grumpy' | 'spectator';

// What a pedestrian does when it stops, how it walks and who it pairs up with: anim/persona.ts (by archetype, place, time).
/** Chance a pedestrian that arrives at a spot (and is not crowded) plays an idle loop, and its idle length then. */
const IDLE_ANIM_CHANCE = 0.7;
const IDLE_ANIM_MIN = 2.5;
/** A knock slower than this (m/s) leaves a gnome dazed rather than running. */
const SOFT_KNOCK = 9;
/** A flying vehicle closer than this (m, sideways) and higher than FLYOVER_UP over a standing gnome makes it look up. */
const FLYOVER_R = 30;
const FLYOVER_UP = 5;
/** Safety cap: at most CROWD_CAP idle pedestrians in one CROWD_CELL-metre square cell of the world. */
export const CROWD_CAP = 6;
export const CROWD_CELL = 12;

/** Private per-gnome bookkeeping (kept out of the Npc contract). */
interface Aux {
  /** Seconds of idling left. */
  idle: number;
  /** Own clock: drives the flee wobble and the hands-up sway. */
  clock: number;
  /** Extra heading added for the rest of this flee after a blocked run: 0 or ±PI/2. */
  turn: number;
  /** Walking progress check. */
  stuckT: number;
  anchorX: number;
  anchorZ: number;
  /** The skeleton while state is 'ragdoll'. */
  rag: Ragdoll | null;
  /** Where the gnome flees from once it gets up. */
  upFromX: number;
  upFromZ: number;
  trait: NpcTrait;
  /** The animation this gnome plays: idle loop, wave, panic, shake-fist, cheer or clap. */
  anim: Animator;
  /** Fleeing with the 'panic' arms loop instead of the hands-up pose. */
  panic: boolean;
  /** Seconds until the recycle step may look for a new walk point again (set after a failed search). */
  recycleT: number;
  /** Pose level of detail (animStride.ts): far gnomes are posed every few frames. */
  animClock: AnimClock;
  /** Character (anim/persona.ts): sets the walk style, the idles and the pairs. */
  persona: Persona;
  /** Own walking speed as a multiple of PEDESTRIANS.walkSpeed (its gait, anim/persona.ts). */
  speedMul: number;
  /** How hard the last knock was (m/s): soft knocks get up dazed instead of running. */
  knock: number;
  /** Seconds until this gnome may look up at a flyover again. */
  lookT: number;
  /** Social: temper, fixed for its life (social/mood.ts temperFor). Re-rolled when the gnome is recycled. */
  temper: Temper;
  /** Social: what this gnome remembers of the player. Reset when recycled. */
  mem: SocialMemory;
  /** Social: seconds left of a hostile spell (0 = not hostile). */
  hostileT: number;
  /** Social: seconds until the next swing while hostile. */
  swingT: number;
  /** Social: seconds until a swing started by the last punch lands. 0 = no swing pending. */
  hitT: number;
}

function freshAux(x: number, z: number): Aux {
  const r = Math.random();
  const trait: NpcTrait = r < 0.22 ? 'grumpy' : r < 0.45 ? 'spectator' : 'normal';
  const persona = personaFor(trait);
  return { idle: 0, clock: Math.random() * 10, turn: 0, stuckT: 0, anchorX: x, anchorZ: z, rag: null, upFromX: x, upFromZ: z, trait, anim: createAnimator(), panic: false, recycleT: 0, animClock: newAnimClock(Math.floor(Math.random() * 4)), persona, speedMul: 1, knock: 0, lookT: 0, temper: temperFor(trait, persona), mem: freshMemory(), hostileT: 0, swingT: 0, hitT: 0 };
}

function rnd<T>(a: readonly T[]): T {
  return a[Math.floor(Math.random() * a.length)];
}

/** Side of one cell of the walk-point index, m. */
const WALK_CELL = 64;
type WalkPoint = { x: number; z: number };
/** Spatial index of each walkPoints array, built once (the array never changes after the world is built). */
const walkIndex = new WeakMap<readonly WalkPoint[], Map<string, WalkPoint[]>>();

function cellKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

function indexFor(points: readonly WalkPoint[]): Map<string, WalkPoint[]> {
  let idx = walkIndex.get(points);
  if (!idx) {
    idx = new Map<string, WalkPoint[]>();
    for (const p of points) {
      const k = cellKey(Math.floor(p.x / WALK_CELL), Math.floor(p.z / WALK_CELL));
      let arr = idx.get(k);
      if (!arr) {
        arr = [];
        idx.set(k, arr);
      }
      arr.push(p);
    }
    walkIndex.set(points, idx);
  }
  return idx;
}

/**
 * A random walk point whose distance from (x, z) is within [minD, maxD]. Prefers a spot at least 8 m from every gnome
 * in `avoid`: it tries up to 16 random candidates, then falls back to any candidate in range.
 */
function pickNear(
  world: World,
  x: number,
  z: number,
  minD: number,
  maxD: number,
  avoid?: readonly Npc[],
): WalkPoint | null {
  let pool: readonly WalkPoint[] = world.walkPoints;
  if (Number.isFinite(maxD)) {
    const idx = indexFor(world.walkPoints);
    const gathered: WalkPoint[] = [];
    const cx0 = Math.floor((x - maxD) / WALK_CELL), cx1 = Math.floor((x + maxD) / WALK_CELL);
    const cz0 = Math.floor((z - maxD) / WALK_CELL), cz1 = Math.floor((z + maxD) / WALK_CELL);
    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cz = cz0; cz <= cz1; cz++) {
        const arr = idx.get(cellKey(cx, cz));
        if (arr) for (const p of arr) gathered.push(p);
      }
    }
    pool = gathered;
  }
  const ok = pool.filter((p) => {
    const d = Math.hypot(p.x - x, p.z - z);
    return d >= minD && d <= maxD;
  });
  if (ok.length === 0) return null;
  if (avoid && avoid.length > 0) {
    const near = (p: WalkPoint): number => avoid.reduce((c, o) => c + (Math.hypot(o.x - p.x, o.z - p.z) < 8 ? 1 : 0), 0);
    let best: WalkPoint | null = null;
    let bestN = Infinity;
    for (let i = 0; i < 16; i++) {
      const p = rnd(ok);
      const c = near(p);
      if (c === 0) return p;
      if (c < bestN) {
        best = p;
        bestN = c;
      }
    }
    // Every candidate has company. A sparse pocket (3 walk points in a whole ring) used to take the fallback "any
    // candidate" and pile every spawn and recycle onto itself: refuse a spot that already holds a small crowd.
    return bestN >= CROWD_CAP / 2 ? null : best;
  }
  return rnd(ok);
}

/** Choose a new walk target within WALK_TARGET_RANGE of the gnome, avoiding crowded spots. */
function pickTarget(n: Npc, world: World, all?: readonly Npc[]): void {
  const p = pickNear(world, n.x, n.z, 0, WALK_TARGET_RANGE, all) ?? (world.walkPoints.length > 0 ? rnd(world.walkPoints) : null);
  if (p) {
    n.targetX = p.x;
    n.targetZ = p.z;
  } else {
    n.targetX = n.x;
    n.targetZ = n.z;
  }
}

function resetStuck(n: Npc, a: Aux): void {
  a.stuckT = 0;
  a.anchorX = n.x;
  a.anchorZ = n.z;
}

/**
 * Move along `heading` at `speed` for dt, push out of boxes, stay in the world, and ease yaw toward the heading.
 * Returns true when a box blocked the way.
 */
function moveAlong(n: Npc, world: World, dt: number, heading: number, speed: number): boolean {
  const p = pushOutOfBoxes(n.x + Math.sin(heading) * speed * dt, n.z + Math.cos(heading) * speed * dt, BODY_R, world.boxes, heightAt(n.x, n.z));
  const c = clampToWorld(p.x, p.z, world.half, BODY_R);
  n.x = c.x;
  n.z = c.z;
  const maxStep = TURN_RATE * dt;
  const diff = angleDiff(heading, n.yaw);
  n.yaw += Math.max(-maxStep, Math.min(maxStep, diff));
  return p.hit;
}

/** A driving vehicle heading toward the gnome, close enough to scare it, or null. */
function scaringVehicle(n: Npc, vehicles: Vehicle[]): Vehicle | null {
  for (const v of vehicles) {
    if (Math.abs(v.speed) <= SCARE_SPEED) continue;
    const dx = n.x - v.x;
    const dz = n.z - v.z;
    const d = Math.hypot(dx, dz);
    if (d < 1e-3 || d >= PEDESTRIANS.vehicleScare) continue;
    // Direction of travel: forward, flipped when reversing.
    const dir = Math.sign(v.speed);
    const dot = (Math.sin(v.yaw) * dir * dx + Math.cos(v.yaw) * dir * dz) / d;
    if (dot > SCARE_HEADING) return v;
  }
  return null;
}

export function createNpcs(scene: THREE.Scene, _world: World, fx: Fx): Npcs {
  let nextId = 1;
  let seeded = false;
  /** A live-world cutscene's clear zones (setKeepOut), and whether the gnomes inside still have to be moved out. */
  let keepOut: KeepOutZone[] | null = null;
  let purge = false;
  /** Social: where the player stood at the last update(), and whether they are on foot (hostile gnomes chase only then). */
  let curPlayerX = 0, curPlayerZ = 0, playerOnFoot = true;
  const aux = new WeakMap<Npc, Aux>();
  const ps = {
    position: new THREE.Vector3(),
    velocity: new THREE.Vector3(),
    facing: 0,
    grounded: true,
    jumpsUsed: 0,
    sitting: false,
  } as PlayerStateLike;

  function getAux(n: Npc): Aux {
    let a = aux.get(n);
    if (!a) {
      a = freshAux(n.x, n.z);
      a.speedMul = gaitFor(n.id, a.persona).speedMul;
      aux.set(n, a);
    }
    return a;
  }

  /** Start (or restart) a flee from the point (fromX, fromZ). */
  function startFlee(n: Npc, a: Aux, fromX: number, fromZ: number): void {
    n.state = 'flee';
    n.fleeTime = PEDESTRIANS.fleeSeconds;
    n.fromX = fromX;
    n.fromZ = fromZ;
    a.turn = 0;
    a.hostileT = 0;
    a.anim.cancel(n.model);
    // A flee arm loop (panic or a run variant); null leaves the hands-up pose in tick() to do it.
    const arms = fleeStyleFor();
    a.panic = arms !== null && a.anim.play(arms, { loop: true });
  }

  /** The walk overlay for this gnome's character (or the plain walk). */
  function startWalkStyle(n: Npc, a: Aux): void {
    const { style } = gaitFor(n.id, a.persona);
    if (style) a.anim.play(style, { offset: Math.random() });
    else a.anim.stop();
  }

  /** An idle gnome within reach that is free to pair up with n, or null. */
  function pairPartner(n: Npc): Npc | null {
    for (const o of npcs.list) {
      if (o === n || o.state !== 'idle' || o.quest || o.calm) continue;
      const ao = getAux(o);
      if (ao.anim.current?.pair || ao.idle < 1.5) continue;
      if (Math.hypot(o.x - n.x, o.z - n.z) < PAIR_GAP + 1.3) return o;
    }
    return null;
  }

  /** n and o face each other and do a pair animation for a few seconds. */
  function startPair(n: Npc, a: Aux, o: Npc): void {
    const ao = getAux(o);
    const [mine, theirs] = pairFor(a.persona, ao.persona);
    n.yaw = yawToward(n.x, n.z, o.x, o.z);
    o.yaw = yawToward(o.x, o.z, n.x, n.z);
    n.state = 'idle';
    a.idle = 3 + Math.random() * 2;
    ao.idle = a.idle;
    a.anim.play(mine, { loop: true });
    ao.anim.play(theirs, { loop: true });
  }

  /** A hostile gnome gives up: back to idle, cooled down, shakes a fist and walks off. */
  function endHostile(n: Npc, a: Aux): void {
    n.state = 'idle';
    a.idle = 2.5;
    a.hostileT = 0;
    a.hitT = 0;
    a.mem.anger = Math.min(a.mem.anger, 0.4);
    a.anim.play(angerFor(), { loop: false });
  }

  function knockNpc(n: Npc, a: Aux, vx: number, vy: number, vz: number, spin: number, fromX: number, fromZ: number): boolean {
    a.upFromX = fromX;
    a.upFromZ = fromZ;
    a.knock = Math.max(n.state === 'ragdoll' ? a.knock : 0, Math.hypot(vx, vy, vz));
    if (n.state === 'ragdoll' && a.rag) {
      impulse(a.rag, vx, vy, vz, spin);
      return false;
    }
    const sp = n.state === 'flee' ? PEDESTRIANS.fleeSpeed : 0;
    a.anim.cancel(n.model);
    a.panic = false;
    a.rag = createRagdoll(n.x, heightAt(n.x, n.z), n.z, n.yaw, Math.sin(n.yaw) * sp, Math.cos(n.yaw) * sp);
    impulse(a.rag, vx, vy, vz, spin);
    n.state = 'ragdoll';
    clearHandsUp(n.model);
    return true;
  }

  function tickRagdoll(n: Npc, a: Aux, dt: number, world: World): void {
    const r = a.rag;
    if (!r) { n.state = 'walk'; return; }
    stepRagdoll(r, dt, world.boxes);
    const c = { x: 0, y: 0, z: 0 };
    ragdollCentre(r, c);
    const cl = clampToWorld(c.x, c.z, world.half, BODY_R);
    n.x = cl.x;
    n.z = cl.z;
    poseRagdoll(n.model, r);
    // Up again once it has lain still, or after a long tumble.
    if ((r.still > RAGDOLL_LIE && r.age > 0.6) || r.age > RAGDOLL_MAX) {
      a.rag = null;
      resetPose(n.model);
      n.yaw = Math.atan2(n.x - a.upFromX, n.z - a.upFromZ);
      n.model.object.position.set(n.x, heightAt(n.x, n.z), n.z);
      resetStuck(n, a);
      // A hostile gnome that was still in its fight gets up swinging again.
      if (a.hostileT > 0 && !n.calm) {
        n.state = 'hostile';
        a.anim.play('get-up', { loop: false });
      // A soft knock (a nudge, a slow bump), a calm gnome, or now and then anyone: get up dazed and stay put. Else run.
      } else if (n.calm || a.knock < SOFT_KNOCK || Math.random() < 0.3) {
        n.state = 'idle';
        a.idle = 4;
        const after = rnd(['dizzy', 'dust-off', 'shake-fist', 'hurt-arm', 'dust-hat'] as const);
        a.anim.play('get-up', { onEnd: () => { if (n.state === 'idle') a.anim.play(after, { loop: false }); } });
      } else {
        startFlee(n, a, a.upFromX, a.upFromZ);
      }
      a.knock = 0;
    }
  }

  function seed(world: World, px: number, pz: number): void {
    seeded = true;
    for (let i = 0; i < PEDESTRIANS.count; i++) {
      const p = pickNear(world, px, pz, SPAWN_MIN_PLAYER, PEDESTRIANS.recycleDistance, npcs.list)
        ?? pickNear(world, px, pz, SPAWN_MIN_PLAYER, Infinity, npcs.list)
        ?? rnd(world.walkPoints);
      const look = biomeLookFor(p.x, p.z);
      const model = makeGnome(scene, look);
      model.object.position.set(p.x, heightAt(p.x, p.z), p.z);
      const n: Npc = {
        id: nextId++, name: randomGnomeName(), x: p.x, z: p.z, yaw: Math.random() * Math.PI * 2,
        state: 'walk', fleeTime: 0, fromX: p.x, fromZ: p.z, targetX: p.x, targetZ: p.z, look, model,
      };
      pickTarget(n, world, npcs.list);
      const a = freshAux(n.x, n.z);
      aux.set(n, a);
      npcs.list.push(n);
    }
  }

  function tick(n: Npc, dt: number, world: World, px: number, pz: number, vehicles: Vehicle[]): void {
    const a = getAux(n);
    a.clock += dt;

    // Scare: a speeding mower heading at a gnome makes it run.
    if (n.state === 'ragdoll') {
      tickRagdoll(n, a, dt, world);
      return;
    }

    // Run over: a fast vehicle that reaches a standing gnome flings it.
    for (const v of vehicles) {
      if (Math.abs(v.x - n.x) > 15 || Math.abs(v.z - n.z) > 15) continue;
      if (!runOverHit(v, n.x, n.z, BODY_R, dt)) continue;
      const dx = n.x - v.x, dz = n.z - v.z;
      const sp = v.speed;
      const dir = Math.sign(sp);
      const vx = Math.sin(v.yaw) * dir, vz = Math.cos(v.yaw) * dir;
      const side = (dx * vz - dz * vx) > 0 ? 1 : -1;
      const f = Math.min(Math.abs(sp), 30);
      // Forward with a little sideways kick, and up: faster is higher and spinnier.
      knockNpc(n, a, vx * f * 0.9 - vz * side * 2, 3 + f * 0.35, vz * f * 0.9 + vx * side * 2, 1.2 + f * 0.05, v.x, v.z);
      npcs.onRunOver?.(n, v);
      return;
    }

    if (n.state !== 'flee' && n.state !== 'hostile' && !n.calm) {
      const v = scaringVehicle(n, vehicles);
      if (v) startFlee(n, a, v.x, v.z);
    }

    // Recycle: a calm gnome far from the player reappears nearer the player.
    if (a.recycleT > 0) a.recycleT = Math.max(0, a.recycleT - dt);
    if (!n.quest && n.state !== 'flee' && n.state !== 'hostile' && a.recycleT <= 0 && Math.hypot(n.x - px, n.z - pz) > PEDESTRIANS.recycleDistance) {
      const c = pickNear(world, px, pz, RECYCLE_MIN, RECYCLE_MAX, npcs.list);
      // Never into a live cutscene's clear zones.
      const p = c && !inKeepOut(keepOut, c.x, c.z, 2) ? c : null;
      if (p) {
        n.x = p.x;
        n.z = p.z;
        n.state = 'walk';
        a.idle = 0;
        a.anim.cancel(n.model);
        pickTarget(n, world, npcs.list);
        resetStuck(n, a);
        n.model.object.position.set(n.x, heightAt(n.x, n.z), n.z);
      } else {
        // Nothing nearby is free: do not search again every frame.
        a.recycleT = 1;
      }
    }

    // Soft pedestrian-to-pedestrian separation so gnomes never stack into a single blob.
    let crowded = false;
    for (const o of npcs.list) {
      if (o === n || o.state === 'ragdoll') continue;
      const sdx = n.x - o.x;
      const sdz = n.z - o.z;
      const sd = Math.hypot(sdx, sdz);
      if (sd < 2.2) crowded = true;
      if (sd > 0.01 && sd < 1.3) {
        const push = (1.3 - sd) * 2.5 * dt;
        const p = pushOutOfBoxes(n.x + (sdx / sd) * push, n.z + (sdz / sd) * push, BODY_R, world.boxes, heightAt(n.x, n.z));
        const c = clampToWorld(p.x, p.z, world.half, BODY_R);
        n.x = c.x;
        n.z = c.z;
      }
    }

    // A live cutscene's clear zones: never walk into (or across) one; stand still rather than cross it.
    if (keepOut && !n.quest && n.state === 'walk' && !inKeepOut(keepOut, n.x, n.z)) {
      const into = (): boolean => inKeepOut(keepOut, n.targetX, n.targetZ, 1)
        || inKeepOut(keepOut, (n.x + n.targetX) / 2, (n.z + n.targetZ) / 2, 1);
      if (into()) {
        pickTarget(n, world, npcs.list);
        if (into()) {
          n.targetX = n.x;
          n.targetZ = n.z;
        }
      }
    }

    let moving = false;
    let speed = 0;

    if (n.state === 'flee') {
      n.fleeTime -= dt;
      if (n.fleeTime <= 0) {
        n.state = 'walk';
        a.turn = 0;
        a.panic = false;
        startWalkStyle(n, a);
        clearHandsUp(n.model);
        pickTarget(n, world, npcs.list);
        resetStuck(n, a);
      } else {
        // Run directly away from the source, with a sideways wobble.
        const away = Math.atan2(n.x - n.fromX, n.z - n.fromZ);
        const heading = away + a.turn + Math.sin(a.clock * 3) * 0.3;
        const blocked = moveAlong(n, world, dt, heading, PEDESTRIANS.fleeSpeed);
        if (blocked && a.turn === 0) a.turn = (Math.random() < 0.5 ? -1 : 1) * (Math.PI / 2);
        moving = true;
        speed = PEDESTRIANS.fleeSpeed;
      }
    } else if (n.state === 'walk') {
      const dx = n.targetX - n.x;
      const dz = n.targetZ - n.z;
      if (Math.hypot(dx, dz) < ARRIVE_DIST) {
        n.state = 'idle';
        a.idle = crowded ? 0.35 : IDLE_MIN + Math.random() * (IDLE_MAX - IDLE_MIN);
        const partner = !n.quest && Math.random() < 0.6 ? pairPartner(n) : null;
        if (partner) {
          startPair(n, a, partner);
        } else if (!crowded && Math.random() < IDLE_ANIM_CHANCE) {
          a.anim.play(idleFor(a.persona, biomeAt(n.x, n.z)), { offset: Math.random() });
          a.idle = Math.max(a.idle, IDLE_ANIM_MIN);
        } else {
          a.anim.stop();
        }
      } else {
        moveAlong(n, world, dt, Math.atan2(dx, dz), PEDESTRIANS.walkSpeed * a.speedMul);
        moving = true;
        speed = PEDESTRIANS.walkSpeed * a.speedMul;
        a.stuckT += dt;
        if (a.stuckT >= STUCK_WINDOW) {
          if (Math.hypot(n.x - a.anchorX, n.z - a.anchorZ) < STUCK_DIST) pickTarget(n, world, npcs.list);
          resetStuck(n, a);
        }
      }
    } else if (n.state === 'hostile') {
      a.hostileT -= dt;
      const d = Math.hypot(curPlayerX - n.x, curPlayerZ - n.z);
      if (a.hostileT <= 0 || d > SOCIAL.giveUpDistance || !playerOnFoot) {
        endHostile(n, a);
      } else if (d > SOCIAL.swingReach * 0.9) {
        // Chase: run at the player.
        const chase = PEDESTRIANS.fleeSpeed * SOCIAL.chaseSpeedMul;
        moveAlong(n, world, dt, Math.atan2(curPlayerX - n.x, curPlayerZ - n.z), chase);
        moving = true;
        speed = chase;
      } else {
        // In reach: face the player and throw punches.
        n.yaw = yawToward(n.x, n.z, curPlayerX, curPlayerZ);
        a.swingT -= dt;
        if (a.swingT <= 0) {
          a.swingT = SOCIAL.swingEvery;
          a.anim.play('punch', { loop: false });
          a.hitT = 0.25;
        }
        if (a.hitT > 0) {
          a.hitT -= dt;
          if (a.hitT <= 0 && d <= SOCIAL.swingReach * 1.3) npcs.onSwing?.(n);
        }
      }
    } else {
      // idle (a pair keeps its spot however close the partner stands)
      if (crowded && a.idle > 0.35 && !a.anim.current?.pair) a.idle = 0.35;
      a.idle -= dt;
      // A helicopter or plane overhead: look up (and sometimes wave at a plane). Checked about once a second.
      a.lookT -= dt;
      if (a.lookT <= 0 && !a.anim.current?.pair) {
        a.lookT = 1 + Math.random();
        for (const v of vehicles) {
          if (!v.spec.flies || Math.hypot(v.x - n.x, v.z - n.z) > FLYOVER_R || v.y - heightAt(n.x, n.z) < FLYOVER_UP) continue;
          n.yaw = yawToward(n.x, n.z, v.x, v.z);
          a.anim.play(v.spec.fixedWing && Math.random() < 0.5 ? 'wave-banner-plane' : 'look-up-flyover', { loop: false });
          a.idle = Math.max(a.idle, 3);
          a.lookT = 20;
          break;
        }
      }
      if (a.idle <= 0) {
        pickTarget(n, world, npcs.list);
        n.state = 'walk';
        startWalkStyle(n, a);
        resetStuck(n, a);
      }
    }

    // Animate. One shared state object; model.update() reads it synchronously. Far gnomes are posed every few frames
    // (animStride.ts) but placed every frame.
    const sp = moving ? speed : 0;
    const step = stepAnimClock(a.animClock, dt, animStride(Math.hypot(n.x - px, n.z - pz)));
    if (step > 0) {
      ps.position.set(n.x, heightAt(n.x, n.z), n.z);
      ps.velocity.set(Math.sin(n.yaw) * sp, 0, Math.cos(n.yaw) * sp);
      ps.facing = n.yaw;
      n.model.update(ps, step);
      if (n.state === 'flee') {
        if (!a.panic) poseHandsUp(n.model, a.clock);
      } else {
        clearHandsUp(n.model);
      }
      a.anim.apply(n.model, step);
    } else {
      n.model.object.position.set(n.x, heightAt(n.x, n.z), n.z);
      n.model.object.rotation.y = n.yaw;
    }
  }

  const npcs: Npcs = {
    list: [],

    update(dt: number, world: World, playerX: number, playerZ: number, vehicles: Vehicle[]) {
      curPlayerX = playerX;
      curPlayerZ = playerZ;
      if (!seeded && world.walkPoints.length > 0) seed(world, playerX, playerZ);

      // A live cutscene just started (behind its fade-in): calm gnomes inside its clear zones go elsewhere.
      if (purge && keepOut) {
        purge = false;
        for (const n of npcs.list) {
          if (n.quest || n.state === 'flee' || n.state === 'hostile' || n.state === 'ragdoll' || !inKeepOut(keepOut, n.x, n.z, 1)) continue;
          const area = keepOut.find((k) => Math.hypot(n.x - k.x, n.z - k.z) < k.r + 1) ?? keepOut[0];
          let p = null;
          for (let i = 0; i < 6 && !p; i++) {
            const c = pickNear(world, area.x, area.z, area.r + 6, area.r + 45, npcs.list);
            if (c && !inKeepOut(keepOut, c.x, c.z, 2)) p = c;
          }
          if (!p) continue;
          n.x = p.x;
          n.z = p.z;
          getAux(n).anim.cancel(n.model);
          n.state = 'idle';
          n.targetX = p.x;
          n.targetZ = p.z;
          n.model.object.position.set(n.x, heightAt(n.x, n.z), n.z);
        }
      }

      for (const n of npcs.list) tick(n, dt, world, playerX, playerZ, vehicles);

      // Safety cap: more than CROWD_CAP idle pedestrians in one cell, the extras walk off to a far spot.
      const cells = new Map<string, Npc[]>();
      for (const n of npcs.list) {
        if (n.state !== 'idle' || n.quest) continue;
        const k = `${Math.floor(n.x / CROWD_CELL)},${Math.floor(n.z / CROWD_CELL)}`;
        const c = cells.get(k);
        if (c) c.push(n);
        else cells.set(k, [n]);
      }
      for (const group of cells.values()) {
        if (group.length <= CROWD_CAP) continue;
        // Farthest from the player leave first (nobody pops in view).
        group.sort((a, b) => Math.hypot(b.x - playerX, b.z - playerZ) - Math.hypot(a.x - playerX, a.z - playerZ));
        for (const n of group.slice(0, group.length - CROWD_CAP)) {
          if (getAux(n).anim.current?.pair) continue;
          const p = pickNear(world, n.x, n.z, CROWD_CELL * 2, 120, npcs.list);
          if (!p || inKeepOut(keepOut, p.x, p.z, 2)) continue;
          const a = getAux(n);
          a.anim.cancel(n.model);
          n.targetX = p.x;
          n.targetZ = p.z;
          n.state = 'walk';
          startWalkStyle(n, a);
          resetStuck(n, a);
        }
      }

      // Trim surplus pedestrians (fleeing ones stay): farthest calm gnomes go first.
      if (npcs.list.length > PEDESTRIANS.count + EXTRA_SLACK) {
        const calm = npcs.list
          .filter((n) => n.state !== 'flee' && n.state !== 'hostile' && n.state !== 'ragdoll' && !n.quest)
          .sort((a, b) => Math.hypot(b.x - playerX, b.z - playerZ) - Math.hypot(a.x - playerX, a.z - playerZ));
        for (const n of calm) {
          if (npcs.list.length <= PEDESTRIANS.count + EXTRA_SLACK) break;
          getAux(n).anim.cancel(n.model);
          scene.remove(n.model.object);
          npcs.list.splice(npcs.list.indexOf(n), 1);
        }
      }
    },

    setKeepOut(zones) {
      keepOut = zones && zones.length > 0 ? zones.slice() : null;
      purge = keepOut !== null;
    },

    hitTest(x: number, y: number, z: number): Npc | null {
      const rise = aboveGround(x, y, z);
      if (rise < 0 || rise > HIT_TOP) return null;
      let best: Npc | null = null;
      let bestD = Infinity;
      for (const n of npcs.list) {
        const d = Math.hypot(n.x - x, n.z - z);
        if (d < HIT_RADIUS && d < bestD) {
          best = n;
          bestD = d;
        }
      }
      return best;
    },

    crack(n: Npc, px: number, pz: number): void {
      fx.crack(n.x, heightAt(n.x, n.z) + 0.8, n.z, n.look.shirt);
      if (n.quest) {
        // A quest target is gone for good.
        scene.remove(n.model.object);
        const at = npcs.list.indexOf(n);
        if (at >= 0) npcs.list.splice(at, 1);
        return;
      }
      const ag = getAux(n);
      ag.anim.cancel(n.model);
      ag.panic = false;
      ag.temper = temperFor(ag.trait, ag.persona);
      ag.mem = freshMemory();
      ag.hostileT = 0;
      ag.swingT = 0;
      ag.hitT = 0;
      if (ag.rag) {
        ag.rag = null;
        resetPose(n.model);
      }
      const p = pickNear(_world, px, pz, RECYCLE_MIN, RECYCLE_MAX);
      if (p) {
        n.x = p.x;
        n.z = p.z;
        n.state = 'walk';
        const a = getAux(n);
        a.idle = 0;
        pickTarget(n, _world);
        resetStuck(n, a);
        n.model.object.position.set(n.x, heightAt(n.x, n.z), n.z);
      }
      clearHandsUp(n.model);
    },

    onRunOver: null,

    onSwing: null,

    temperOf(n: Npc): Temper {
      return getAux(n).temper;
    },

    memoryOf(n: Npc): SocialMemory {
      return getAux(n).mem;
    },

    setPlayerOnFoot(on: boolean): void {
      playerOnFoot = on;
    },

    react(n: Npc, kind: ReactionKind, px: number, pz: number): void {
      if (n.state === 'ragdoll') return;
      const a = getAux(n);
      // Quest and calm gnomes never turn hostile or run from talk.
      const k: ReactionKind = (n.quest || n.calm) && (kind === 'attack' || kind === 'scared') ? 'shrug' : kind;
      if (k === 'scared') {
        startFlee(n, a, px, pz);
        return;
      }
      n.yaw = yawToward(n.x, n.z, px, pz);
      a.anim.cancel(n.model);
      a.anim.play(rnd(SOCIAL_ANIMS[k]), { loop: false });
      if (k === 'attack') {
        n.state = 'hostile';
        a.hostileT = SOCIAL.hostileSeconds;
        a.swingT = 0.6;
        a.hitT = 0;
      } else {
        // Any other answer ends a fight and leaves it idle for a while.
        if (n.state === 'hostile' || n.state === 'flee') {
          a.hostileT = 0;
          a.panic = false;
          a.turn = 0;
        }
        n.state = 'idle';
        a.idle = Math.max(a.idle, 2.5);
      }
    },

    reactToHorn(x: number, z: number): string | null {
      const GRUMPY_LINES = [
        'Keep your hat on! I am walking here!',
        'Do I look like a driveway?!',
        'That horn is a municipal noise violation!',
        'Take it to the ring road, speed-freak!',
      ];
      let yelled: string | null = null;
      for (const n of npcs.list) {
        if (n.state === 'ragdoll' || n.state === 'hostile' || n.calm) continue;
        const d = Math.hypot(n.x - x, n.z - z);
        if (d > 14) continue;
        const a = getAux(n);
        if (a.trait === 'grumpy') {
          n.yaw = Math.atan2(x - n.x, z - n.z);
          n.state = 'idle';
          a.idle = 2.0;
          a.anim.play(angerFor());
          if (!yelled) yelled = `${n.name}: "${rnd(GRUMPY_LINES)}"`;
        } else if (d < 8) {
          startFlee(n, a, x, z);
        } else if (n.state !== 'flee') {
          n.yaw = Math.atan2(x - n.x, z - n.z);
          a.anim.play(startleFor(a.persona));
        }
      }
      return yelled;
    },

    cheerAt(x: number, z: number): number {
      let count = 0;
      for (const n of npcs.list) {
        if (n.state === 'ragdoll' || n.state === 'flee' || n.state === 'hostile') continue;
        if (Math.hypot(n.x - x, n.z - z) > 16) continue;
        const a = getAux(n);
        if (a.trait === 'spectator' || Math.random() < 0.35) {
          a.anim.play(cheerFor(a.trait));
          n.yaw = Math.atan2(x - n.x, z - n.z);
          count++;
        }
      }
      return count;
    },

    knock(n: Npc, vx: number, vy: number, vz: number, spin: number, fromX: number, fromZ: number): boolean {
      return knockNpc(n, getAux(n), vx, vy, vz, spin, fromX, fromZ);
    },

    spawnNamed(name: string, x: number, z: number, look: GnomeLook, questTarget: string): Npc {
      const model = makeGnome(scene, look);
      model.object.position.set(x, heightAt(x, z), z);
      const n: Npc = {
        id: nextId++, name, x, z, yaw: Math.random() * Math.PI * 2,
        state: 'idle', fleeTime: 0, fromX: x, fromZ: z, targetX: x, targetZ: z, look, model, quest: questTarget,
      };
      aux.set(n, freshAux(x, z));
      npcs.list.push(n);
      return n;
    },

    scare(n: Npc, fromX: number, fromZ: number): void {
      if (n.state === 'ragdoll') return;
      startFlee(n, getAux(n), fromX, fromZ);
    },

    spawnFleeing(x: number, z: number, fromX: number, fromZ: number, look: GnomeLook | null): Npc {
      const l = look ?? randomTownLook();
      const model = makeGnome(scene, l);
      model.object.position.set(x, heightAt(x, z), z);
      const n: Npc = {
        id: nextId++, name: randomGnomeName(), x, z, yaw: Math.atan2(x - fromX, z - fromZ),
        state: 'walk', fleeTime: 0, fromX, fromZ, targetX: x, targetZ: z, look: l, model,
      };
      const a = freshAux(x, z);
      aux.set(n, a);
      startFlee(n, a, fromX, fromZ);
      npcs.list.push(n);
      return n;
    },
  };
  return npcs;
}
