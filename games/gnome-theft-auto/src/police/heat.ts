// Hat Watch heat: the player's heading, heat cap and cooling, the dispatch delay and the officer count. Moved verbatim from police.ts (epic 7).
import { HEAT, MAX_HEAT, WATCH } from '../config';
import { isPlayerHidden } from '../npc/critters';
import type { WatchContext, World } from '../types';
import { lineOfSight, SEEN_DISTANCE, type Unit, type WatchEnv, type WatchState } from './watchState';
import { spawnOfficer } from './infantry';

/** The heat part of one tick (heading, cap, cooling, dispatch, officer count). Returns the heat level for this frame. */
export function tickHeat(s: WatchState, env: WatchEnv, dt: number, ctx: WatchContext, world: World): number {
  const px = ctx.playerX;
  const pz = ctx.playerZ;
  // Heading estimate from the player's movement.
  if (s.hasLast) {
    const mx = px - s.lastPx, mz = pz - s.lastPz;
    const ml = Math.hypot(mx, mz);
    if (ml > 0.05) { s.hx = mx / ml; s.hz = mz / ml; }
  }
  s.lastPx = px; s.lastPz = pz; s.hasLast = true;
  const capMax = Math.min(MAX_HEAT, s.cap ?? MAX_HEAT);
  if (s.heat > capMax) s.heat = capMax;

  // Cooling: a unit sees the player only within SEEN_DISTANCE with a clear line. Inside giant grass on foot
  // (Tallgrass Commons, critters.ts isPlayerHidden) nobody sees the player at all.
  const hiddenNow = isPlayerHidden();
  const canSee = (x: number, z: number): boolean =>
    Math.hypot(x - px, z - pz) <= SEEN_DISTANCE && lineOfSight(world.boxes, x, z, px, pz);
  let near = false;
  if (!hiddenNow) {
    for (const u of s.units.values()) {
      if (canSee(u.npc.x, u.npc.z)) { near = true; break; }
    }
    if (!near) {
      for (const p of s.pursuits) {
        if (canSee(p.vehicle.x, p.vehicle.z)) { near = true; break; }
      }
    }
  }
  s.seenNow = near;
  if (near) { s.searchX = px; s.searchZ = pz; }
  const sr = WATCH.searchRadius + WATCH.searchRadiusPerLevel * Math.max(0, Math.floor(s.heat) - 1);
  const insideSearch = Math.hypot(px - s.searchX, pz - s.searchZ) <= sr;
  s.unseenFor = near ? 0 : s.unseenFor + dt * (insideSearch ? 1 : 1.5);
  if (s.unseenFor > HEAT.coolDelay && s.heat > 0) {
    s.heat = Math.max(0, s.heat - HEAT.coolRate * dt * (insideSearch ? 1 : 2));
  }

  // A level-up starts the dispatch delay; units of the new level arrive only after it.
  const levelNow = Math.floor(s.heat);
  if (levelNow > s.lastLevel) s.dispatchT = WATCH.dispatchDelay[Math.min(levelNow, WATCH.dispatchDelay.length - 1)];
  s.lastLevel = levelNow;
  if (s.dispatchT > 0) s.dispatchT = Math.max(0, s.dispatchT - dt);

  // Officer count follows heat. Surplus officers (farthest first) walk away.
  const levels = WATCH.officersPerLevel;
  const heatLevel = Math.min(levels.length - 1, Math.max(0, Math.floor(s.heat)));
  const target = levels[heatLevel];
  const active: Unit[] = [];
  for (const u of s.units.values()) {
    if (u.role === 'officer' && !u.leaving && u.npc.state !== 'flee') active.push(u);
  }
  let need = target - active.length;
  while (s.dispatchT <= 0 && need > 0 && spawnOfficer(s, env, world, px, pz)) need--;
  if (active.length > target) {
    active.sort((a, b) => Math.hypot(b.npc.x - px, b.npc.z - pz) - Math.hypot(a.npc.x - px, a.npc.z - pz));
    for (let i = 0; i < active.length - target; i++) active[i].leaving = true;
  }
  return heatLevel;
}
