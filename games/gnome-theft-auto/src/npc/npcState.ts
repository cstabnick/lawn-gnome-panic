// Shared pedestrian state: the per-gnome Aux record, the closure state of createNpcs (NpcState), walk-point picking and
// the movement and flee helpers the state files share. Moved verbatim from npcs.ts (epic 7).
import type * as THREE from 'three';
import type { GnomeModel } from '@lawn/gnome';
import { angleDiff, clampToWorld, pushOutOfBoxes } from '../vehicle/collide';
import { PEDESTRIANS } from '../config';
import { heightAt } from '../terrain/terrain';
import type { Fx, Npc, Npcs, World } from '../types';
import type { KeepOutZone } from '../cutscene/liveArea';
import { createAnimator, type Animator } from '../anim/animator';
import { fleeStyleFor, gaitFor, personaFor, type Persona } from '../anim/persona';
import { newAnimClock, type AnimClock } from './animStride';
import { freshMemory, type SocialMemory, type Temper } from '../social/types';
import { temperFor } from '../social/mood';
import type { Ragdoll } from './ragdoll';

export type PlayerStateLike = Parameters<GnomeModel['update']>[0];

/** Body radius used for walls and boxes. */
export const BODY_R = 0.4;
/** Max yaw change, radians per second. */
const TURN_RATE = 10;
const WALK_TARGET_RANGE = 30;
/** Safety cap: at most CROWD_CAP idle pedestrians in one CROWD_CELL-metre square cell of the world. */
export const CROWD_CAP = 6;
export const CROWD_CELL = 12;
/** A walking gnome that has not moved this far in STUCK_WINDOW seconds picks a new target. */
export const STUCK_WINDOW = 2;
export const STUCK_DIST = 0.5;

export type NpcTrait = 'normal' | 'grumpy' | 'spectator';

/** Private per-gnome bookkeeping (kept out of the Npc contract). */
export interface Aux {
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

export function freshAux(x: number, z: number): Aux {
  const r = Math.random();
  const trait: NpcTrait = r < 0.22 ? 'grumpy' : r < 0.45 ? 'spectator' : 'normal';
  const persona = personaFor(trait);
  return { idle: 0, clock: Math.random() * 10, turn: 0, stuckT: 0, anchorX: x, anchorZ: z, rag: null, upFromX: x, upFromZ: z, trait, anim: createAnimator(), panic: false, recycleT: 0, animClock: newAnimClock(Math.floor(Math.random() * 4)), persona, speedMul: 1, knock: 0, lookT: 0, temper: temperFor(trait, persona), mem: freshMemory(), hostileT: 0, swingT: 0, hitT: 0 };
}

/**
 * The closure state of createNpcs. One object, passed to every moved function, so the factory and the tick share the
 * same gnomes, flags and player position.
 */
export interface NpcState {
  scene: THREE.Scene;
  world: World;
  fx: Fx;
  /** The public Npcs object (its onRunOver / onSwing hooks are set by the game). Set by createNpcs before any tick. */
  api: Npcs | null;
  /** The gnomes (the same array as Npcs.list). */
  list: Npc[];
  nextId: number;
  seeded: boolean;
  /** A live-world cutscene's clear zones (setKeepOut), and whether the gnomes inside still have to be moved out. */
  keepOut: KeepOutZone[] | null;
  purge: boolean;
  /** Social: where the player stood at the last update(), and whether they are on foot (hostile gnomes chase only then). */
  curPlayerX: number;
  curPlayerZ: number;
  playerOnFoot: boolean;
  aux: WeakMap<Npc, Aux>;
  /** Scratch player state handed to GnomeModel.update() while posing a gnome. */
  ps: PlayerStateLike;
}

/** What a state tick reports back to tick(): whether the gnome moved this frame and how fast. */
export interface Motion {
  moving: boolean;
  speed: number;
}

export function rnd<T>(a: readonly T[]): T {
  return a[Math.floor(Math.random() * a.length)];
}

export function getAux(s: NpcState, n: Npc): Aux {
  let a = s.aux.get(n);
  if (!a) {
    a = freshAux(n.x, n.z);
    a.speedMul = gaitFor(n.id, a.persona).speedMul;
    s.aux.set(n, a);
  }
  return a;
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
export function pickNear(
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
export function pickTarget(n: Npc, world: World, all?: readonly Npc[]): void {
  const p = pickNear(world, n.x, n.z, 0, WALK_TARGET_RANGE, all) ?? (world.walkPoints.length > 0 ? rnd(world.walkPoints) : null);
  if (p) {
    n.targetX = p.x;
    n.targetZ = p.z;
  } else {
    n.targetX = n.x;
    n.targetZ = n.z;
  }
}

export function resetStuck(n: Npc, a: Aux): void {
  a.stuckT = 0;
  a.anchorX = n.x;
  a.anchorZ = n.z;
}

/**
 * Move along `heading` at `speed` for dt, push out of boxes, stay in the world, and ease yaw toward the heading.
 * Returns true when a box blocked the way.
 */
export function moveAlong(n: Npc, world: World, dt: number, heading: number, speed: number): boolean {
  const p = pushOutOfBoxes(n.x + Math.sin(heading) * speed * dt, n.z + Math.cos(heading) * speed * dt, BODY_R, world.boxes, heightAt(n.x, n.z));
  const c = clampToWorld(p.x, p.z, world.half, BODY_R);
  n.x = c.x;
  n.z = c.z;
  const maxStep = TURN_RATE * dt;
  const diff = angleDiff(heading, n.yaw);
  n.yaw += Math.max(-maxStep, Math.min(maxStep, diff));
  return p.hit;
}

/** Start (or restart) a flee from the point (fromX, fromZ). */
export function startFlee(n: Npc, a: Aux, fromX: number, fromZ: number): void {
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
export function startWalkStyle(n: Npc, a: Aux): void {
  const { style } = gaitFor(n.id, a.persona);
  if (style) a.anim.play(style, { offset: Math.random() });
  else a.anim.stop();
}
