// Falls, spilled cargo and loose items (mechanics §2 "Fall" and "Drops"; docs/roadmaps/homeward-gnome/E1-areas.md R7).
import { DROP_BIG_H, FALL_DMG, FALL_T, GETUP_T, ITEMS, MAP, ROLL_SLOPE } from '../config';
import { HOD_SLOT_IDS, type CarrierState, type HodSlotId, type ItemStack, type LooseItem, type Sim, type Terrain, type Vec2, type Vec3 } from '../types';
import { addChip } from './stamina';
import { putFirstFit } from './load';
import { rand } from './rng';

// Local tuning (not in config.ts; the planner may move them).
const SPILL_NEAR = 0.5;        // metres a spilled stack lands from the fall point
const SPILL_FAR = 2.0;
const LOOSE_DEEP = 0.05;       // water depth above which a loose item floats
const LOOSE_ROLL_ACCEL = 2.0;  // m/s^2 down a slope
const LOOSE_ROLL_MAX = 3.0;    // m/s
const LOOSE_DECAY = 0.9;       // velocity kept per 1/60 s on flat ground
const LOOSE_LOST_Z = MAP.maxZ - 2;
const WASH_UP: Vec3 = [-6, 0, 58];

export function spillSlots(fromHeight: number): HodSlotId[] {
  return fromHeight >= DROP_BIG_H ? [...HOD_SLOT_IDS] : ['high', 'hookL', 'hookR', 'hands'];
}

/** Starts a fall from `fromHeight`; returns the number of items spilled. */
export function startFall(sim: Sim, t: Terrain, fromHeight: number): number {
  const c = sim.carrier;
  if (sim.god) {
    c.tilt = [0, 0];
    return 0;
  }
  c.mode = 'fall';
  c.modeT = 0;
  c.fallFrom = fromHeight;
  c.fallDir = [Math.sign(c.tilt[0]) || 1, Math.sign(c.tilt[1])];
  c.tilt = [0, 0];
  c.tiltVel = [0, 0];
  c.vel = [0, 0, 0];
  const chips = fromHeight > DROP_BIG_H ? 2 : 1;
  for (let i = 0; i < chips; i++) addChip(c);
  sim.world.stats.falls++;
  if (!c.hodOn) return 0;

  let spilled = 0;
  for (const slot of spillSlots(fromHeight)) {
    const s = c.hod[slot];
    if (!s) continue;
    s.condition = Math.max(0, s.condition - ITEMS[s.kind].fragility * FALL_DMG);
    c.hod[slot] = null;
    spilled += s.count;
    spillStack(sim, t, c, s);
  }
  return spilled;
}

/** Drops a spilled stack 0.5-2 m downhill (a random way on flat ground); it rolls when the slope is steep. */
function spillStack(sim: Sim, t: Terrain, c: CarrierState, s: ItemStack): void {
  const x = c.pos[0];
  const z = c.pos[2];
  const [nx, , nz] = t.normalAt(x, z);
  let dx = nx;
  let dz = nz;
  const len = Math.hypot(dx, dz);
  if (len < 1e-4) {
    const a = rand(sim) * Math.PI * 2;
    dx = Math.sin(a);
    dz = Math.cos(a);
  } else {
    dx /= len;
    dz /= len;
  }
  const dist = SPILL_NEAR + (SPILL_FAR - SPILL_NEAR) * rand(sim);
  const [px, pz] = clampXZ(t, x + dx * dist, z + dz * dist);
  const item = pushLoose(sim, s, px, pz, t.heightAt(px, pz));
  if (t.slopeDeg(x, z) > ROLL_SLOPE) item.vel = [dx, dz];
}

/** Stepping into deep water: a height-0 fall, then back to the last waypost (or last safe ground). */
export function fallIntoWater(sim: Sim, t: Terrain): number {
  const n = startFall(sim, t, 0);
  const c = sim.carrier;
  const p = c.respawn ?? c.lastSafe;
  c.pos = [p[0], t.heightAt(p[0], p[2]), p[2]];
  return n;
}

