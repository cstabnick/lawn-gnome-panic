// E24 mechanic job runtime: take a work order at the Pay 'n' Glaze board, meet the client at their car, glaze it in the
// shop's client mode, hand back the keys, get rated and paid. The client leaves with the car.
import type * as THREE from 'three';
import type { GnomeLook, GnomeModel } from '@lawn/gnome';
import { defaultLoadout, normalizeLoadout, type Loadout } from '@lawn/glaze';
import { VEHICLES } from '../../config';
import { createAnimator, type Animator } from '../../anim/animator';
import { makeBubbleSprite } from '../../npc/ambientGnomes';
import { clearClientOrder, setClientOrder } from '../../glaze/glazeClient';
import { nearestRoadNode } from '../../highways/roads';
import { createNpcChassis, driveToward } from '../../vehicle/npcChassis';
import { gnomeState, makeGnome, randomTownLook } from '../../npc/gnomes';
import { addInteractSpot } from '../../services/interactables';
import { WORK_ACHIEVEMENTS, WORK_JOBS } from '../../jobs/workDefs';
import { play2d } from '../../sound/bus';
import { heightAt } from '../../terrain/terrain';
import type { Blip, RoadNode, Vehicle } from '../../types';
import { createVehicle, exitPoint, removeVehicle, setVehicleLook, syncVehicleMesh } from '../../vehicle/vehicles';
import { finishShift, workLevel } from '../shift';
import { registerWorkSounds } from '../sounds';
import type { WorkDeps, WorkJobRuntime } from '../types';
import { showBriefCard } from './briefCard';
import { pickBrief, scoreBrief } from './briefs';
import { buildClientLot, type ClientLot } from './lot';
import type { Brief } from './types';
import { flag } from '../../core/flags';

const DULL_TINT = 0x9a9a8f;
/** Hand-back to despawn: walk to the door (at most WALK_MAX_S), react, then drive off for DRIVE_S seconds. */
const WALK_SPEED = 2.6;
const WALK_MAX_S = 4;
const REACT_S = 2.5;
const DRIVE_S = 10;
const DRIVE_SPEED = 9;
/** The drive-off follows the roads until it has this many metres of route. */
const ROUTE_M = 160;
const BUBBLE_Y = 2.6;
const SHRUG_LINE = 'It is... a car. Thank you.';
const FAR_FROM_PLAYER = 60;
const FAR_FROM_LOT = 300;
const ABANDON_S = 20;

interface Order {
  brief: Brief;
  car: Vehicle;
  start: Loadout;
  gnome: GnomeModel;
  gx: number;
  gz: number;
  gyaw: number;
  /** The client's full look (the walking model and the driver seated in the car). */
  look: GnomeLook;
  /** Hand-back phase: the client walks to the door, reacts, then drives off. */
  phase: 'walk' | 'react' | 'drive';
  phaseT: number;
  anim: Animator;
  bubble: THREE.Sprite | null;
  /** Road points the drive-off follows, and the one it is heading for. */
  route: { x: number; z: number }[];
  wp: number;
  /** The rating the client leaves with (picks the reaction). */
  stars: number;
  /** Seconds since hand-back, or null while the job is open. */
  leaving: number | null;
  /** Seconds the player has been away from the lot and out of the car. */
  away: number;
}

