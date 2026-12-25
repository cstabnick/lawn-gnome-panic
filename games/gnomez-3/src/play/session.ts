// The play session: one macro world, one kernel, its window streamer (E4.8).
import { createSim, DEFAULT_PARAMS, type DeadGridSim, type SimParams } from '../sim/bridge';
import { WindowStreamer } from '../sim/streamer';
import { createChunkSource } from '../world/stream/chunkSource';
import { createChunkStore, deserializeChunkStore } from '../world/stream/store';
import { shapeInfo } from '../world/shape';
import { CLOCK, WORLD3D } from '../config';
import type { PlayerState, ShapePreset, WorldClock } from '../game/types';
import { createResidencyRegistry, type SharedWorld } from '../sim/sharedWorld';

export interface Session {
  sim: DeadGridSim;
  streamer: WindowStreamer;
  /** World clock = kernel tick + tickBase. */
  clock(): WorldClock;
  player: PlayerState | null;
  /** E11: store, source and residency shared by every window of this world. */
  shared: SharedWorld;
  /** Window id: 0 = the primary window; secondary windows get 1, 2, ... */
  id: number;
  /**
   * World tick = sim.readStats().tick + tickBase. E12.7: the kernel clock is set to the world tick on resume and in new
   * windows (sim.stream.setTick), so tickBase is 0 for a host session. It only matters for a guest, whose kernel never steps
   * (its tickBase is the host's tick).
   */
  tickBase: number;
}

/**
 * Secondary window (E11.2): a fresh, EMPTY kernel window over the parent's shared store and source. The streamer starts
 * parked: call session.streamer.relocate(cx0, cy0) to put it somewhere. E12.7: its kernel clock is set to the parent's
 * world tick (sim.stream.setTick), so tickBase is 0.
 */
export async function createWindowSession(parent: Session): Promise<Session> {
  const shared = parent.shared;
  const params = shared.simParams;
  if (params === undefined) throw new Error('createWindowSession: the parent session has no simParams');
  const sim = await createSim(shared.seed, { ...params });
  const ow = sim.openWorld;
  if (!ow) throw new Error('createWindowSession: the sim did not load an open world');
  sim.stream.clearWindow();
  sim.stream.setTick(parent.sim.readStats().tick + parent.tickBase);
  const id = shared.nextWindowId ?? 1;
  shared.nextWindowId = id + 1;
  const streamer = new WindowStreamer({ sim, world: ow.world, source: shared.source, store: shared.store, density: sim.density, shared, id, parked: true });
  const session: Session = {
    sim, streamer, clock: () => tickClock(sim.readStats().tick + session.tickBase), player: null, shared, id,
    tickBase: 0,
  };
  return session;
}

/** Pure: the world clock for a kernel tick. Tick 0 is startHour of day 0. */
export function tickClock(tick: number): WorldClock {
  const day = Math.floor(tick / CLOCK.dayTicks);
  const hour = ((tick + WORLD3D.startHour * 60) % CLOCK.dayTicks) / 60;
  return { tick, day, hour, season: Math.floor(day / CLOCK.seasonDays) % 4 };
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export async function createSession(
  seed: number, preset: ShapePreset, regionsOverride?: number,
  opts?: { storeBytes?: Uint8Array; tickBase?: number },
): Promise<Session> {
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
  const { sim, params } = built;
  const ow = sim.openWorld;
  if (!ow) throw new Error('createSession: the sim did not load an open world');
  const world = ow.world;
  const source = createChunkSource(world.spec);
  const loaded = opts?.storeBytes !== undefined;
  const store = opts?.storeBytes ? deserializeChunkStore(opts.storeBytes, world, sim.density) : createChunkStore(world, sim.density);
  const shared: SharedWorld = {
    store, source, registry: createResidencyRegistry(), warm: new Set(), seed, preset, regions, sweepOwner: 0,
    nextWindowId: 1, widCounter: { next: 1 }, simParams: { ...params, regionX: undefined, regionY: undefined },
  };
  if (loaded) {
    // A loaded store has warm records for some chunks: the sweep must skip them, so list them (take and put back).
    for (const id of store.touchedIds()) {
      const w = store.takeWarm(id);
      if (w !== null) { store.putWarm(id, w); shared.warm.add(id); }
      for (const wid of store.delta(id)?.factions ?? []) shared.widCounter!.next = Math.max(shared.widCounter!.next, wid + 1);
    }
  }
  const streamer = new WindowStreamer({ sim, world, source, store, density: sim.density, shared, id: 0, parked: loaded });
  if (loaded) { sim.stream.clearWindow(); } // the world lives in the store: the caller relocates to where the player is
  // E12.7: a resumed world starts its kernel clock at the saved world tick (opts.tickBase), so tickBase stays 0.
  const startTick = opts?.tickBase ?? 0;
  if (startTick > 0) sim.stream.setTick(startTick);
  const session: Session = { sim, streamer, clock: () => tickClock(sim.readStats().tick + session.tickBase), player: null, shared, id: 0, tickBase: 0 };
  return session;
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
