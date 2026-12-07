// The play session: one macro world, one kernel, its window streamer (E4.8).
import { createSim, DEFAULT_PARAMS, type DeadGridSim, type SimParams } from '../sim/bridge';
import { WindowStreamer } from '../sim/streamer';
import { createChunkSource } from '../world/stream/chunkSource';
import { createChunkStore } from '../world/stream/store';
import { shapeInfo } from '../world/shape';
import { CLOCK, WORLD3D } from '../config';
import type { PlayerState, ShapePreset, WorldClock } from '../game/types';

export interface Session {
  sim: DeadGridSim;
  streamer: WindowStreamer;
  clock(): WorldClock;
  player: PlayerState | null;
}

/** Pure: the world clock for a kernel tick. Tick 0 is startHour of day 0. */
export function tickClock(tick: number): WorldClock {
  const day = Math.floor(tick / CLOCK.dayTicks);
  const hour = ((tick + WORLD3D.startHour * 60) % CLOCK.dayTicks) / 60;
  return { tick, day, hour, season: Math.floor(day / CLOCK.seasonDays) % 4 };
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export async function createSession(seed: number, preset: ShapePreset, regionsOverride?: number): Promise<Session> {
  const wantRegions = regionsOverride ?? (new URLSearchParams(location.search).get('regions') === '8' ? 8 : 16);
  let regions = wantRegions;
  const build = async (r: number): Promise<{ sim: DeadGridSim; params: SimParams }> => {
    const params: SimParams = { ...DEFAULT_PARAMS, worldMode: 'open', worldRegions: r, worldShape: preset };
    const sim = await createSim(seed, params);
    const ow = sim.openWorld;
    const start = ow ? shapeInfo(ow.world.spec)?.start : undefined;
    if (ow && start) {
      const rx = clamp(Math.floor(start.x / 2048), 0, r - 1);
      const ry = clamp(Math.floor(start.y / 2048), 0, r - 1);
      if (rx !== ow.rx || ry !== ow.ry) {
        params.regionX = rx;
        params.regionY = ry;
        sim.reset(seed, params); // same macro world (cached), the start region's window
      }
    }
    return { sim, params };
  };
  let built: { sim: DeadGridSim; params: SimParams };
  try {
    built = await build(regions);
  } catch (e) {
    if (regions === 8) throw e;
    console.warn('createSession: falling back to 8 regions', e);
    regions = 8;
    built = await build(regions);
  }
  const { sim } = built;
  const ow = sim.openWorld;
  if (!ow) throw new Error('createSession: the sim did not load an open world');
  const world = ow.world;
  const source = createChunkSource(world.spec);
  const store = createChunkStore(world, sim.density);
  const streamer = new WindowStreamer({ sim, world, source, store, density: sim.density });
  return { sim, streamer, clock: () => tickClock(sim.readStats().tick), player: null };
}

/** Window origin in world tiles. */
export function sessionOrigin(s: Session): { x: number; y: number } {
  const w = s.streamer.window;
  return { x: w.originX, y: w.originY };
}

/** The start tile in scene-local metres (window-local tile * 2). */
export function startScene(s: Session): { x: number; z: number } {
  const ow = s.sim.openWorld;
  const o = sessionOrigin(s);
  const st = ow ? shapeInfo(ow.world.spec)?.start : undefined;
  if (!st) return { x: 1024 * 2, z: 1024 * 2 };
  return { x: (st.x - o.x) * 2, z: (st.y - o.y) * 2 };
}
