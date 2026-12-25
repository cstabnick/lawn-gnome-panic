// Hat Watch pursuit vehicles (ride-on mowers, zero-turn, HOA van): spawn, chase, citations, dismount and reboard. Moved verbatim from police.ts (epic 7).
import * as THREE from 'three';
import { createGnomeModel } from '@lawn/gnome';
import { WATCH } from '../config';
import { randomGnomeName, randomTownLook } from '../npc/gnomes';
import { createVehicle, exitPoint, removeVehicle, syncVehicleMesh } from '../vehicle/vehicles';
import { driveToward } from '../vehicle/npcChassis';
import { pursuitAim } from '../traffic/pursuitRoute';
import { nodeY } from '../highways/roads';
import type { WatchContext, World } from '../types';
import { levelNodes, type Pursuit, type Unit, type WatchEnv, type WatchState } from './watchState';
import { makeUnit, newNpc, pickBehind, removeUnit } from './infantry';
import { buildHoaRing, buildLightbar } from './meshes';
import { stepRoadblock } from './roadblock';

const WATCH_BARKS = [
  'Hat Watch: "Pull that mower over to the kerb!"',
  'Hat Watch: "Suspect is fleeing on an unlicensed blade-deck!"',
  'Hat Watch: "Backup requested—bring extra glue!"',
] as const;
const HOA_CITATIONS = [
  'HOA §404-B: Unpermitted grass height! Slow down for inspection!',
  'HOA §404-B: Crooked hat detected within municipal limits!',
  'HOA §404-B: Non-compliant clay glaze! Pull over immediately!',
] as const;

export function spawnPursuit(s: WatchState, env: WatchEnv, kind: Pursuit['kind'], world: World, px: number, pz: number, py: number): void {
  let nodes = levelNodes(world.roads.nodes, px, pz, py, WATCH.pursuitSpawnMin, WATCH.pursuitSpawnMax);
  if (nodes.length === 0) nodes = world.roads.nodes.filter((n) => n.deck === undefined && Math.hypot(n.x - px, n.z - pz) >= WATCH.pursuitSpawnMin && Math.hypot(n.x - px, n.z - pz) <= WATCH.pursuitSpawnMax);
  const node = pickBehind(s, nodes, px, pz);
  // No road in range: nothing arrives (never pop in next to the player).
  if (!node) return;
  const x = node.x;
  const z = node.z;
  const yaw = Math.atan2(px - x, pz - z);
  const tint = kind === 'hoa-van' ? WATCH.hoaHat : WATCH.hat;
  const v = createVehicle(env.scene, kind, x, z, yaw, tint);
  v.y = nodeY(node);
  v.driver = 'police';
  const look = kind === 'hoa-van'
    ? randomTownLook({ hat: WATCH.hoaHat, shirt: WATCH.hoaCoat })
    : randomTownLook({ hat: WATCH.hat, shirt: WATCH.coat });
  const rider = createGnomeModel(look);
  v.object.add(rider.object);
  v.rider = rider;
  v.riderLook = look;
  env.vehicles.push(v);

  let ring: THREE.Mesh | undefined;
  if (kind === 'hoa-van') {
    ring = buildHoaRing();
    v.object.add(ring);
  }
  const barY = kind === 'hoa-van' ? 2.1 : 1.35;
  const bar = buildLightbar(barY);
  v.object.add(bar.group);
  s.pursuits.push({
    vehicle: v, kind, ring, lightbar: { red: bar.red, blue: bar.blue, group: bar.group },
    citationT: 1.5, dismounted: false, crew: [], stuckT: 0, route: null,
  });
}

export function removePursuit(s: WatchState, env: WatchEnv, p: Pursuit, removeVeh: boolean): void {
  if (p.ring) p.ring.removeFromParent();
  if (p.lightbar) p.lightbar.group.removeFromParent();
  for (const u of p.crew) {
    if (s.units.has(u.npc.id)) removeUnit(s, env, u);
  }
  p.crew.length = 0;
  if (removeVeh) {
    removeVehicle(env.scene, p.vehicle);
    const idx = env.vehicles.indexOf(p.vehicle);
    if (idx >= 0) env.vehicles.splice(idx, 1);
  }
}

