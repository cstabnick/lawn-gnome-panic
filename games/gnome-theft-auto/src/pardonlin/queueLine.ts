// The Grand Platz queue that moves (FX10 A2): twelve gnomes stand beside the rope in "Queued for Nothing". When the
// player joins, the gnomes ahead step forward each time the queue moves, and the one at the front, finding nothing there,
// walks off east and rejoins the back. Cheap when nobody is near: one baked mesh of the idle line (crowd.ts), live
// models only within 40 m or while the player is in the queue, nothing beyond 200 m.
import * as THREE from 'three';
import type { GnomeLook, GnomeModel } from '@lawn/gnome';
import { createAnimator, type Animator } from '../anim/animator';
import { gnomeState, makeGnome } from '../npc/gnomes';
import { heightAt } from '../terrain/terrain';
import { animStride, newAnimClock, stepAnimClock, type AnimClock } from '../npc/animStride';
import { bakeGnomeCrowd, CONTINENTAL_CROWD_LOOKS, CROWD_BASE_LOOK, type CrowdMember } from './crowd';
import { PLATZ_QUEUE, queueSlots } from './activityLogic';

export interface PlatzQueue {
  /** px, pz: the player. playerIndex: the player's QUEUE_POINTS index while in the queue, else null. */
  update(dt: number, px: number, pz: number, playerIndex: number | null): void;
}

const WALK_SPEED = 1.0;
const TURN_RATE = 7;
const LIVE_RANGE = 40;
const HIDE_RANGE = 200;
const NORTH = Math.PI;
/** The front gnome leaves along this z, 4 m east, and reappears at the back after this many seconds. */
const LEAVE_Z = -234;
const LEAVE_EAST = 4;
const AWAY_S = 6;
const MID_Z = (PLATZ_QUEUE.front + PLATZ_QUEUE.tail) / 2;

/** Which Continental look each slot starts with (no two neighbours alike) and the idle row it fidgets with. */
const LOOK_ORDER = [0, 3, 4, 1, 7, 2, 5, 8, 6, 3, 4, 1] as const;
const IDLES = ['read', 'check-watch', 'tap-foot', 'wait-bus', 'sip-drink', 'phone-call', 'yawn', 'cross-arms'] as const;
const IDLE_ORDER = [1, 4, 0, 6, 2, 7, 3, 5, 4, 0, 2, 6] as const;
/** Sideways wobble off the line (m), so it is a line of gnomes and not a row of pegs. */
const WOBBLE = [0.1, -0.12, 0.06, -0.05, 0.13, -0.09, 0.04, -0.14, 0.08, -0.03, 0.11, -0.07] as const;

type Mode = 'idle' | 'walk' | 'leave' | 'away';

interface QGnome {
  id: number;
  look: GnomeLook;
  idle: string;
  offset: number;
  /** Position in the queue, 0 = front. */
  pos: number;
  x: number;
  z: number;
  yaw: number;
  mode: Mode;
  /** Seconds since it started to leave. */
  leaveT: number;
  /** Waypoints of the walk out. */
  route: { x: number; z: number }[];
  model: GnomeModel | null;
  anim: Animator | null;
  clock: AnimClock;
}

function approachAngle(a: number, target: number, maxStep: number): number {
  let d = (target - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d) <= maxStep ? target : a + Math.sign(d) * maxStep;
}

