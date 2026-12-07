// E11.5: joining a room and the guest's link to the host (GuestLink in net/protocol.ts).
import { createNetClient, serverUrl } from '@lawn/mp/client';
import type { PlayerInfo, ServerMsg } from '@lawn/mp/protocol';
import { Interp } from '@lawn/mp/interp';
import { unpackAgents } from './codec';
import {
  GZ_GAME, GZ_PROTOCOL, NETCFG,
  type Action, type ActionResult, type EventWire, type GuestLink, type GuestProposal, type GzMsg, type LightWire, type PlayerWire, type PoseWire,
  type RoomJoin, type VehicleWire, type WorldAgent, type WorldInfo, type YouWire,
} from './protocol';

const MATCH_TIMEOUT_MS = 20_000;
const HI_RETRY_MS = 2000;
const HI_GIVE_UP_MS = 15_000;
const ACT_TIMEOUT_MS = 5000;
const MAX_PENDING = 32;
const DROP_AFTER_MS = 1000;
const BACKOFF_MS = [1000, 2000, 4000];

/** Opens the matchmaking socket, queues for `code` (room code, 4-8 of A-Z 0-9), resolves on the 'match' message. Rejects with a readable Error. */
export async function joinRoom(code: string, name: string, character: string): Promise<RoomJoin> {
  const url = serverUrl();
  if (!url) throw new Error('Online play is not set up in this build.');
  const client = createNetClient<GzMsg>(url, GZ_GAME, { name, character, resumable: true });
  await client.connect();
  return new Promise<RoomJoin>((resolve, reject) => {
    let settled = false;
    const fail = (message: string): void => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      client.drop();
      reject(new Error(message));
    };
    const timer = setTimeout(() => fail('Could not find that room (no answer from the server).'), MATCH_TIMEOUT_MS);
    client.onMessage((m: ServerMsg<GzMsg>) => {
      if (settled) return;
      if (m.t === 'match') {
        settled = true;
        clearTimeout(timer);
        resolve({ client, matchId: m.matchId, you: m.you, hostId: m.hostId, players: m.players, seed: m.seed, code });
      } else if (m.t === 'error') fail(m.message || 'The server refused the room.');
      else if (m.t === 'ended') fail(`The room ended (${m.reason}).`);
    });
    client.onClose(() => fail('Lost the connection to the server.'));
    client.queue(code, character, name);
  });
}

interface PlayerSlot { interp: Interp; latest: PlayerWire; seenAt: number }
interface AgentSlot { interp: Interp; latest: WorldAgent; seenAt: number }

/**
 * Guest side: sends 'hi', waits for 'world', then serves snapshots. `clock` is the real-time source for receive times
 * (default performance.now); the methods that take nowMs use the same clock when it is omitted.
 */