export function dismountPursuit(s: WatchState, env: WatchEnv, p: Pursuit): void {
  const v = p.vehicle;
  p.dismounted = true;
  p.stuckT = 0;
  if (v.rider) {
    v.object.remove(v.rider.object);
    v.rider = null;
    v.riderLook = null;
  }
  v.driver = 'none';
  v.speed = 0;
  const count = p.kind === 'hoa-van' ? 2 : 1;
  for (let i = 0; i < count; i++) {
    const pt = exitPoint(v);
    const ox = pt.x + (i === 1 ? 1.4 : 0);
    const oz = pt.z + (i === 1 ? 1.4 : 0);
    const isHoa = p.kind === 'hoa-van';
    const look = randomTownLook({
      hat: isHoa ? WATCH.hoaHat : WATCH.hat,
      shirt: isHoa ? WATCH.hoaCoat : WATCH.coat,
    });
    const npc = newNpc(s, env, `${isHoa ? 'HOA Enforcer' : 'Officer'} ${randomGnomeName()}`, look, ox, oz, v.yaw, 'walk');
    p.crew.push(makeUnit(s, 'officer', npc, null));
  }
}

export function reboardPursuit(s: WatchState, env: WatchEnv, p: Pursuit, u: Unit): void {
  const v = p.vehicle;
  const look = u.npc.look;
  removeUnit(s, env, u);
  const idx = p.crew.indexOf(u);
  if (idx >= 0) p.crew.splice(idx, 1);
  v.driver = 'police';
  const rider = createGnomeModel(look);
  v.object.add(rider.object);
  v.rider = rider;
  v.riderLook = look;
  p.dismounted = false;
  p.stuckT = 0;
  p.route = null;
}

