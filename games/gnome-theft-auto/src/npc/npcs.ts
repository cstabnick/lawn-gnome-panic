// Pedestrians: townsgnomes that wander the sidewalks. A speeding mower scares them into running with their hands up;
// a bullet cracks them apart into clay shards (no gore) and another townsgnome wanders in.
// The per-state behaviour lives in npc/states/ (epic 7); the shared closure state in npc/npcState.ts.
import * as THREE from 'three';
import type { GnomeLook } from '@lawn/gnome';
import { clampToWorld, pushOutOfBoxes } from '../vehicle/collide';
import { PEDESTRIANS } from '../config';
import { biomeLookFor, clearHandsUp, makeGnome, poseHandsUp, randomGnomeName, randomTownLook } from './gnomes';
import { aboveGround, heightAt } from '../terrain/terrain';
import { runOverHit } from '../police/runOver';
import type { Fx, Npc, Npcs, Vehicle, World } from '../types';
import { inKeepOut } from '../cutscene/liveArea';
import { angerFor, cheerFor, startleFor, yawToward } from '../anim/persona';
import { animStride, stepAnimClock } from './animStride';
import { SOCIAL, SOCIAL_ANIMS, freshMemory, type ReactionKind, type SocialMemory, type Temper } from '../social/types';
import { temperFor } from '../social/mood';
import {
  BODY_R, CROWD_CAP, CROWD_CELL, freshAux, getAux, type Motion, type NpcState, type PlayerStateLike, pickNear, pickTarget,
  resetStuck, rnd, startFlee, startWalkStyle,
} from './npcState';
import { resetPose } from './ragdoll';
import { knockNpc, tickRagdoll } from './states/ragdoll';
import { tickFlee } from './states/flee';
import { tickWalk } from './states/walk';
import { tickHostile } from './states/hostile';
import { tickIdle } from './states/idle';

export { CROWD_CAP, CROWD_CELL };

/** Hit test: horizontal radius and the height band of a gnome's body. */
const HIT_RADIUS = 0.5;
const HIT_TOP = 1.2;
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

function seed(s: NpcState, world: World, px: number, pz: number): void {
  s.seeded = true;
  for (let i = 0; i < PEDESTRIANS.count; i++) {
    const p = pickNear(world, px, pz, SPAWN_MIN_PLAYER, PEDESTRIANS.recycleDistance, s.list)
      ?? pickNear(world, px, pz, SPAWN_MIN_PLAYER, Infinity, s.list)
      ?? rnd(world.walkPoints);
    const look = biomeLookFor(p.x, p.z);
    const model = makeGnome(s.scene, look);
    model.object.position.set(p.x, heightAt(p.x, p.z), p.z);
    const n: Npc = {
      id: s.nextId++, name: randomGnomeName(), x: p.x, z: p.z, yaw: Math.random() * Math.PI * 2,
      state: 'walk', fleeTime: 0, fromX: p.x, fromZ: p.z, targetX: p.x, targetZ: p.z, look, model,
    };
    pickTarget(n, world, s.list);
    const a = freshAux(n.x, n.z);
    s.aux.set(n, a);
    s.list.push(n);
  }
}

