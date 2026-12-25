// Wetness grid, sprinklers and soaking (mechanics §5, world.md "The Soaks").
import type { CarrierState, EnvState, ItemStack, Terrain, Vec2, WorldState } from '../types';
import { DRY_RATE, ITEMS, MAP, RAIN_WET, SHALLOW_MAX, SOAK_RATE, SPRINKLER, WET_CELL, WET_D, WET_W } from '../config';

const SPRAY_HALF_ANGLE = 0.35;   // rad either side of the spray yaw that counts as wet
const COVER_SHADE = 0.3;         // cover above this halves rain and dries slower

// Cover is static per terrain: sample it once per Terrain object.
const coverCache = new WeakMap<Terrain, number[]>();

function coverGrid(t: Terrain): number[] {
  let grid = coverCache.get(t);
  if (grid) return grid;
  grid = new Array<number>(WET_W * WET_D);
  for (let cz = 0; cz < WET_D; cz++) {
    for (let cx = 0; cx < WET_W; cx++) {
      const [x, z] = cellCentre(cx, cz);
      grid[cz * WET_W + cx] = t.coverAt(x, z);
    }
  }
  coverCache.set(t, grid);
  return grid;
}

function cellCentre(cx: number, cz: number): [number, number] {
  return [MAP.minX + (cx + 0.5) * WET_CELL, MAP.minZ + (cz + 0.5) * WET_CELL];
}

export function wetIndex(x: number, z: number): number {
  const cx = Math.floor((x - MAP.minX) / WET_CELL);
  const cz = Math.floor((z - MAP.minZ) / WET_CELL);
  if (cx < 0 || cz < 0 || cx >= WET_W || cz >= WET_D) return -1;
  return cz * WET_W + cx;
}

export function wetnessAt(world: WorldState, x: number, z: number): number {
  const i = wetIndex(x, z);
  return i < 0 ? 0 : world.wetness[i] ?? 0;
}

export function sprinklerAt(simT: number, x: number, z: number): { wet: number; push: Vec2 } {
  const S = SPRINKLER;
  const ph = simT - Math.floor(simT / S.period) * S.period;
  if (ph >= S.on) return { wet: 0, push: [0, 0] };
  // spray yaw sweeps from -arc/2 to +arc/2 over the on-time (yaw 0 = +z)
  const sprayYaw = -S.arc / 2 + S.arc * (ph / S.on);
  const dx = x - S.x;
  const dz = z - S.z;
  const d = Math.hypot(dx, dz);
  if (d > S.r) return { wet: 0, push: [0, 0] };
  let diff = Math.atan2(dx, dz) - sprayYaw;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  if (Math.abs(diff) > SPRAY_HALF_ANGLE) return { wet: 0, push: [0, 0] };
  if (d === 0) return { wet: S.wet, push: [0, 0] };
  const k = S.push * (1 - d / S.r) / d;
  return { wet: S.wet, push: [dx * k, dz * k] };
}

export function stepWetness(world: WorldState, env: EnvState, t: Terrain, simT: number, dt: number): void {
  const cover = coverGrid(t);
  const clear = env.spell.kind === 'clear';
  for (let cz = 0; cz < WET_D; cz++) {
    for (let cx = 0; cx < WET_W; cx++) {
      const i = cz * WET_W + cx;
      const c = cover[i];
      const shaded = c > COVER_SHADE;
      let w = world.wetness[i] ?? 0;
      if (env.rainNow > 0) {
        w += RAIN_WET * env.rainNow * (shaded ? 1 / 3 : 1) * dt;
      } else if (clear) {
        w -= DRY_RATE * (shaded ? 0.5 : 1) * dt;
      }
      const [x, z] = cellCentre(cx, cz);
      w += sprinklerAt(simT, x, z).wet * dt;
      world.wetness[i] = Math.min(1, Math.max(0, w));
    }
  }
}

export function stepSoak(c: CarrierState, env: EnvState, depth: number, dt: number): void {
  const rain = env.rainNow;
  const soakOne = (s: ItemStack | null, amount: number): void => {
    if (s && ITEMS[s.kind].paper && amount > 0) s.soak += amount;
  };
  if (rain > 0) {
    const amount = SOAK_RATE * rain * dt;
    if (!c.oilcloth) {
      soakOne(c.hod.low, amount);
      soakOne(c.hod.mid, amount);
      soakOne(c.hod.high, amount);
    }
    soakOne(c.hod.hookL, amount);
    soakOne(c.hod.hookR, amount);
    soakOne(c.hod.hands, amount);
  }
  if (depth > SHALLOW_MAX) soakOne(c.hod.low, SOAK_RATE * 10 * dt);
}

export function emptyWetness(): number[] { return new Array<number>(WET_W * WET_D).fill(0); }
