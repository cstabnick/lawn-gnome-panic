// E11.3: the window manager (WindowManager in net/api.ts). Which kernel windows exist, who is in which, split / merge /
// light. The primary window belongs to the host's main loop; this module owns the SECONDARY windows (each its own kernel,
// ticked in lockstep from tick()) and a "light" pseudo-window for players with no kernel window.
//
// Rules (see windowsPlan.ts for the pure parts):
//  - a seat is detached (parcel in limbo = light) before its window changes or closes, and attached afterwards;
//  - a player leaves a full window when they cross its outer edge, and joins one once 32 tiles inside it;
//  - a secondary merges into the primary when a player in it clusters with the primary group (>= 10 s after it was made),
//    or at once when its rect overlaps another window's;
//  - past the cap, or with no free block, the player stays light.
import type {
  HostWindowView, PlayerPoint, SeatEnv, SeatParcel, SeatRuntime, SecondaryParts, WindowManager, WindowManagerDeps, WindowStats, Seat,
} from '../net/api';
import type { ActionResult, EventWire, PoseWire, VehicleWire, WorldAgent, YouWire } from '../net/protocol';
import { NETCFG } from '../net/protocol';
import type { Session } from '../play/session';
import { snapToWorld, vehicleToWire } from '../net/codec';
import { WINDOWS } from '../config';
import type { AgentSnap, PlayerState } from '../game/types';
import { createInventory } from '../game/inventory';
import { createVehicleStore } from '../game/vehicles';
import { lightAgents } from './lightWindow';
import { INNER_MARGIN, assignWindows, clusterPlayers, rectContains, rectOf, rectsOverlap, tileOf, type Group, type Rect } from './windowsPlan';
import { makeRealSecondary } from './windowsReal';

export const SPLIT_MERGE_COOLDOWN_MS = 10_000;
const FAIL_COOLDOWN_MS = 30_000;
const EMPTY_GRACE_MS = 10_000;
const MEM_MIB = 96;
const LIGHT_ID = -1;
const HAZE = 'The air is hazy out here. Walk toward the others.';

type Loc = { k: 'primary' } | { k: 'sec'; id: number } | { k: 'light' };

interface Sec {
  id: number;
  parts: SecondaryParts;
  view: HostWindowView;
  createdAt: number;
  emptySince: number | null;
  tickMs: number;
}

interface PlayerRec { netId: number; name: string; loc: Loc }

interface LightRuntime extends SeatRuntime {
  put(parcel: SeatParcel, nowMs: number, you: YouWire | null): void;
  touch(netId: number, wx: number, wz: number): void;
}

const DEFAULT_NEEDS = { hp: 100, hunger: 0, thirst: 0, energy: 100, infection: 0, serum: 0 };

function createLightRuntime(now: () => number): LightRuntime {
  const parcels = new Map<number, SeatParcel>();
  const seatMap = new Map<number, Seat>();
  const youCache = new Map<number, YouWire>();
  const stateOf = (p: PoseWire, uid: number): PlayerState => ({
    uid, pos: { x: p.x, y: p.y, z: p.z }, vel: { x: p.vx, y: 0, z: p.vz }, yaw: p.yaw, stance: 'walk', loadKg: p.loadKg,
    inVehicle: p.veh, speed: p.speed, turnRate: 0, vaultT: 0, stumbleT: 0,
  });
  const rt: LightRuntime = {
    seats: () => seatMap,
    addSeat(netId, name) {
      const parcel: SeatParcel = {
        netId, name, uid: -1, inv: createInventory(), alive: false,
        pose: { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, speed: 0, stance: 0, veh: -1, loadKg: 0 },
      };
      rt.put(parcel, now(), null);
      return seatMap.get(netId)!;
    },
    removeSeat(netId) { parcels.delete(netId); seatMap.delete(netId); youCache.delete(netId); },
    setPose(netId, p, nowMs) {
      const parcel = parcels.get(netId), seat = seatMap.get(netId);
      if (!parcel || !seat) return false;
      parcel.pose = p;
      seat.state = stateOf(p, seat.uid);
      seat.lastPoseAt = nowMs ?? now();
      return true;
    },
    setVehicle() { return false; },
    act(): ActionResult { return { ok: false, message: HAZE }; },
    frame() { /* nothing runs out here */ },
    perSecond() { /* nothing runs out here */ },
    nearPlayers: () => [],
    onBite() { /* ghosts do not bite */ },
    rebase() { /* no window to shift */ },
    detach(netId) {
      const parcel = parcels.get(netId);
      if (!parcel) return null;
      parcels.delete(netId); seatMap.delete(netId);
      return parcel;
    },
    attach(parcel) { rt.put(parcel, now(), null); return seatMap.get(parcel.netId)!; },
    takeEvents(): EventWire[] { return []; },
    you(netId) {
      const parcel = parcels.get(netId);
      if (!parcel) return null;
      const c = youCache.get(netId);
      return { uid: parcel.uid, alive: parcel.alive ? 1 : 0, needs: c ? c.needs : { ...DEFAULT_NEEDS }, inv: c ? c.inv : {}, torchLit: c ? c.torchLit : 0, loadKg: parcel.pose.loadKg, faction: c ? c.faction : -1 };
    },
    expired(nowMs) {
      const t = nowMs ?? now();
      const out: number[] = [];
      for (const s of seatMap.values()) if (t - s.lastPoseAt > NETCFG.seatTimeoutS * 1000) out.push(s.netId);
      return out;
    },
    dispose() { parcels.clear(); seatMap.clear(); youCache.clear(); },
    put(parcel, nowMs, you) {
      parcels.set(parcel.netId, parcel);
      seatMap.set(parcel.netId, { netId: parcel.netId, name: parcel.name, uid: parcel.uid, state: stateOf(parcel.pose, parcel.uid), inv: parcel.inv, alive: parcel.alive, lastPoseAt: nowMs });
      if (you) youCache.set(parcel.netId, you);
    },
    touch(netId, wx, wz) {
      const parcel = parcels.get(netId), seat = seatMap.get(netId);
      if (!parcel || !seat) return;
      parcel.pose = { ...parcel.pose, x: wx, z: wz };
      seat.state.pos.x = wx; seat.state.pos.z = wz;
    },
  };
  return rt;
}