export function createPlatzQueue(scene: THREE.Scene): PlatzQueue {
  const gnomes: QGnome[] = [];
  const baseSlots = queueSlots(PLATZ_QUEUE.count, null);
  for (let i = 0; i < PLATZ_QUEUE.count; i++) {
    gnomes.push({
      id: i,
      look: { ...CROWD_BASE_LOOK, ...CONTINENTAL_CROWD_LOOKS[LOOK_ORDER[i] % CONTINENTAL_CROWD_LOOKS.length] },
      idle: IDLES[IDLE_ORDER[i] % IDLES.length],
      offset: 0.4 + i * 0.83,
      pos: i,
      x: PLATZ_QUEUE.x + WOBBLE[i],
      z: baseSlots[i],
      yaw: NORTH,
      mode: 'idle',
      leaveT: 0,
      route: [],
      model: null,
      anim: null,
      clock: newAnimClock(i),
    });
  }

  const live = new THREE.Group();
  live.name = 'pl-platz-queue';
  live.visible = false;
  scene.add(live);
  let baked: THREE.Mesh | null = null;
  let bakedTried = false;
  let slots = baseSlots;
  let lastIndex: number | null = null;
  let mode: 'hidden' | 'baked' | 'live' = 'hidden';

  const slotX = (g: QGnome): number => PLATZ_QUEUE.x + WOBBLE[g.id];

  function ensureLive(): void {
    if (gnomes[0].model) return;
    for (const g of gnomes) {
      g.model = makeGnome(live, g.look);
      g.anim = createAnimator();
      startIdle(g);
      place(g);
    }
  }

  function startIdle(g: QGnome): void {
    g.anim?.play(g.idle, { loop: true, offset: g.offset });
  }

  function place(g: QGnome): void {
    g.model?.object.position.set(g.x, heightAt(g.x, g.z), g.z);
    if (g.model) g.model.object.rotation.y = g.yaw;
  }

  function ensureBaked(): void {
    if (baked || bakedTried) return;
    bakedTried = true;
    const base = queueSlots(PLATZ_QUEUE.count, null);
    const members: CrowdMember[] = gnomes.map((g, i) => ({
      x: PLATZ_QUEUE.x + WOBBLE[i], z: base[i], yaw: NORTH, look: g.look, idle: g.idle, t: g.offset,
    }));
    baked = bakeGnomeCrowd(members, 'pl-platz-queue-baked');
    if (baked) {
      baked.visible = false;
      scene.add(baked);
    }
  }

  /** Back to the first line-up: gnome i in slot i, standing, as the baked mesh shows it. */
  function resetLine(): void {
    slots = queueSlots(PLATZ_QUEUE.count, null);
    lastIndex = null;
    for (const g of gnomes) {
      g.pos = g.id;
      g.mode = 'idle';
      g.x = slotX(g);
      g.z = slots[g.pos];
      g.yaw = NORTH;
      if (g.model) {
        g.model.object.visible = true;
        g.anim?.cancel(g.model);
        startIdle(g);
        place(g);
      }
    }
  }

  function setPlayerIndex(index: number | null): void {
    if (index === lastIndex) return;
    const advanced = index !== null && lastIndex !== null && index > lastIndex ? index - lastIndex : 0;
    lastIndex = index;
    // The front gnome leaves for the back, once per step the queue moved.
    for (let n = 0; n < advanced; n++) {
      const front = gnomes.find((g) => g.pos === 0 && g.mode !== 'leave' && g.mode !== 'away');
      if (!front) break;
      for (const g of gnomes) g.pos = g === front ? PLATZ_QUEUE.count - 1 : g.pos - 1;
      front.mode = 'leave';
      front.leaveT = 0;
      if (front.model) front.anim?.cancel(front.model);
      front.route = [{ x: front.x, z: LEAVE_Z }, { x: front.x + LEAVE_EAST, z: LEAVE_Z }];
    }
    slots = queueSlots(PLATZ_QUEUE.count, index);
    for (const g of gnomes) {
      if (g.mode === 'idle') g.mode = 'walk';
    }
  }

  function stepGnome(g: QGnome, dt: number, px: number, pz: number): void {
    // Where it is heading, and whether it shows.
    let tx = slotX(g);
    let tz = slots[g.pos];
    let moving = false;
    if (g.mode === 'leave') {
      g.leaveT += dt;
      const wp = g.route[0];
      if (wp) {
        tx = wp.x;
        tz = wp.z;
        moving = true;
      } else {
        g.mode = 'away';
      }
    }
    if (g.mode === 'away') {
      g.leaveT += dt;
      if (g.model) g.model.object.visible = false;
      if (g.leaveT >= AWAY_S) {
        // Back at the tail: appears behind the last slot and walks up to it.
        g.x = slotX(g);
        g.z = Math.min(slots[g.pos] + 3.5, PLATZ_QUEUE.tail + 2);
        g.yaw = NORTH;
        g.mode = 'walk';
        if (g.model) {
          g.model.object.visible = true;
          place(g);
        }
      }
      return;
    }
    if (g.mode === 'walk' || g.mode === 'idle') {
      const dx = tx - g.x;
      const dz = tz - g.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.03) {
        moving = true;
      } else if (g.mode === 'walk') {
        g.mode = 'idle';
        if (g.model) {
          g.anim?.cancel(g.model);
          startIdle(g);
        }
      }
    }
    if (moving) {
      const dx = tx - g.x;
      const dz = tz - g.z;
      const d = Math.hypot(dx, dz);
      const step = Math.min(d, WALK_SPEED * dt);
      if (d > 1e-6) {
        g.x += (dx / d) * step;
        g.z += (dz / d) * step;
        g.yaw = approachAngle(g.yaw, Math.atan2(dx, dz), TURN_RATE * dt);
      }
      if (g.mode === 'leave' && Math.hypot(tx - g.x, tz - g.z) < 0.05) g.route.shift();
      if (g.model && g.anim?.active) g.anim.cancel(g.model);
    } else {
      g.yaw = approachAngle(g.yaw, NORTH, TURN_RATE * dt);
    }
    const model = g.model;
    if (!model) return;
    const y = heightAt(g.x, g.z);
    const dist = Math.hypot(g.x - px, g.z - pz);
    const step = stepAnimClock(g.clock, dt, animStride(dist));
    if (step > 0) {
      model.update(gnomeState(g.x, y, g.z, g.yaw, moving ? WALK_SPEED : 0), step);
      if (g.anim?.active) g.anim.apply(model, step);
    } else {
      model.object.position.set(g.x, y, g.z);
    }
  }

  return {
    update(dt: number, px: number, pz: number, playerIndex: number | null): void {
      if (px >= 1e5) return;
      const dist = Math.hypot(px - PLATZ_QUEUE.x, pz - MID_Z);
      if (dist > HIDE_RANGE) {
        mode = 'hidden';
        live.visible = false;
        if (baked) baked.visible = false;
        return;
      }
      const joined = playerIndex !== null;
      const settled = gnomes.every((g) => g.mode === 'idle');
      const needLive = joined || dist <= LIVE_RANGE || (mode === 'live' && !settled);
      if (!needLive) {
        ensureBaked();
        if (mode !== 'baked') resetLine();
        mode = 'baked';
        live.visible = false;
        if (baked) baked.visible = true;
        return;
      }
      if (mode !== 'live') {
        ensureLive();
        // Coming from baked or hidden: the line is as the baked mesh shows it.
        if (mode === 'baked') resetLine();
        for (const g of gnomes) place(g);
        mode = 'live';
      }
      live.visible = true;
      if (baked) baked.visible = false;
      setPlayerIndex(playerIndex);
      for (const g of gnomes) stepGnome(g, dt, px, pz);
    },
  };
}