export function stepPursuits(s: WatchState, env: WatchEnv, dt: number, ctx: WatchContext, world: World, level: number): void {
  const wantRideOn = level >= 2 ? 1 : 0;
  const wantZeroTurn = level >= 3 ? 1 : 0;
  const wantHoaVan = level >= 4 ? 1 : 0;

  // Release stolen or exploded pursuit vehicles from tracking.
  for (let i = s.pursuits.length - 1; i >= 0; i--) {
    const p = s.pursuits[i];
    if (p.vehicle.exploded || (p.vehicle.driver !== 'police' && !p.dismounted)) {
      removePursuit(s, env, p, false);
      s.pursuits.splice(i, 1);
    }
  }

  const countOf = (k: Pursuit['kind']): number => s.pursuits.filter((p) => p.kind === k).length;
  const spawnY = ctx.playerVehicle ? ctx.playerVehicle.y : ctx.playerY;
  const canSpawn = s.dispatchT <= 0;
  if (canSpawn && countOf('ride-on') < wantRideOn) spawnPursuit(s, env, 'ride-on', world, ctx.playerX, ctx.playerZ, spawnY);
  if (canSpawn && countOf('zero-turn') < wantZeroTurn) spawnPursuit(s, env, 'zero-turn', world, ctx.playerX, ctx.playerZ, spawnY);
  if (canSpawn && countOf('hoa-van') < wantHoaVan) spawnPursuit(s, env, 'hoa-van', world, ctx.playerX, ctx.playerZ, spawnY);

  // Despawn surplus pursuit vehicles when heat cools down.
  for (let i = s.pursuits.length - 1; i >= 0; i--) {
    const p = s.pursuits[i];
    const keep = (p.kind === 'ride-on' && level >= 2) || (p.kind === 'zero-turn' && level >= 3) || (p.kind === 'hoa-van' && level >= 4);
    if (!keep) {
      removePursuit(s, env, p, true);
      s.pursuits.splice(i, 1);
    }
  }

  const tx = ctx.playerVehicle ? ctx.playerVehicle.x : ctx.playerX;
  const tz = ctx.playerVehicle ? ctx.playerVehicle.z : ctx.playerZ;
  s.barkCooldown = Math.max(0, s.barkCooldown - dt);
  if (level >= 2 && s.pursuits.length > 0 && s.barkCooldown <= 0) {
    s.barkCooldown = 14;
    env.onToast?.(WATCH_BARKS[Math.floor(Math.random() * WATCH_BARKS.length)]);
  }

  // Heat 3+ Roadblock: two angled patrol vehicles + cones on a road node ahead of the player (roadblock.ts).
  stepRoadblock(s, env, dt, ctx, world, level, tx, tz);

  for (const p of s.pursuits) {
    const v = p.vehicle;
    if (p.lightbar) {
      const flash = Math.sin(s.time * 16) > 0;
      p.lightbar.red.color.setHex(flash ? 0xff2222 : 0x330808);
      p.lightbar.blue.color.setHex(flash ? 0x081844 : 0x3388ff);
    }
    const dx = tx - v.x;
    const dz = tz - v.z;
    const dist = Math.hypot(dx, dz);

    if (p.dismounted) {
      // Prune dead/fled crew; if player fled far away and a crew member is near the rig, reboard it.
      p.crew = p.crew.filter((u) => s.units.has(u.npc.id));
      if (v.driver === 'none' && !v.exploded && dist > 36) {
        const boarder = p.crew.find((u) => u.npc.state !== 'ragdoll' && u.npc.state !== 'flee' && Math.hypot(u.npc.x - v.x, u.npc.z - v.z) < 20);
        if (boarder) reboardPursuit(s, env, p, boarder);
      }
      continue;
    }

    if (Math.abs(v.speed) < 1.5 && dist < 24) p.stuckT += dt;
    else p.stuckT = 0;

    if (dist <= 14 || p.stuckT > 1.5) {
      dismountPursuit(s, env, p);
      continue;
    }

    // Same driving model as traffic (npcChassis.ts, G7#5): the Casual chassis near the player, steering by curvature and
    // slowing for the turn it needs; the hat van still tops out at 21 m/s (a speed target now, not a clamp on the body).
    const chase = p.kind === 'hoa-van' ? v.spec.maxSpeed : Math.min(21, v.spec.maxSpeed);
    // Far from the player and near a road: drive the road route; close, or off the roads: straight, led a little.
    const pv = ctx.playerVehicle;
    const pty = pv ? pv.y : ctx.playerY;
    const tvx = pv ? Math.sin(pv.yaw) * pv.speed : 0;
    const tvz = pv ? Math.cos(pv.yaw) * pv.speed : 0;
    const aim = pursuitAim(world.roads.nodes, p.route, dt, v.x, v.z, v.y, tx, tz, pty, tvx, tvz);
    p.route = aim.plan;
    driveToward(v, aim.ax, aim.az, dist > 7 ? chase : dist > 4 ? 0.35 * chase : 0, dt, world);
    syncVehicleMesh(v, dt);
    if (v.rider) {
      const seat = v.spec.seat;
      s.riderAnim.position.set(seat[0], seat[1], seat[2]);
      v.rider.update(s.riderAnim, dt);
    }

    if (p.kind === 'hoa-van') {
      if (p.ring) {
        const mat = p.ring.material as THREE.MeshBasicMaterial;
        const pulse = 0.5 + 0.5 * Math.sin(s.time * 7);
        mat.color.setHex(pulse > 0.5 ? 0xff3b3b : 0xd4af37);
        mat.opacity = 0.28 + pulse * 0.25;
      }
      p.citationT -= dt;
      if (dist <= 12) {
        if (ctx.playerVehicle && !ctx.playerVehicle.spec.flies) {
          ctx.playerVehicle.speed *= Math.max(0.7, 1 - 0.55 * dt);
          if (ctx.playerVehicle.sim) {
            const b = ctx.playerVehicle.sim.ctrl.body;
            b.vel.x *= Math.max(0.7, 1 - 0.55 * dt);
            b.vel.z *= Math.max(0.7, 1 - 0.55 * dt);
          }
        }
        if (p.citationT <= 0) {
          p.citationT = 7;
          env.onToast?.(HOA_CITATIONS[Math.floor(Math.random() * HOA_CITATIONS.length)]);
        }
      }
    }
  }
}