function tick(s: NpcState, n: Npc, dt: number, world: World, px: number, pz: number, vehicles: Vehicle[]): void {
  const a = getAux(s, n);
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
    s.api?.onRunOver?.(n, v);
    return;
  }

  if (n.state !== 'flee' && n.state !== 'hostile' && !n.calm) {
    const v = scaringVehicle(n, vehicles);
    if (v) startFlee(n, a, v.x, v.z);
  }

  // Recycle: a calm gnome far from the player reappears nearer the player.
  if (a.recycleT > 0) a.recycleT = Math.max(0, a.recycleT - dt);
  if (!n.quest && n.state !== 'flee' && n.state !== 'hostile' && a.recycleT <= 0 && Math.hypot(n.x - px, n.z - pz) > PEDESTRIANS.recycleDistance) {
    const c = pickNear(world, px, pz, RECYCLE_MIN, RECYCLE_MAX, s.list);
    // Never into a live cutscene's clear zones.
    const p = c && !inKeepOut(s.keepOut, c.x, c.z, 2) ? c : null;
    if (p) {
      n.x = p.x;
      n.z = p.z;
      n.state = 'walk';
      a.idle = 0;
      a.anim.cancel(n.model);
      pickTarget(n, world, s.list);
      resetStuck(n, a);
      n.model.object.position.set(n.x, heightAt(n.x, n.z), n.z);
    } else {
      // Nothing nearby is free: do not search again every frame.
      a.recycleT = 1;
    }
  }

  // Soft pedestrian-to-pedestrian separation so gnomes never stack into a single blob.
  let crowded = false;
  for (const o of s.list) {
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
  if (s.keepOut && !n.quest && n.state === 'walk' && !inKeepOut(s.keepOut, n.x, n.z)) {
    const into = (): boolean => inKeepOut(s.keepOut, n.targetX, n.targetZ, 1)
      || inKeepOut(s.keepOut, (n.x + n.targetX) / 2, (n.z + n.targetZ) / 2, 1);
    if (into()) {
      pickTarget(n, world, s.list);
      if (into()) {
        n.targetX = n.x;
        n.targetZ = n.z;
      }
    }
  }

  // The state's own behaviour. Each reports its motion in `m` (the idle state never moves).
  const m: Motion = { moving: false, speed: 0 };
  if (n.state === 'flee') {
    tickFlee(s, n, a, dt, world, m);
  } else if (n.state === 'walk') {
    tickWalk(s, n, a, dt, world, crowded, m);
  } else if (n.state === 'hostile') {
    tickHostile(s, n, a, dt, world, m);
  } else {
    tickIdle(s, n, a, dt, world, crowded, vehicles);
  }

  // Animate. One shared state object; model.update() reads it synchronously. Far gnomes are posed every few frames
  // (animStride.ts) but placed every frame.
  const sp = m.moving ? m.speed : 0;
  const step = stepAnimClock(a.animClock, dt, animStride(Math.hypot(n.x - px, n.z - pz)));
  if (step > 0) {
    const ps = s.ps;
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

export function createNpcs(scene: THREE.Scene, _world: World, fx: Fx): Npcs {
  const s: NpcState = {
    scene,
    world: _world,
    fx,
    api: null,
    list: [],
    nextId: 1,
    seeded: false,
    keepOut: null,
    purge: false,
    curPlayerX: 0,
    curPlayerZ: 0,
    playerOnFoot: true,
    aux: new WeakMap(),
    ps: {
      position: new THREE.Vector3(),
      velocity: new THREE.Vector3(),
      facing: 0,
      grounded: true,
      jumpsUsed: 0,
      sitting: false,
    } as PlayerStateLike,
  };

  const npcs: Npcs = {
    list: s.list,

    update(dt: number, world: World, playerX: number, playerZ: number, vehicles: Vehicle[]) {
      s.curPlayerX = playerX;
      s.curPlayerZ = playerZ;
      if (!s.seeded && world.walkPoints.length > 0) seed(s, world, playerX, playerZ);

      // A live cutscene just started (behind its fade-in): calm gnomes inside its clear zones go elsewhere.
      if (s.purge && s.keepOut) {
        s.purge = false;
        for (const n of npcs.list) {
          if (n.quest || n.state === 'flee' || n.state === 'hostile' || n.state === 'ragdoll' || !inKeepOut(s.keepOut, n.x, n.z, 1)) continue;
          const area = s.keepOut.find((k) => Math.hypot(n.x - k.x, n.z - k.z) < k.r + 1) ?? s.keepOut[0];
          let p = null;
          for (let i = 0; i < 6 && !p; i++) {
            const c = pickNear(world, area.x, area.z, area.r + 6, area.r + 45, npcs.list);
            if (c && !inKeepOut(s.keepOut, c.x, c.z, 2)) p = c;
          }
          if (!p) continue;
          n.x = p.x;
          n.z = p.z;
          getAux(s, n).anim.cancel(n.model);
          n.state = 'idle';
          n.targetX = p.x;
          n.targetZ = p.z;
          n.model.object.position.set(n.x, heightAt(n.x, n.z), n.z);
        }
      }

      for (const n of npcs.list) tick(s, n, dt, world, playerX, playerZ, vehicles);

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
          if (getAux(s, n).anim.current?.pair) continue;
          const p = pickNear(world, n.x, n.z, CROWD_CELL * 2, 120, npcs.list);
          if (!p || inKeepOut(s.keepOut, p.x, p.z, 2)) continue;
          const a = getAux(s, n);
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
          getAux(s, n).anim.cancel(n.model);
          s.scene.remove(n.model.object);
          npcs.list.splice(npcs.list.indexOf(n), 1);
        }
      }
    },

    setKeepOut(zones) {
      s.keepOut = zones && zones.length > 0 ? zones.slice() : null;
      s.purge = s.keepOut !== null;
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
      s.fx.crack(n.x, heightAt(n.x, n.z) + 0.8, n.z, n.look.shirt);
      if (n.quest) {
        // A quest target is gone for good.
        s.scene.remove(n.model.object);
        const at = npcs.list.indexOf(n);
        if (at >= 0) npcs.list.splice(at, 1);
        return;
      }
      const ag = getAux(s, n);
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
      const p = pickNear(s.world, px, pz, RECYCLE_MIN, RECYCLE_MAX);
      if (p) {
        n.x = p.x;
        n.z = p.z;
        n.state = 'walk';
        const a = getAux(s, n);
        a.idle = 0;
        pickTarget(n, s.world);
        resetStuck(n, a);
        n.model.object.position.set(n.x, heightAt(n.x, n.z), n.z);
      }
      clearHandsUp(n.model);
    },

    onRunOver: null,

    onSwing: null,

    temperOf(n: Npc): Temper {
      return getAux(s, n).temper;
    },

    memoryOf(n: Npc): SocialMemory {
      return getAux(s, n).mem;
    },

    setPlayerOnFoot(on: boolean): void {
      s.playerOnFoot = on;
    },

    react(n: Npc, kind: ReactionKind, px: number, pz: number): void {
      if (n.state === 'ragdoll') return;
      const a = getAux(s, n);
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
        const a = getAux(s, n);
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
        const a = getAux(s, n);
        if (a.trait === 'spectator' || Math.random() < 0.35) {
          a.anim.play(cheerFor(a.trait));
          n.yaw = Math.atan2(x - n.x, z - n.z);
          count++;
        }
      }
      return count;
    },

    knock(n: Npc, vx: number, vy: number, vz: number, spin: number, fromX: number, fromZ: number): boolean {
      return knockNpc(n, getAux(s, n), vx, vy, vz, spin, fromX, fromZ);
    },

    spawnNamed(name: string, x: number, z: number, look: GnomeLook, questTarget: string): Npc {
      const model = makeGnome(s.scene, look);
      model.object.position.set(x, heightAt(x, z), z);
      const n: Npc = {
        id: s.nextId++, name, x, z, yaw: Math.random() * Math.PI * 2,
        state: 'idle', fleeTime: 0, fromX: x, fromZ: z, targetX: x, targetZ: z, look, model, quest: questTarget,
      };
      s.aux.set(n, freshAux(x, z));
      npcs.list.push(n);
      return n;
    },

    scare(n: Npc, fromX: number, fromZ: number): void {
      if (n.state === 'ragdoll') return;
      startFlee(n, getAux(s, n), fromX, fromZ);
    },

    spawnFleeing(x: number, z: number, fromX: number, fromZ: number, look: GnomeLook | null): Npc {
      const l = look ?? randomTownLook();
      const model = makeGnome(s.scene, l);
      model.object.position.set(x, heightAt(x, z), z);
      const n: Npc = {
        id: s.nextId++, name: randomGnomeName(), x, z, yaw: Math.atan2(x - fromX, z - fromZ),
        state: 'walk', fleeTime: 0, fromX, fromZ, targetX: x, targetZ: z, look: l, model,
      };
      const a = freshAux(x, z);
      s.aux.set(n, a);
      startFlee(n, a, fromX, fromZ);
      npcs.list.push(n);
      return n;
    },
  };
  s.api = npcs;
  return npcs;
}
