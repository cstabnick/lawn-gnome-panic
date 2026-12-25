// Hat Watch roadblocks: two angled patrol vehicles and a cone line across a road ahead of the player (heat 3+). Moved verbatim from police.ts (epic 7).
import * as THREE from 'three';
import { groundAt } from '../terrain/terrain';
import { nodeY } from '../highways/roads';
import { WATCH } from '../config';
import { createVehicle, removeVehicle } from '../vehicle/vehicles';
import { coneKit } from './meshes';
import type { Vehicle, WatchContext, World } from '../types';
import { levelNodes, type WatchEnv, type WatchState } from './watchState';

/** Remove the roadblock: cones, and its vehicles that the player is not driving. */
export function dropRoadblock(s: WatchState, env: WatchEnv): void {
  if (!s.roadblock) return;
  for (const c of s.roadblock.cones) c.removeFromParent();
  for (const rv of s.roadblock.vehicles) {
    if (rv.driver !== 'player') {
      removeVehicle(env.scene, rv);
      const idx = env.vehicles.indexOf(rv);
      if (idx >= 0) env.vehicles.splice(idx, 1);
    }
  }
  s.roadblock = null;
}

export function stepRoadblock(s: WatchState, env: WatchEnv, dt: number, ctx: WatchContext, world: World, level: number, tx: number, tz: number): void {
  s.roadblockCooldown = Math.max(0, s.roadblockCooldown - dt);
  if (s.roadblock) {
    const d = Math.hypot(s.roadblock.x - tx, s.roadblock.z - tz);
    if (level < 2 || d > 110) {
      dropRoadblock(s, env);
    }
  } else if (level >= 3 && s.roadblockCooldown <= 0 && world.roads.nodes.length > 0) {
    // Same level as the target, and never on a ramp foot or junction (a node whose links change deck).
    const ty = ctx.playerVehicle ? ctx.playerVehicle.y : ctx.playerY;
    const cands = levelNodes(world.roads.nodes, tx, tz, ty, 45, 75).filter((n) => n.links.every((l) => world.roads.nodes[l]?.deck === n.deck));
    if (cands.length > 0) {
      const node = cands[Math.floor(Math.random() * cands.length)];
      const ny = nodeY(node);
      const yawBase = Math.atan2(tx - node.x, tz - node.z) + Math.PI / 2;
      const rbVehs: Vehicle[] = [];
      const rbCones: THREE.Mesh[] = [];
      const { geo: coneGeo, mat: coneMat } = coneKit();
      for (const side of [-2.8, 2.8]) {
        const vx = node.x + Math.cos(yawBase) * side;
        const vz = node.z - Math.sin(yawBase) * side;
        const rv = createVehicle(env.scene, level >= 4 ? 'hoa-van' : 'ride-on', vx, vz, yawBase + side * 0.15, level >= 4 ? WATCH.hoaHat : WATCH.hat);
        rv.y = groundAt(vx, vz, ny + 0.6);
        rv.driver = 'none';
        env.vehicles.push(rv);
        rbVehs.push(rv);
      }
      for (let k = -1; k <= 1; k++) {
        const cone = new THREE.Mesh(coneGeo, coneMat);
        const cx = node.x + k * 2.2, cz = node.z + 2.5;
        cone.position.set(cx, groundAt(cx, cz, ny + 0.6) + 0.35, cz);
        env.scene.add(cone);
        rbCones.push(cone);
      }
      s.roadblock = { vehicles: rbVehs, cones: rbCones, x: node.x, z: node.z };
      s.roadblockCooldown = 28;
      env.onToast?.('Hat Watch Roadblock ahead!');
    }
  }
}