/** fall -> getup after FALL_T, getup -> walk after GETUP_T. */
export function stepFallModes(c: CarrierState, dt: number): void {
  if (c.mode === 'fall') {
    c.modeT += dt;
    if (c.modeT >= FALL_T - 1e-9) {
      c.modeT -= FALL_T;
      c.mode = 'getup';
    }
  } else if (c.mode === 'getup') {
    c.modeT += dt;
    if (c.modeT >= GETUP_T - 1e-9) {
      c.modeT = 0;
      c.mode = 'walk';
    }
  }
}

/** Moves loose items: float with the current in deep water, roll on steep ground, otherwise slide to a stop. */
export function stepLoose(sim: Sim, t: Terrain, dt: number): void {
  const decay = Math.pow(LOOSE_DECAY, dt * 60);
  for (const item of sim.world.loose) {
    if (item.lost) continue;
    const x = item.pos[0];
    const z = item.pos[2];
    const w = t.waterAt(x, z, sim.env.creekLevel);
    if (w.depth > LOOSE_DEEP) {
      item.vel = [w.current[0], w.current[1]];
      if (item.pos[2] + item.vel[1] * dt > LOOSE_LOST_Z) {
        item.lost = true;
        item.vel = [0, 0];
        item.pos = [WASH_UP[0], t.heightAt(WASH_UP[0], WASH_UP[2]), WASH_UP[2]];
        continue;
      }
      moveItem(item, t, item.vel, dt, w.surfaceY);
      continue;
    }
    if (t.slopeDeg(x, z) > ROLL_SLOPE) {
      const [nx, , nz] = t.normalAt(x, z);
      const len = Math.hypot(nx, nz) || 1;
      let vx = item.vel[0] + (nx / len) * LOOSE_ROLL_ACCEL * dt;
      let vz = item.vel[1] + (nz / len) * LOOSE_ROLL_ACCEL * dt;
      const speed = Math.hypot(vx, vz);
      if (speed > LOOSE_ROLL_MAX) {
        vx = (vx / speed) * LOOSE_ROLL_MAX;
        vz = (vz / speed) * LOOSE_ROLL_MAX;
      }
      item.vel = [vx, vz];
    } else {
      item.vel = [item.vel[0] * decay, item.vel[1] * decay];
    }
    moveItem(item, t, item.vel, dt, null);
  }
}

function moveItem(item: LooseItem, t: Terrain, vel: Vec2, dt: number, surfaceY: number | null): void {
  const [x, z] = clampXZ(t, item.pos[0] + vel[0] * dt, item.pos[2] + vel[1] * dt);
  item.pos = [x, surfaceY ?? t.heightAt(x, z), z];
}

/** The nearest loose item within r metres (lost parcels included: they wash up where they can be picked up). */
export function looseNear(sim: Sim, x: number, z: number, r: number): LooseItem | null {
  let best: LooseItem | null = null;
  let bestD = Infinity;
  for (const item of sim.world.loose) {
    const d = (item.pos[0] - x) ** 2 + (item.pos[2] - z) ** 2;
    if (d <= r * r && d < bestD) {
      bestD = d;
      best = item;
    }
  }
  return best;
}

/** Puts the item into the hod (first fit) and removes it from the world; false if it does not fit. */
export function pickUpLoose(sim: Sim, id: string): boolean {
  const i = sim.world.loose.findIndex((l) => l.id === id);
  if (i < 0) return false;
  if (!putFirstFit(sim.carrier.hod, sim.world.loose[i].stack)) return false;
  sim.world.loose.splice(i, 1);
  return true;
}

export function dropLoose(sim: Sim, s: ItemStack, x: number, z: number, y: number): void {
  pushLoose(sim, s, x, z, y);
}

function pushLoose(sim: Sim, stack: ItemStack, x: number, z: number, y: number): LooseItem {
  let id = 'l';
  for (let i = 0; i < 8; i++) id += Math.floor(rand(sim) * 36).toString(36);
  const item: LooseItem = { id, stack, pos: [x, y, z], vel: [0, 0], lost: false };
  sim.world.loose.push(item);
  return item;
}

function clampXZ(t: Terrain, x: number, z: number): [number, number] {
  const b = t.bounds;
  return [Math.min(b.maxX, Math.max(b.minX, x)), Math.min(b.maxZ, Math.max(b.minZ, z))];
}