type SnapFns = { near(): readonly AgentSnap[]; far(sx: number, sz: number, r: number): AgentSnap[] };

function fullView(id: number, kind: 'primary' | 'full', seats: SeatRuntime, env: SeatEnv, snaps: SnapFns, session: Session, flushNear?: () => void): HostWindowView {
  return {
    id, kind, seats, env, session,
    snapshot() { try { flushNear?.(); } catch { /* ignore */ } session.streamer.snapshotToStore(); },
    agentsAround(wx, wz, radiusM, max) {
      const o = env.origin();
      const sx = wx - o.x * 2, sz = wz - o.y * 2;
      const r2 = radiusM * radiusM;
      const byUid = new Map<number, AgentSnap>();
      for (const s of snaps.far(sx, sz, radiusM)) byUid.set(s.uid, s);
      for (const s of snaps.near()) {
        const dx = s.x - sx, dz = s.y - sz;
        if (dx * dx + dz * dz <= r2) byUid.set(s.uid, s);
      }
      const list: Array<{ a: WorldAgent; d: number }> = [];
      for (const s of byUid.values()) {
        const dx = s.x - sx, dz = s.y - sz;
        list.push({ a: snapToWorld(s, o.x, o.y), d: dx * dx + dz * dz });
      }
      list.sort((p, q) => p.d - q.d);
      if (list.length > max) list.length = max;
      return list.map((e) => e.a);
    },
    vehiclesAround(wx, wz, radiusM) {
      const o = env.origin();
      const out: VehicleWire[] = [];
      const r2 = radiusM * radiusM;
      for (const v of env.vehicles.list()) {
        const dx = o.x * 2 + v.x - wx, dz = o.y * 2 + v.z - wz;
        if (dx * dx + dz * dz <= r2) out.push(vehicleToWire(v, o.x, o.y));
      }
      return out;
    },
  };
}

