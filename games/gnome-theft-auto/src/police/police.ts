// The Hat Watch (heat, officers, pursuit mowers), 4-Hat HOA Code-Enforcement Van, faction squads, and the Spade Guard
// (Fort Sandpit). Officers chase and shoot when heat is 1+; guards defend the base.
// The modules live beside this file: infantry.ts (officers, guards), pursuit.ts, roadblock.ts, heat.ts, meshes.ts and
// watchState.ts (shared state and types). This file keeps the public createWatch API and the tick order.
import type * as THREE from 'three';
import { HEAT, MAX_HEAT, WATCH } from '../config';
import { groundAt } from '../terrain/terrain';
import { exitPoint } from '../vehicle/vehicles';
import { gnomeState, randomGnomeName, randomTownLook } from '../npc/gnomes';
import type { Fx, Npc, Vehicle, Watch, WatchContext, WatchSearch, World } from '../types';
import type { WatchEnv, WatchState } from './watchState';
import { knockUnit, newNpc, makeUnit, removeUnit, spawnGuards, stepUnit } from './infantry';
import { dropRoadblock } from './roadblock';
import { removePursuit, stepPursuits } from './pursuit';
import { tickHeat } from './heat';

export { levelNodes, lineOfSight } from './watchState';

export function createWatch(
  scene: THREE.Scene,
  _world: World,
  fx: Fx,
  vehicles: Vehicle[] = [],
  onToast?: (text: string) => void,
  onShot?: (x: number, z: number) => void,
): Watch {
  const s: WatchState = {
    heat: 0,
    units: new Map(),
    pursuits: [],
    roadblock: null,
    roadblockCooldown: 0,
    barkCooldown: 8,
    riderAnim: gnomeState(0, 0, 0, 0, 0, true),
    nextId: -1,
    guardsMade: false,
    time: 0,
    unseenFor: 0,
    cap: null,
    lastLevel: 0,
    dispatchT: 0,
    hx: 0,
    hz: 1,
    lastPx: 0,
    lastPz: 0,
    hasLast: false,
    searchX: 0,
    searchZ: 0,
    seenNow: false,
  };
  const env: WatchEnv = { scene, fx, vehicles, onToast, onShot };

  function tick(dt: number, ctx: WatchContext, world: World): number {
    s.time += dt;
    if (!s.guardsMade) spawnGuards(s, env, world);

    const px = ctx.playerX;
    const pz = ctx.playerZ;
    // Chasers go after the vehicle when the player is driving one.
    const tx = ctx.playerVehicle ? ctx.playerVehicle.x : px;
    const ty = ctx.playerVehicle ? ctx.playerVehicle.y : ctx.playerY;
    const tz = ctx.playerVehicle ? ctx.playerVehicle.z : pz;

    const heatLevel = tickHeat(s, env, dt, ctx, world);
    stepPursuits(s, env, dt, ctx, world, heatLevel);

    let damage = 0;
    for (const u of [...s.units.values()]) {
      damage += stepUnit(s, env, u, dt, world, px, pz, tx, ty, tz);
    }
    return damage;
  }

  const w: Watch = {
    get heat() { return s.heat; },
    set heat(v: number) { s.heat = v; },
    addHeat(a: number) {
      s.heat = Math.max(0, Math.min(MAX_HEAT, s.cap ?? MAX_HEAT, s.heat + a));
    },
    setCap(c: number | null) {
      s.cap = c;
      if (c !== null && s.heat > c) {
        s.heat = c;
        if (c <= 0) w.clear();
      }
    },
    search(): WatchSearch | null {
      const level = Math.floor(s.heat);
      if (level < 1) return null;
      const r = WATCH.searchRadius + WATCH.searchRadiusPerLevel * (level - 1);
      const inside = Math.hypot(s.lastPx - s.searchX, s.lastPz - s.searchZ) <= r;
      let evade = 0;
      if (!s.seenNow) {
        evade = s.unseenFor <= HEAT.coolDelay
          ? 0.5 * s.unseenFor / HEAT.coolDelay
          : 0.5 + 0.5 * (1 - (s.heat - level));
      }
      return { x: s.searchX, z: s.searchZ, r, seen: s.seenNow, inside, evade: Math.max(0, Math.min(1, evade)), level, dispatchIn: Math.max(0, s.dispatchT) };
    },
    clear() {
      s.heat = 0;
      s.dispatchT = 0;
      s.lastLevel = 0;
      s.unseenFor = 0;
      for (const u of [...s.units.values()]) {
        if (u.role === 'officer') removeUnit(s, env, u);
      }
      for (const p of s.pursuits) removePursuit(s, env, p, true);
      s.pursuits.length = 0;
      dropRoadblock(s, env);
    },
    update(dt: number, ctx: WatchContext, world: World): number {
      return tick(dt, ctx, world);
    },
    hitTest(x: number, y: number, z: number): Npc | null {
      let best: Npc | null = null;
      let bestD = 0.5;
      for (const u of s.units.values()) {
        const d = Math.hypot(u.npc.x - x, u.npc.z - z);
        // Height above this officer's own ground.
        const h = y - u.state.position.y;
        if (h < 0 || h > 1.2) continue;
        if (d < bestD) {
          bestD = d;
          best = u.npc;
        }
      }
      return best;
    },
    crack(o: Npc): boolean {
      const u = s.units.get(o.id);
      if (!u) return false;
      u.hits++;
      const g = groundAt(o.x, o.z, u.state.position.y);
      fx.spark(o.x, g + 1, o.z);
      if (u.hits < WATCH.crackHits) return false;
      fx.crack(o.x, g + 0.8, o.z, o.look.shirt);
      if (u.role === 'officer' || u.role === 'squad' || !u.post) {
        removeUnit(s, env, u);
      } else {
        // A cracked guard is glued back together at its post.
        o.x = u.post.x;
        o.z = u.post.z;
        o.state = 'walk';
        u.hits = 0;
        const g = groundAt(o.x, o.z, u.state.position.y);
        u.state.position.set(o.x, g, o.z);
        o.model.object.position.set(o.x, g, o.z);
      }
      return true;
    },
    spawnSquad(kind: 'hoa' | 'porcelain' | 'spade', points: [number, number][]): Npc[] {
      const out: Npc[] = [];
      const hat = kind === 'hoa' ? WATCH.hoaHat : kind === 'porcelain' ? WATCH.porcelainHat : WATCH.guardHat;
      const shirt = kind === 'hoa' ? WATCH.hoaCoat : kind === 'porcelain' ? WATCH.porcelainCoat : WATCH.guardCoat;
      const prefix = kind === 'hoa' ? 'HOA Enforcer' : kind === 'porcelain' ? 'Porcelain Guard' : 'Spade Guard';
      for (const [x, z] of points) {
        const look = randomTownLook({ hat, shirt });
        const npc = newNpc(s, env, `${prefix} ${randomGnomeName()}`, look, x, z, 0, 'walk');
        makeUnit(s, 'squad', npc, null);
        out.push(npc);
      }
      return out;
    },
    despawnSquad(npcs: Npc[]): void {
      for (const npc of npcs) {
        const u = s.units.get(npc.id);
        if (u) removeUnit(s, env, u);
      }
    },
    onSneeze(x: number, z: number, radius: number): number {
      let count = 0;
      for (const u of s.units.values()) {
        if (u.npc.state === 'flee') continue;
        if (Math.hypot(u.npc.x - x, u.npc.z - z) <= radius) {
          u.npc.state = 'flee';
          u.npc.fleeTime = 6;
          u.npc.fromX = x;
          u.npc.fromZ = z;
          count++;
        }
      }
      return count;
    },
    knockArea(x: number, z: number, radius: number, force: number, up: number, fromX: number, fromZ: number): number {
      let count = 0;
      for (const u of s.units.values()) {
        const dx = u.npc.x - x;
        const dz = u.npc.z - z;
        const d = Math.hypot(dx, dz);
        if (d > radius) continue;
        const k = d > 0.01 ? force / d : force;
        const ux = d > 0.01 ? dx * k : force;
        const uz = d > 0.01 ? dz * k : 0;
        knockUnit(u, ux, up, uz, (Math.random() - 0.5) * 10, fromX, fromZ);
        count++;
      }
      return count;
    },
    ejectPursuitDriver(v: Vehicle) {
      if (v.driver !== 'police') return;
      if (v.rider) {
        v.object.remove(v.rider.object);
        v.rider = null;
        v.riderLook = null;
      }
      v.driver = 'none';
      v.speed = 0;
      const pt = exitPoint(v);
      const look = randomTownLook({ hat: v.kind === 'hoa-van' ? WATCH.hoaHat : WATCH.hat, shirt: v.kind === 'hoa-van' ? WATCH.hoaCoat : WATCH.coat });
      const npc = newNpc(s, env, `Officer ${randomGnomeName()}`, look, pt.x, pt.z, v.yaw, 'flee');
      npc.fleeTime = 6;
      npc.fromX = v.x;
      npc.fromZ = v.z;
      makeUnit(s, 'officer', npc, null);
    },
  };
  return w;
}
