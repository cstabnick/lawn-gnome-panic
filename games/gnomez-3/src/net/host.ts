// E11.4b: the host's relay side (NetHost in net/api.ts). Relay messages in -> window manager / seats; 5 Hz snapshots out.
import type { PlayerInfo, ServerMsg } from '@lawn/mp/protocol';
import type { NetHost, NetHostDeps } from './api';
import { packAgents } from './codec';
import {
  GZ_PROTOCOL, NETCFG,
  type Action, type EventWire, type GzMsg, type LightWire, type PlayerWire, type PoseWire, type StanceCode, type VehicleWire,
} from './protocol';

/** Largest agents string we send in one snapshot (the whole snapshot should stay under about 64 KB). */
const MAX_AGENT_CHARS = 48_000;
const MAX_NAME = 24;
const MAX_TOPIC = 64;
const COORD = 1e6;

interface Guest {
  id: number;
  name: string;
  lastSnap: number;
  n: number;
  pose: PoseWire | null;
  /** Latest pose received, even one the seat refused (outside its window): the window manager needs it to split the player off. */
  claimed: PoseWire | null;
  lastKind: 'full' | 'light';
}

function num(v: unknown, lo = -COORD, hi = COORD): number {
  const x = typeof v === 'number' && Number.isFinite(v) ? v : 0;
  return x < lo ? lo : x > hi ? hi : x;
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function cleanPose(p: unknown): PoseWire | null {
  if (!isObj(p)) return null;
  const stance = Math.round(num(p.stance, 0, 3)) as StanceCode;
  const out: PoseWire = {
    x: num(p.x), y: num(p.y), z: num(p.z), yaw: num(p.yaw, -1e4, 1e4),
    vx: num(p.vx, -1e4, 1e4), vz: num(p.vz, -1e4, 1e4), speed: num(p.speed, 0, 1e4),
    stance, veh: typeof p.veh === 'number' && Number.isFinite(p.veh) ? Math.round(p.veh) : -1,
    loadKg: num(p.loadKg, 0, 1e4),
  };
  if (p.tp === 1) out.tp = 1;
  return out;
}

function cleanVehicle(v: unknown): VehicleWire | null {
  if (!isObj(v) || typeof v.id !== 'number' || !Number.isFinite(v.id)) return null;
  return v as unknown as VehicleWire;
}

export function createNetHost(deps: NetHostDeps): NetHost {
  const clock = deps.now ?? (() => performance.now());
  const period = 1000 / NETCFG.snapHz;
  const guests = new Map<number, Guest>();
  const roster: PlayerInfo[] = deps.players.slice();
  /** topic -> netId (guests and the host) -> yes. */
  const ballots = new Map<string, Map<number, boolean>>();
  let disposed = false;
  /** E12: active lights (id -> light), pruned by tick, capped. */
  const lights = new Map<string, LightWire>();
  const MAX_LIGHTS = 64;
  let warp = 1;
  /** Open proposals: topic -> label, and the promise settlers. */
  const openTopics = new Map<string, string>();
  const pendingProps = new Map<string, { resolve: (ok: boolean) => void; timer: ReturnType<typeof setTimeout> }>();

  function pruneLights(): void {
    const t = deps.tick();
    for (const [id, l] of lights) if (l.untilTick <= t) lights.delete(id);
  }

  function addLight(l: LightWire): void {
    if (!l || typeof l.id !== 'string' || !Number.isFinite(l.wx) || !Number.isFinite(l.wz)) return;
    pruneLights();
    if (l.untilTick <= deps.tick()) return;
    lights.delete(l.id);
    lights.set(l.id, { id: l.id, kind: l.kind, wx: l.wx, wz: l.wz, untilTick: l.untilTick });
    while (lights.size > MAX_LIGHTS) lights.delete(lights.keys().next().value as string);
  }

  function settle(topic: string, ok: boolean): void {
    const p = pendingProps.get(topic);
    if (!p) return;
    clearTimeout(p.timer);
    pendingProps.delete(topic);
    openTopics.delete(topic);
    sendVotes(topic);
    p.resolve(ok);
  }

  function checkPending(topic: string): void {
    if (!pendingProps.has(topic)) return;
    const t = tally(topic);
    if (t.no > 0) settle(topic, false);
    else if (t.yes >= t.of) settle(topic, true);
  }

  function tally(topic: string): { yes: number; no: number; of: number } {
    let yes = 0;
    let no = 0;
    const b = ballots.get(topic);
    if (b) for (const [id, v] of b) {
      if (id !== deps.localId && !guests.has(id)) continue;
      if (v) yes++; else no++;
    }
    return { yes, no, of: guests.size + 1 };
  }

  function sendVotes(topic: string): void {
    const t = tally(topic);
    const label = openTopics.get(topic);
    deps.client.send(null, label !== undefined
      ? { t: 'votes', topic, ...t, label, open: true }
      : { t: 'votes', topic, ...t, open: false });
  }

  function setBallot(topic: string, id: number, yes: boolean): void {
    let b = ballots.get(topic);
    if (!b) { b = new Map(); ballots.set(topic, b); }
    if (b.get(id) === yes) return;
    b.set(id, yes);
    sendVotes(topic);
    checkPending(topic);
  }

  function dropGuest(id: number): void {
    const g = guests.get(id);
    if (!g) return;
    guests.delete(id);
    deps.manager.removePlayer(id);
    for (const topic of [...pendingProps.keys()]) settle(topic, false);
    for (const [topic, b] of ballots) {
      if (b.delete(id)) sendVotes(topic);
      if (b.size === 0) ballots.delete(topic);
    }
  }

  function rosterName(id: number, fallback: unknown): string {
    const r = roster.find((p) => p.id === id);
    const raw = r?.name ?? (typeof fallback === 'string' ? fallback : '');
    return raw.slice(0, MAX_NAME) || `Gnome ${id}`;
  }

  function onRelay(from: number, d: unknown): void {
    if (!isObj(d) || typeof d.t !== 'string') return;
    const m = d as unknown as GzMsg;
    if (m.t === 'hi') {
      if (d.v !== GZ_PROTOCOL || from === deps.localId) return;
      let g = guests.get(from);
      if (!g) {
        const name = rosterName(from, d.name);
        const now = clock();
        // Stagger: each new guest gets the next phase slot, so snapshots of different guests do not land on one frame.
        const offset = (guests.size % NETCFG.snapHz) * (period / NETCFG.snapHz);
        g = { id: from, name, lastSnap: now - period + offset, n: 0, pose: null, claimed: null, lastKind: 'full' };
        guests.set(from, g);
        deps.manager.addPlayer(from, name);
      }
      deps.client.send(from, { t: 'world', w: { ...deps.world, tick: deps.tick() }, you: from });
      return;
    }
    const g = guests.get(from);
    if (!g) return;
    if (m.t === 'pose') {
      const p = cleanPose(d.p);
      const win = deps.manager.windowOf(from);
      if (!p || !win) return;
      g.claimed = p;
      if (win.seats.setPose(from, p, clock()) !== false) g.pose = p;
    } else if (m.t === 'vpose') {
      const v = cleanVehicle(d.v);
      const win = deps.manager.windowOf(from);
      if (v && win) win.seats.setVehicle(from, v);
    } else if (m.t === 'act') {
      const id = num(d.id, 0, 2 ** 31);
      const win = deps.manager.windowOf(from);
      if (!isObj(d.a) || typeof d.a.k !== 'string') return;
      let r;
      if (!win) r = { ok: false, message: 'no window' };
      else {
        try { r = win.seats.act(from, d.a as unknown as Action); } catch { r = { ok: false, message: 'error' }; }
      }
      deps.client.send(from, { t: 'res', id, r });
    } else if (m.t === 'vote') {
      if (typeof d.topic !== 'string' || d.topic.length === 0 || typeof d.yes !== 'boolean') return;
      setBallot(d.topic.slice(0, MAX_TOPIC), from, d.yes);
    }
  }

  deps.client.onMessage((m: ServerMsg<GzMsg>) => {
    if (disposed) return;
    try {
      if (m.t === 'relay') onRelay(m.from, m.d);
      else if (m.t === 'joined') {
        if (!roster.some((p) => p.id === m.player.id)) roster.push(m.player);
      } else if (m.t === 'left') {
        dropGuest(m.id);
        const i = roster.findIndex((p) => p.id === m.id);
        if (i >= 0) roster.splice(i, 1);
      }
    } catch {
      // a bad message must never take the host down
    }
  });

  function sendSnapshot(g: Guest, now: number): void {
    const win = deps.manager.windowOf(g.id);
    if (!win) return;
    const pose = g.pose;
    const kind: 'full' | 'light' = win.kind === 'light' ? 'light' : 'full';
    let agentsStr = '';
    let nAgents = 0;
    let vehicles: VehicleWire[] = [];
    const players: PlayerWire[] = [];
    if (pose) {
      let list = win.agentsAround(pose.x, pose.z, NETCFG.agentRadiusM, NETCFG.maxAgents);
      agentsStr = packAgents(list);
      while (agentsStr.length > MAX_AGENT_CHARS && list.length > 0) {
        list = list.slice(0, Math.floor(list.length * 0.8));
        agentsStr = packAgents(list);
      }
      nAgents = list.length;
      vehicles = win.vehiclesAround(pose.x, pose.z, NETCFG.vehicleRadiusM);
      const r2 = NETCFG.playerRadiusM * NETCFG.playerRadiusM;
      const near = (p: PoseWire): boolean => (p.x - pose.x) ** 2 + (p.z - pose.z) ** 2 <= r2;
      for (const o of guests.values()) {
        if (o.id === g.id || !o.pose || !near(o.pose)) continue;
        const ow = deps.manager.windowOf(o.id);
        const seat = ow?.seats.seats().get(o.id);
        players.push({
          ...o.pose, id: o.id, uid: seat?.uid ?? -1, alive: seat?.alive ? 1 : 0, light: ow?.kind === 'light' ? 1 : 0,
        });
      }
      const lp = deps.localPose();
      if (lp && deps.localId !== g.id && near(lp.pose)) {
        const lw = deps.manager.windowOf(deps.localId);
        players.push({ ...lp.pose, id: deps.localId, uid: lp.uid, alive: lp.alive ? 1 : 0, light: lw?.kind === 'light' ? 1 : 0 });
      }
    }
    const events: EventWire[] = win.seats.takeEvents(g.id);
    // A light a seat set down goes to the shared registry (everyone near it sees it), and stays in the placer's events.
    for (const e of events) if (e.k === 'light') addLight({ id: e.id, kind: e.kind, wx: e.wx, wz: e.wz, untilTick: e.untilTick });
    pruneLights();
    const lp0 = pose ?? g.claimed;
    const nearLights: LightWire[] = [];
    if (lp0) {
      const r2 = NETCFG.lightRadiusM * NETCFG.lightRadiusM;
      for (const l of lights.values()) if ((l.wx - lp0.x) ** 2 + (l.wz - lp0.z) ** 2 <= r2) nearLights.push(l);
    }
    if (kind !== g.lastKind) {
      g.lastKind = kind;
      events.push({ k: 'window', kind });
    }
    deps.client.send(g.id, {
      t: 'snap', n: ++g.n, at: now, tick: deps.tick(), you: win.seats.you(g.id),
      players, agents: agentsStr, nAgents, vehicles, events, light: kind === 'light' ? 1 : 0,
      ...(nearLights.length > 0 ? { lights: nearLights } : {}),
      ...(warp !== 1 ? { warp } : {}),
    });
  }

  return {
    frame(_dt, nowMs) {
      if (disposed) return;
      const now = nowMs ?? clock();
      // Expired seats first, so nobody gets a snapshot after their seat is gone.
      const seen = new Set<unknown>();
      for (const g of [...guests.values()]) {
        const win = deps.manager.windowOf(g.id);
        if (!win || seen.has(win)) continue;
        seen.add(win);
        for (const id of win.seats.expired(now)) dropGuest(id);
      }
      for (const g of guests.values()) {
        if (now - g.lastSnap < period) continue;
        g.lastSnap = now;
        sendSnapshot(g, now);
      }
    },
    roster: () => roster.slice(),
    guestIds: () => [...guests.keys()],
    guestPose: (id) => guests.get(id)?.claimed ?? null,
    votes: (topic) => tally(topic),
    castVote(topic, yes) {
      if (topic.length === 0) return;
      setBallot(topic.slice(0, MAX_TOPIC), deps.localId, yes);
    },
    addLight,
    propose(topic, label, timeoutMs = 15_000) {
      const key = topic.slice(0, MAX_TOPIC);
      if (pendingProps.has(key)) settle(key, false);
      ballots.delete(key);
      if (guests.size === 0) return Promise.resolve(true);
      return new Promise<boolean>((resolve) => {
        const timer = setTimeout(() => settle(key, false), timeoutMs);
        pendingProps.set(key, { resolve, timer });
        openTopics.set(key, label);
        setBallot(key, deps.localId, true);
      });
    },
    setWarp(speed) { warp = Number.isFinite(speed) && speed >= 0 ? speed : 1; },
    dispose() {
      disposed = true;
      for (const topic of [...pendingProps.keys()]) settle(topic, false);
    },
  };
}