export function createWindowManager(deps: WindowManagerDeps): WindowManager {
  const { primary } = deps;
  const cap = deps.cap ?? WINDOWS.cap;
  const shareM = deps.shareRadiusM ?? WINDOWS.shareRadiusM;
  const stayM = shareM + (deps.mergeHysteresisM ?? WINDOWS.mergeHysteresisM);
  const now = deps.now ?? ((): number => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const makeWindow = deps.makeWindow ?? ((x: number, y: number) => makeRealSecondary(primary, x, y));

  const players = new Map<number, PlayerRec>();
  const points = new Map<number, PlayerPoint>();
  const secs = new Map<number, Sec>();
  const pending = new Map<string, Rect>();
  const cooldown = new Map<string, number>();
  const groupOf = new Map<number, number>();
  let groups: Group[] = [];
  let primaryGroupId: number | null = null;
  let nextGroupId = 1;
  let nextWinId = 1;
  let localId: number | null = null;
  let disposed = false;

  const light = createLightRuntime(now);
  const lightEnv: SeatEnv = {
    world: primary.env.world, seed: primary.env.seed,
    views: () => { throw new Error('light window: no kernel'); },
    kernel: () => { throw new Error('light window: no kernel'); },
    origin: () => ({ x: 0, y: 0 }),
    tick: () => primary.env.tick(),
    boxes: () => [],
    tileBlocked: () => true,
    vehicles: createVehicleStore(),
    spawnCtx: () => { throw new Error('light window: no kernel'); },
    lots: () => [],
  };
  const lightView: HostWindowView = {
    id: LIGHT_ID, kind: 'light', seats: light, env: lightEnv, session: null, snapshot() {},
    agentsAround: (wx, wz, r, max) => lightAgents(primary.session.shared, primary.env.tick(), wx, wz, r, max),
    vehiclesAround: () => [],
  };
  const primaryView = fullView(primary.session.id, 'primary', primary.seats, primary.env, { near: () => primary.nearSnaps(), far: (x, z, r) => primary.farSnaps(x, z, r) }, primary.session, primary.flushNear);

  const primaryRect = (): Rect => { const w = primary.session.streamer.window; return rectOf(w.originX, w.originY); };
  const secRect = (s: Sec): Rect => { const w = s.parts.session.streamer.window; return rectOf(w.originX, w.originY); };
  const worldTiles = (): number => primary.session.shared.regions * 2048;

  const runtimeOf = (loc: Loc): SeatRuntime => (loc.k === 'primary' ? primary.seats : loc.k === 'sec' ? (secs.get(loc.id)?.parts.seats ?? light) : light);
  const tileOfPoint = (p: { wx: number; wz: number }): { x: number; y: number } => ({ x: tileOf(p.wx), y: tileOf(p.wz) });

  /** Takes the seat out of its window into limbo (light). The agent is unbound before anything else changes. */
  function toLimbo(rec: PlayerRec): void {
    if (rec.loc.k === 'light') return;
    const rt = runtimeOf(rec.loc);
    const you = rt.you(rec.netId);
    let parcel = rt.detach(rec.netId);
    if (!parcel) {
      const p = points.get(rec.netId);
      parcel = {
        netId: rec.netId, name: rec.name, uid: -1, inv: createInventory(), alive: false,
        pose: { x: p ? p.wx : 0, y: 0, z: p ? p.wz : 0, yaw: 0, vx: 0, vz: 0, speed: 0, stance: 0, veh: -1, loadKg: 0 },
      };
    }
    light.put(parcel, now(), you);
    rec.loc = { k: 'light' };
  }

  function attachTo(rec: PlayerRec, loc: Loc): void {
    const parcel = light.detach(rec.netId);
    if (!parcel) return;
    runtimeOf(loc).attach(parcel);
    rec.loc = loc;
  }

  function closeWindow(s: Sec): void {
    for (const rec of players.values()) if (rec.loc.k === 'sec' && rec.loc.id === s.id) toLimbo(rec);
    secs.delete(s.id);
    try { s.parts.dispose(); } catch (e) { console.warn('window dispose failed', e); }
  }

  function startWindow(x: number, y: number): void {
    const key = x + ',' + y;
    if (pending.has(key)) return;
    pending.set(key, rectOf(x, y));
    let p: Promise<SecondaryParts>;
    try { p = makeWindow(x, y); } catch (e) { p = Promise.reject(e); }
    p.then((parts) => {
      pending.delete(key);
      if (disposed) { parts.dispose(); return; }
      let id = parts.session.id;
      if (id <= 0 || secs.has(id)) { while (secs.has(nextWinId)) nextWinId++; id = nextWinId; }
      const view = fullView(id, 'full', parts.seats, parts.env, { near: () => parts.nearSnaps(), far: (sx, sz, r) => parts.farSnaps(sx, sz, r) }, parts.session, parts.flushNear);
      secs.set(id, { id, parts, view, createdAt: now(), emptySince: null, tickMs: 0 });
      attachLimbo();
    }, (e) => {
      pending.delete(key);
      cooldown.set(key, now() + FAIL_COOLDOWN_MS);
      console.warn('secondary window failed', key, e);
    });
  }

  /** Light players whose tile is now inside a full window's inner rect join it. */
  function attachLimbo(): void {
    const pr = primaryRect();
    for (const rec of players.values()) {
      if (rec.loc.k !== 'light') continue;
      const pt = points.get(rec.netId);
      if (!pt) continue;
      const t = tileOfPoint(pt);
      if (rectContains(pr, t.x, t.y, INNER_MARGIN)) { attachTo(rec, { k: 'primary' }); continue; }
      for (const s of secs.values()) {
        if (rectContains(secRect(s), t.x, t.y, INNER_MARGIN)) { attachTo(rec, { k: 'sec', id: s.id }); break; }
      }
    }
  }

  function recluster(): void {
    const list: Array<{ netId: number; wx: number; wz: number }> = [];
    for (const p of points.values()) if (players.has(p.netId) || p.netId === localId) list.push(p);
    groups = clusterPlayers(list, groupOf, shareM, stayM, nextGroupId);
    groupOf.clear();
    for (const g of groups) { for (const m of g.members) groupOf.set(m, g.id); if (g.id >= nextGroupId) nextGroupId = g.id + 1; }
    primaryGroupId = null;
    if (localId !== null && groupOf.has(localId)) primaryGroupId = groupOf.get(localId)!;
    else {
      const votes = new Map<number, number>();
      for (const rec of players.values()) {
        const g = groupOf.get(rec.netId);
        if (rec.loc.k === 'primary' && g !== undefined) votes.set(g, (votes.get(g) ?? 0) + 1);
      }
      let best = 0;
      for (const [g, c] of votes) if (c > best) { best = c; primaryGroupId = g; }
    }
  }

  function plan(t: number): void {
    const pr = primaryRect();
    // 1. forced merges: overlapping rects (a moved primary can run into a secondary).
    const list = [...secs.values()];
    for (const s of list) {
      if (!secs.has(s.id)) continue;
      const r = secRect(s);
      let clash = rectsOverlap(r, pr);
      if (!clash) {
        for (const o of secs.values()) {
          if (o === s) continue;
          if (rectsOverlap(r, secRect(o))) {
            // the one with fewer seats (then the younger one) closes
            const sn = s.parts.seats.seats().size, on = o.parts.seats.seats().size;
            if (sn < on || (sn === on && s.createdAt >= o.createdAt)) { clash = true; break; }
          }
        }
      }
      if (clash) closeWindow(s);
    }
    // 2. leave a window across its outer edge.
    for (const rec of players.values()) {
      const pt = points.get(rec.netId);
      if (!pt || rec.loc.k === 'light') continue;
      const r = rec.loc.k === 'primary' ? pr : secs.has(rec.loc.id) ? secRect(secs.get(rec.loc.id)!) : null;
      const tl = tileOfPoint(pt);
      if (r && !rectContains(r, tl.x, tl.y, 0)) toLimbo(rec);
    }
    recluster();
    // 3. cluster merge: a secondary holding a player of the primary group folds into the primary.
    if (primaryGroupId !== null) {
      for (const s of [...secs.values()]) {
        if (t - s.createdAt < SPLIT_MERGE_COOLDOWN_MS) continue;
        let joins = false;
        for (const rec of players.values()) if (rec.loc.k === 'sec' && rec.loc.id === s.id && groupOf.get(rec.netId) === primaryGroupId) { joins = true; break; }
        if (joins) closeWindow(s);
      }
    }
    // 4. light players that are inside a window join it.
    attachLimbo();
    // 5. players still light: a group with no window gets a block, if the cap and the map allow.
    const unplaced = new Map<number, number[]>();
    for (const rec of players.values()) {
      if (rec.loc.k !== 'light' || !points.has(rec.netId)) continue;
      const g = groupOf.get(rec.netId);
      if (g === undefined) continue;
      const l = unplaced.get(g); if (l) l.push(rec.netId); else unplaced.set(g, [rec.netId]);
    }
    if (unplaced.size > 0) {
      const gs: Group[] = [];
      for (const [id, members] of unplaced) {
        let sx = 0, sz = 0;
        for (const m of members) { const p = points.get(m)!; sx += p.wx; sz += p.wz; }
        gs.push({ id, members, cx: sx / members.length, cz: sz / members.length });
      }
      const decisions = assignWindows({
        groups: gs, primaryGroupId, primary: pr, secondaries: [...secs.values()].map((s) => ({ id: s.id, rect: secRect(s) })),
        pending: [...pending.values()], cap, worldTiles: worldTiles(),
      });
      for (const d of decisions) {
        if (d.kind !== 'new') continue;
        const key = d.x + ',' + d.y;
        if ((cooldown.get(key) ?? 0) > t) continue;
        startWindow(d.x, d.y);
      }
    }
    // 6. a secondary nobody uses is let go.
    for (const s of [...secs.values()]) {
      let used = false;
      for (const rec of players.values()) if (rec.loc.k === 'sec' && rec.loc.id === s.id) { used = true; break; }
      if (used) { s.emptySince = null; continue; }
      if (s.emptySince === null) s.emptySince = t;
      else if (t - s.emptySince >= EMPTY_GRACE_MS) closeWindow(s);
    }
  }

  function removePlayer(netId: number): void {
    const rec = players.get(netId);
    if (rec) { try { runtimeOf(rec.loc).removeSeat(netId); } catch (e) { console.warn('removeSeat failed', e); } }
    players.delete(netId); points.delete(netId); groupOf.delete(netId);
  }

  const mgr: WindowManager = {
    addPlayer(netId, name) {
      if (players.has(netId)) return;
      primary.seats.addSeat(netId, name);
      players.set(netId, { netId, name, loc: { k: 'primary' } });
    },
    removePlayer,
    setPlayers(pts) {
      points.clear();
      for (const p of pts) {
        points.set(p.netId, p);
        if (p.local) localId = p.netId;
      }
    },
    frame(dt, nowMs) {
      const t = nowMs ?? now();
      for (const s of secs.values()) {
        try { s.parts.frame(dt); } catch (e) { console.warn('window frame failed', e); }
      }
      for (const rec of players.values()) {
        if (rec.loc.k !== 'light') continue;
        const p = points.get(rec.netId);
        if (p) light.touch(rec.netId, p.wx, p.wz);
      }
      const gone: number[] = [];
      for (const rt of [primary.seats, ...[...secs.values()].map((s) => s.parts.seats), light]) {
        try { for (const id of rt.expired(t)) gone.push(id); } catch (e) { console.warn('expired failed', e); }
      }
      for (const id of gone) removePlayer(id);
    },
    tick() {
      const t = now();
      for (const s of secs.values()) {
        const t0 = now();
        try {
          s.parts.session.sim.step(1);
          s.parts.session.streamer.onTicks(s.parts.session.sim.readStats().tick);
          s.parts.seats.perSecond();
        } catch (e) { console.warn('window tick failed', e); }
        s.tickMs = now() - t0;
      }
      try { plan(t); } catch (e) { console.warn('window plan failed', e); }
    },
    primaryFocus() {
      if (primaryGroupId === null) return null;
      const g = groups.find((x) => x.id === primaryGroupId);
      if (!g || g.members.length < 2) return null;
      return { x: Math.floor(g.cx / 2), y: Math.floor(g.cz / 2) };
    },
    windowOf(netId) {
      if (netId === localId && !players.has(netId)) return primaryView;
      const rec = players.get(netId);
      if (!rec) return null;
      if (rec.loc.k === 'primary') return primaryView;
      if (rec.loc.k === 'sec') return secs.get(rec.loc.id)?.view ?? lightView;
      return lightView;
    },
    windows() {
      const out: HostWindowView[] = [primaryView, ...[...secs.values()].map((s) => s.view)];
      if (light.seats().size > 0) out.push(lightView);
      return out;
    },
    stats() {
      const out: WindowStats[] = [];
      const who = (pred: (l: Loc) => boolean): number[] => [...players.values()].filter((r) => pred(r.loc)).map((r) => r.netId);
      const pw = primary.session.streamer.window;
      const pp = who((l) => l.k === 'primary');
      if (localId !== null && !players.has(localId)) pp.push(localId);
      out.push({ id: primaryView.id, kind: 'primary', originX: pw.originX, originY: pw.originY, players: pp, tickMs: 0, memMiB: MEM_MIB });
      for (const s of secs.values()) {
        const w = s.parts.session.streamer.window;
        out.push({ id: s.id, kind: 'full', originX: w.originX, originY: w.originY, players: who((l) => l.k === 'sec' && l.id === s.id), tickMs: s.tickMs, memMiB: MEM_MIB });
      }
      const lp = who((l) => l.k === 'light');
      if (lp.length > 0) out.push({ id: LIGHT_ID, kind: 'light', originX: 0, originY: 0, players: lp, tickMs: 0, memMiB: 0 });
      return out;
    },
    dispose() {
      disposed = true;
      for (const s of [...secs.values()]) {
        for (const rec of players.values()) if (rec.loc.k === 'sec' && rec.loc.id === s.id) toLimbo(rec);
        try { s.parts.dispose(); } catch (e) { console.warn('window dispose failed', e); }
      }
      secs.clear();
      light.dispose();
    },
  };
  return mgr;
}
