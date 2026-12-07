// E11.3: the default secondary-window factory: a real kernel window (own wasm memory) over the primary's shared store.
import type { PrimaryWindow, SecondaryParts, SeatEnv } from '../net/api';
import { createWindowSession, type Session } from '../play/session';
import { createNearTier } from '../near/near';
import { createVehicleStore } from '../game/vehicles';
import { createTileBlocked } from '../game/collide';
import { createSeatRuntime } from '../net/seats';
import { snapAgents } from '../play/snaps';
import type { AgentSnap } from '../game/types';
import type { KernelViews } from './kernelStream';
import type { Lot } from '../world/types';

const RELOCATE_POLL_MS = 250;
const RELOCATE_GIVE_UP_MS = 90_000;
const LOTS_EVERY_S = 3;
const CHUNK = 1024;

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export async function makeRealSecondary(primary: PrimaryWindow, originTileX: number, originTileY: number): Promise<SecondaryParts> {
  const session: Session = await createWindowSession(primary.session);
  const streamer = session.streamer;
  streamer.setVisitsEnabled(false);
  const t0 = Date.now();
  for (;;) {
    const r = streamer.relocate(originTileX / CHUNK, originTileY / CHUNK);
    if (r === 'ok') break;
    if (r === 'conflict') { safeEvict(session); throw new Error('secondary window: block ' + originTileX + ',' + originTileY + ' is resident elsewhere'); }
    if (Date.now() - t0 > RELOCATE_GIVE_UP_MS) { safeEvict(session); throw new Error('secondary window: chunks did not arrive in time'); }
    await sleep(RELOCATE_POLL_MS);
  }

  const near = createNearTier();
  const vehicles = createVehicleStore();
  let tbViews: KernelViews | null = null;
  let tbFn: (tx: number, ty: number) => boolean = () => true;
  const tileBlocked = (tx: number, ty: number): boolean => {
    const v = session.sim.stream.views;
    if (v !== tbViews) { tbViews = v; tbFn = createTileBlocked(v); }
    return tbFn(tx, ty);
  };
  let lots: Lot[] = [];
  let lotsFor = '';
  let lotsAge = Infinity;
  let last: readonly AgentSnap[] = [];
  let disposed = false;
  let warned = false;

  const origin = (): { x: number; y: number } => ({ x: streamer.window.originX, y: streamer.window.originY });
  const env: SeatEnv = {
    world: primary.env.world,
    seed: primary.env.seed,
    views: () => session.sim.stream.views,
    kernel: () => session.sim.stream,
    origin,
    tick: () => session.sim.readStats().tick + session.tickBase,
    boxes: () => [],
    tileBlocked,
    vehicles,
    spawnCtx: () => {
      const o = origin();
      return { views: session.sim.stream.views, kernel: session.sim.stream, world: primary.env.world, originX: o.x, originY: o.y, activeAgents: session.sim.stream.activeAgents, tick: session.sim.readStats().tick + session.tickBase };
    },
    lots: () => lots,
  };
  const seats = createSeatRuntime(env);

  const refreshLots = (): void => {
    const o = origin();
    streamer.prefetchWindow();
    const l = streamer.windowView().lots;
    const key = o.x + ',' + o.y + ',' + l.length;
    lotsAge = 0;
    if (key === lotsFor) return;
    lotsFor = key;
    lots = l;
    if (l.length) vehicles.sync(l, o.x, o.y, env.seed, []);
  };

  const parts: SecondaryParts = {
    session, env, seats,
    frame(dt) {
      if (disposed) return;
      try {
        const o = origin();
        const views = session.sim.stream.views;
        const activeCount = session.sim.stream.activeAgents;
        last = near.step(dt, seats.nearPlayers(), views, o.x, o.y, { boxes: [], tileBlocked, activeCount, onBite: seats.onBite });
        seats.frame(dt);
        lotsAge += dt;
        if (lotsAge >= LOTS_EVERY_S) refreshLots();
        // Follow the seats: the centroid world tile of the alive ones.
        let sx = 0, sz = 0, n = 0;
        for (const s of seats.seats().values()) if (s.alive) { sx += s.state.pos.x; sz += s.state.pos.z; n++; }
        if (n > 0) {
          const res = streamer.update(o.x + sx / n / 2, o.y + sz / n / 2);
          if (res === 'shifted') {
            const o2 = origin();
            const dx = (o.x - o2.x) * 2, dz = (o.y - o2.y) * 2;
            seats.rebase(dx, dz);
            vehicles.rebase(dx, dz);
            near.flush(session.sim.stream.views);
            last = [];
            lotsFor = '';
            lotsAge = Infinity;
          }
        }
      } catch (e) {
        if (!warned) { warned = true; console.warn('secondary window frame failed', e); }
      }
    },
    nearSnaps: () => last,
    flushNear: () => near.flush(session.sim.stream.views),
    farSnaps: (x, z, r) => {
      try { return snapAgents(session.sim.stream.views, session.sim.stream.activeAgents, x, z, r, []); } catch { return []; }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      try { near.flush(session.sim.stream.views); } catch { /* kernel gone */ }
      try { seats.dispose(); } catch { /* ignore */ }
      safeEvict(session);
      last = [];
    },
  };
  return parts;
}

function safeEvict(session: Session): void {
  try { session.streamer.evictAll(); } catch (e) { console.warn('secondary window evict failed', e); }
}