export function installMechanic(deps: WorkDeps): WorkJobRuntime {
  registerWorkSounds();
  let lot: ClientLot | null = null;
  let order: Order | null = null;
  let lastId: string | null = null;
  let card: { close(): void; isOpen(): boolean } | null = null;
  let removeSpot: (() => void) | null = null;
  let devT = flag('mechorder', { doc: 'Dev hook: play the order step first (screenshots, smoke tests).', kind: 'dev' }) !== null ? 0 : -1;

  /** The board's prompt follows the open order, so the spot is replaced when the order changes. */
  function setSpot(): void {
    if (!lot) return;
    removeSpot?.();
    const o = order;
    removeSpot = addInteractSpot({
      x: lot.board.x,
      z: lot.board.z,
      prompt: o ? `Work order: ${o.brief.client}` : 'Take a work order (mechanic)',
      run: () => {
        take();
        return true;
      },
    });
  }

  function showCard(o: Order): void {
    card = showBriefCard(deps.ui, {
      client: o.brief.client,
      vehicleName: VEHICLES[o.brief.vehicle].name,
      text: o.brief.text,
      wants: o.brief.wants.map((w) => w.says),
      budget: o.brief.budget,
      level: workLevel('mechanic'),
    });
  }

  function dropGnome(o: Order): void {
    o.gnome.object.removeFromParent();
    o.gnome.object.traverse((x) => {
      const g = (x as THREE.Mesh).geometry;
      if (g) g.dispose();
    });
  }

  function dropBubble(o: Order): void {
    if (!o.bubble) return;
    o.bubble.removeFromParent();
    o.bubble.material.map?.dispose();
    o.bubble.material.dispose();
    o.bubble = null;
  }

  function clear(o: Order): void {
    clearClientOrder(o.car);
    removeVehicle(deps.scene, o.car);
    const i = deps.vehicles.indexOf(o.car);
    if (i >= 0) deps.vehicles.splice(i, 1);
    dropGnome(o);
    dropBubble(o);
    if (order === o) {
      order = null;
      setSpot();
    }
  }

  /** The player took the car during the drive-off: the client's order ends and the player keeps the car. */
  function release(o: Order): void {
    dropGnome(o);
    dropBubble(o);
    if (o.car.rider) {
      o.car.rider.object.removeFromParent();
      o.car.rider = null;
      o.car.riderLook = null;
    }
    o.car.questOwned = false;
    deps.hud.toast(`${o.brief.client} lets you keep the car. Rude, but fine.`);
    if (order === o) {
      order = null;
      setSpot();
    }
  }

  /** Road points leading away from the car: the nearest road node, then on along the links, never turning back. */
  function planRoute(v: Vehicle): { x: number; z: number }[] {
    const nodes = deps.world.roads.nodes;
    const out: { x: number; z: number }[] = [];
    let cur: RoadNode | null = nearestRoadNode(nodes, v.x, v.z);
    if (cur && Math.hypot(cur.x - v.x, cur.z - v.z) < 80) {
      let px = v.x, pz = v.z, len = 0;
      const seen = new Set<number>();
      while (cur && len < ROUTE_M && out.length < 24) {
        out.push({ x: cur.x, z: cur.z });
        seen.add(cur.id);
        len += Math.hypot(cur.x - px, cur.z - pz);
        const hx = cur.x - px, hz = cur.z - pz;
        const hl = Math.hypot(hx, hz) || 1;
        let best: RoadNode | null = null;
        let bestDot = -Infinity;
        for (const id of cur.links as number[]) {
          const n: RoadNode | undefined = nodes.find((q) => q.id === id);
          if (!n || seen.has(id) || cur.noDrive?.includes(id) || n.deck !== undefined) continue;
          const dot = ((n.x - cur.x) * hx + (n.z - cur.z) * hz) / (Math.hypot(n.x - cur.x, n.z - cur.z) || 1) / hl;
          if (dot > bestDot) { bestDot = dot; best = n; }
        }
        px = cur.x;
        pz = cur.z;
        cur = best;
      }
    }
    if (out.length === 0) out.push({ x: v.x + Math.sin(v.yaw) * ROUTE_M, z: v.z + Math.cos(v.yaw) * ROUTE_M });
    return out;
  }

  /** Walk done: face the car and react with the brief's line. */
  function startReact(o: Order): void {
    o.phase = 'react';
    o.phaseT = 0;
    o.anim.play(o.stars >= 4 ? 'cheer' : o.stars <= 2 ? 'facepalm' : 'shrug', { loop: true });
    dropBubble(o);
    o.bubble = makeBubbleSprite(o.brief.client, o.stars >= 4 ? o.brief.good : o.stars <= 2 ? o.brief.bad : SHRUG_LINE);
    o.bubble.scale.set(3.4, 1.18, 1);
    deps.scene.add(o.bubble);
  }

  /** The client gets in: the walking model goes, a driver with the same look takes the seat and the car drives off. */
  function startDrive(o: Order): void {
    o.anim.cancel(o.gnome);
    dropGnome(o);
    dropBubble(o);
    const v = o.car;
    const rider = makeGnome(v.object, o.look);
    rider.object.position.set(...v.spec.seat);
    rider.update(gnomeState(0, 0, 0, 0, 0, true), 0);
    v.rider = rider;
    v.riderLook = o.look;
    v.driver = 'npc';
    v.questOwned = true;
    createNpcChassis(v);
    o.route = planRoute(v);
    o.wp = 0;
    o.phase = 'drive';
    o.phaseT = 0;
    play2d('mech-keys');
  }

  function finish(o: Order, look: Loadout, partsCost: number): void {
    if (order !== o || o.leaving !== null) return;
    const s = scoreBrief(o.brief, o.start, look, partsCost);
    play2d('mech-air-wrench');
    deps.getOut();
    finishShift(deps, 'mechanic', {
      units: [{ stars: s.stars }],
      extra: { cars: 1, perfectCars: s.stars === 5 ? 1 : 0 },
      quote: `${o.brief.client}: ${s.stars >= 4 ? o.brief.good : s.stars <= 2 ? o.brief.bad : 'It is... a car. Thank you.'}`,
    });
    deps.hud.toast(s.lines.join(' · '), 8000);
    deps.increment(WORK_ACHIEVEMENTS.mechanic);
    if (s.stars === 5) deps.unlock(WORK_ACHIEVEMENTS.nailedBrief);
    if (s.score < 20) deps.unlock(WORK_ACHIEVEMENTS.creativeDifferences);
    clearClientOrder(o.car);
    o.stars = s.stars;
    o.leaving = 0;
  }

  function take(): void {
    if (!lot) return;
    if (order) {
      if (order.leaving === null) showCard(order);
      return;
    }
    const why = deps.blocked();
    if (why) {
      deps.hud.toast(why);
      return;
    }
    const brief = pickBrief(workLevel('mechanic'), Date.now() & 0xffff, lastId);
    if (!brief) {
      deps.hud.toast('No work orders right now.');
      return;
    }
    lastId = brief.id;
    const car = createVehicle(deps.scene, brief.vehicle, lot.car.x, lot.car.z, lot.car.yaw);
    deps.vehicles.push(car);
    const start = normalizeLoadout({ ...defaultLoadout(DULL_TINT), ...brief.start });
    setVehicleLook(car, start);
    const look: GnomeLook = { ...randomTownLook(), ...brief.look };
    const gnome = makeGnome(deps.scene, look);
    const o: Order = {
      brief, car, start, gnome, gx: lot.client.x, gz: lot.client.z, gyaw: lot.client.yaw, look, phase: 'walk', phaseT: 0,
      anim: createAnimator(), bubble: null, route: [], wp: 0, stars: 3, leaving: null, away: 0,
    };
    order = o;
    setSpot();
    showCard(o);
    play2d('mech-keys');
    setClientOrder(car, {
      title: `${brief.client}'s ${VEHICLES[brief.vehicle].name}`,
      brief: brief.text,
      budget: brief.budget,
      start,
      finish: (look, partsCost) => finish(o, look, partsCost),
      cancel: () => {},
    });
  }

  function dropOrder(o: Order): void {
    deps.hud.toast(`${o.brief.client} took their car back.`);
    clear(o);
  }

  return {
    update(dt) {
      if (!lot) {
        lot = buildClientLot(deps.scene, deps.world);
        setSpot();
      }
      if (devT >= 0) {
        devT += dt;
        if (devT >= 2) {
          devT = -1;
          take();
        }
      }
      const o = order;
      if (!o) return;
      const p = deps.player;
      if (o.leaving === null) {
        if (o.car.exploded || !deps.vehicles.includes(o.car)) {
          dropOrder(o);
          return;
        }
        const far = Math.hypot(p.x - lot.board.x, p.z - lot.board.z) > FAR_FROM_LOT;
        o.away = far && p.vehicle !== o.car ? o.away + dt : 0;
        if (o.away > ABANDON_S) {
          dropOrder(o);
          return;
        }
      } else {
        o.leaving += dt;
        o.phaseT += dt;
        if (Math.hypot(p.x - o.car.x, p.z - o.car.z) > FAR_FROM_PLAYER) {
          clear(o);
          return;
        }
        if (o.phase === 'drive') {
          if (o.car.driver !== 'npc' || p.vehicle === o.car) {
            release(o);
            return;
          }
          if (o.phaseT >= DRIVE_S || o.car.exploded) {
            clear(o);
            return;
          }
          let wp = o.route[o.wp];
          if (wp && Math.hypot(wp.x - o.car.x, wp.z - o.car.z) < 9 && o.wp < o.route.length - 1) wp = o.route[++o.wp];
          if (wp) driveToward(o.car, wp.x, wp.z, DRIVE_SPEED, dt, deps.world);
          syncVehicleMesh(o.car, dt);
          return;
        }
        if (o.phase === 'walk') {
          const door = exitPoint(o.car);
          const dx = door.x - o.gx, dz = door.z - o.gz;
          const d = Math.hypot(dx, dz);
          if (d < 0.6 || o.phaseT >= WALK_MAX_S) {
            if (d >= 0.6) { o.gx = door.x; o.gz = door.z; }
            startReact(o);
          } else {
            const step = Math.min(d, WALK_SPEED * dt);
            o.gx += (dx / d) * step;
            o.gz += (dz / d) * step;
            o.gyaw = Math.atan2(dx, dz);
          }
        } else {
          o.gyaw = Math.atan2(o.car.x - o.gx, o.car.z - o.gz);
          if (o.phaseT >= REACT_S) {
            startDrive(o);
            return;
          }
        }
      }
      const y = heightAt(o.gx, o.gz);
      o.gnome.object.position.set(o.gx, y, o.gz);
      o.gnome.update(gnomeState(o.gx, y, o.gz, o.gyaw, o.leaving !== null && o.phase === 'walk' ? WALK_SPEED : 0), dt);
      o.anim.apply(o.gnome, dt);
      o.bubble?.position.set(o.gx, y + BUBBLE_Y, o.gz);
    },
    isOpen: () => card?.isOpen() ?? false,
    blips() {
      const out: Blip[] = [];
      if (lot) out.push({ x: lot.board.x, z: lot.board.z, color: WORK_JOBS.mechanic.color, label: '🔧 Work orders (mechanic)' });
      if (order && order.leaving === null) out.push({ x: order.car.x, z: order.car.z, color: WORK_JOBS.mechanic.color, label: order.brief.client });
      return out;
    },
  };
}