export async function createGuestLink(join: RoomJoin, clock: () => number = () => performance.now()): Promise<GuestLink> {
  const client = join.client;
  const hostId = join.hostId;
  const myId = join.you;
  const name = join.players.find((p) => p.id === myId)?.name ?? 'Gnome';
  let status: GuestLink['status'] = 'waiting';
  let world: WorldInfo | null = null;
  let roster: PlayerInfo[] = join.players.slice();
  let you: YouWire | null = null;
  let vehicles: VehicleWire[] = [];
  let lightWin = false;
  let lights: LightWire[] = [];
  let warp = 1;
  let proposal: GuestProposal | null = null;
  let events: EventWire[] = [];
  let tickBase = 0;
  let tickAt = 0;
  const players = new Map<number, PlayerSlot>();
  const agents = new Map<number, AgentSlot>();
  const statusFns: ((s: GuestLink['status']) => void)[] = [];
  const pending = new Map<number, { resolve: (r: ActionResult) => void; timer: ReturnType<typeof setTimeout> }>();
  let actSeq = 1;
  let poseSeq = 0;
  let vehSeq = 0;
  let lastPoseAt = -Infinity;
  let lastVehAt = -Infinity;
  let lastPose: PoseWire | null = null;
  let lastVeh: VehicleWire | null = null;
  let closing = false;
  let reconnecting = false;
  let hiTimer: ReturnType<typeof setInterval> | null = null;
  let giveUpTimer: ReturnType<typeof setTimeout> | null = null;
  const sendGapMs = 1000 / NETCFG.poseHz;
  const scratch: number[] = [];

  const setStatus = (s: GuestLink['status']): void => {
    if (status === s) return;
    status = s;
    for (const fn of statusFns) fn(s);
  };
  const stopHi = (): void => {
    if (hiTimer !== null) clearInterval(hiTimer);
    if (giveUpTimer !== null) clearTimeout(giveUpTimer);
    hiTimer = null;
    giveUpTimer = null;
  };
  const sayHi = (): void => client.send(hostId, { t: 'hi', v: GZ_PROTOCOL, name });
  const startHi = (): void => {
    stopHi();
    sayHi();
    hiTimer = setInterval(sayHi, HI_RETRY_MS);
    giveUpTimer = setTimeout(() => {
      stopHi();
      if (world === null && status === 'waiting') setStatus('lost');
    }, HI_GIVE_UP_MS);
  };
  const finish = (s: 'lost' | 'ended'): void => {
    stopHi();
    setStatus(s);
    // The host is gone: leave the room so it can empty out and the host can reopen it (resume) as the new host.
    if (s === 'ended') { try { client.leave(); client.drop(); } catch { /* socket already closed */ } }
  };

  const interpOpts = { minDelayMs: NETCFG.minDelayMs, maxDelayMs: NETCFG.maxDelayMs };

  function onSnap(m: Extract<GzMsg, { t: 'snap' }>, now: number): void {
    you = m.you;
    vehicles = m.vehicles;
    lightWin = m.light === 1;
    lights = m.lights ?? [];
    warp = typeof m.warp === 'number' ? m.warp : 1;
    if (m.events.length > 0) events.push(...m.events);
    tickBase = m.tick;
    tickAt = now;
    const seenP = new Set<number>();
    for (const p of m.players) {
      if (p.id === myId) continue;
      seenP.add(p.id);
      let slot = players.get(p.id);
      if (!slot) {
        slot = { interp: new Interp({ ...interpOpts, angles: [3], pos: [0, 1, 2], snapDist: 25 }), latest: p, seenAt: now };
        players.set(p.id, slot);
      }
      slot.latest = p;
      slot.seenAt = now;
      slot.interp.push([p.x, p.y, p.z, p.yaw, p.vx, p.vz, p.speed], m.at, now);
    }
    const list = unpackAgents(m.agents, m.nAgents);
    for (const a of list) {
      let slot = agents.get(a.uid);
      if (!slot) {
        slot = { interp: new Interp({ ...interpOpts, pos: [0, 1], snapDist: 30 }), latest: a, seenAt: now };
        agents.set(a.uid, slot);
      }
      slot.latest = a;
      slot.seenAt = now;
      slot.interp.push([a.x, a.z], m.at, now);
    }
    for (const [id, s] of players) if (now - s.seenAt > DROP_AFTER_MS) players.delete(id);
    for (const [uid, s] of agents) if (now - s.seenAt > DROP_AFTER_MS) agents.delete(uid);
  }

  function onRelay(from: number, d: GzMsg): void {
    if (from !== hostId) return;
    if (d.t === 'world') {
      world = d.w;
      tickBase = d.w.tick;
      tickAt = clock();
      proposal = null;
      stopHi();
      if (status === 'waiting') setStatus('joined');
    } else if (d.t === 'snap') {
      onSnap(d, clock());
    } else if (d.t === 'votes') {
      if (d.open === true) proposal = { topic: d.topic, label: d.label ?? d.topic, yes: d.yes, no: d.no, of: d.of };
      else if (proposal && proposal.topic === d.topic) proposal = null;
    } else if (d.t === 'res') {
      const p = pending.get(d.id);
      if (p) {
        clearTimeout(p.timer);
        pending.delete(d.id);
        p.resolve(d.r);
      }
    }
  }

  async function reconnect(): Promise<void> {
    if (reconnecting || closing || status === 'ended' || status === 'lost') return;
    reconnecting = true;
    for (const wait of BACKOFF_MS) {
      await new Promise((r) => setTimeout(r, wait));
      if (closing) break;
      try {
        const resumed = await client.connect();
        if (resumed) {
          reconnecting = false;
          sayHi();
          return;
        }
        break; // a fresh seat: the match is gone
      } catch {
        // try the next backoff
      }
    }
    reconnecting = false;
    if (!closing) finish('lost');
  }

  client.onMessage((m: ServerMsg<GzMsg>) => {
    switch (m.t) {
      case 'relay': onRelay(m.from, m.d); break;
      case 'joined': if (!roster.some((p) => p.id === m.player.id)) roster.push(m.player); break;
      case 'left':
        roster = roster.filter((p) => p.id !== m.id);
        if (m.id === hostId) finish('ended');
        break;
      case 'ended': finish('ended'); break;
      default: break;
    }
  });
  client.onClose(() => {
    if (closing || status === 'ended' || status === 'lost') return;
    void reconnect();
  });

  const onVisible = (): void => {
    if (typeof document === 'undefined' || document.visibilityState !== 'visible' || closing) return;
    if (lastPose) client.send(hostId, { t: 'pose', n: ++poseSeq, at: clock(), p: lastPose });
    if (lastVeh) client.send(hostId, { t: 'vpose', n: ++vehSeq, v: lastVeh });
  };
  if (typeof document !== 'undefined') document.addEventListener('visibilitychange', onVisible);

  startHi();

  const link: GuestLink = {
    get status() { return status; },
    myId,
    hostId,
    world: () => world,
    roster: () => roster.slice(),
    tick(nowMs = clock()) { return tickBase + Math.max(0, nowMs - tickAt) / 1000; },
    sendPose(p, nowMs = clock()) {
      lastPose = p;
      if (status === 'ended' || status === 'lost' || nowMs - lastPoseAt < sendGapMs) return;
      lastPoseAt = nowMs;
      client.send(hostId, { t: 'pose', n: ++poseSeq, at: nowMs, p });
    },
    sendVehicle(v, nowMs = clock()) {
      lastVeh = v;
      if (status === 'ended' || status === 'lost' || nowMs - lastVehAt < sendGapMs) return;
      lastVehAt = nowMs;
      client.send(hostId, { t: 'vpose', n: ++vehSeq, v });
    },
    act(a: Action) {
      if (pending.size >= MAX_PENDING) return Promise.resolve({ ok: false, message: 'busy' });
      const id = actSeq++;
      return new Promise<ActionResult>((resolve) => {
        const timer = setTimeout(() => {
          pending.delete(id);
          resolve({ ok: false, message: 'timeout' });
        }, ACT_TIMEOUT_MS);
        pending.set(id, { resolve, timer });
        client.send(hostId, { t: 'act', id, a });
      });
    },
    vote(topic, yes) { client.send(hostId, { t: 'vote', topic, yes }); },
    players(nowMs = clock()) {
      const out: PlayerWire[] = [];
      for (const s of players.values()) {
        if (!s.interp.sample(scratch, nowMs)) continue;
        out.push({ ...s.latest, x: scratch[0], y: scratch[1], z: scratch[2], yaw: scratch[3], vx: scratch[4], vz: scratch[5], speed: scratch[6] });
      }
      return out;
    },
    agents(nowMs = clock()) {
      const out: WorldAgent[] = [];
      for (const s of agents.values()) {
        if (!s.interp.sample(scratch, nowMs)) continue;
        out.push({ ...s.latest, x: scratch[0], z: scratch[1] });
      }
      return out;
    },
    vehicles: () => vehicles,
    you: () => you,
    lights: () => lights,
    warp: () => warp,
    proposal: () => proposal,
    light: () => lightWin,
    takeEvents() {
      const e = events;
      events = [];
      return e;
    },
    onStatus(fn) { statusFns.push(fn); },
    leave() {
      closing = true;
      stopHi();
      client.leave();
      client.drop();
      setStatus('ended');
    },
    dispose() {
      closing = true;
      stopHi();
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisible);
      for (const p of pending.values()) {
        clearTimeout(p.timer);
        p.resolve({ ok: false, message: 'closed' });
      }
      pending.clear();
    },
  };
  return link;
}
