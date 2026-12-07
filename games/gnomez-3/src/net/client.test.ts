import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { NetClient } from '@lawn/mp/client';
import type { ServerMsg } from '@lawn/mp/protocol';
import { packAgents } from './codec';
import { createGuestLink } from './client';
import type { GzMsg, PlayerWire, PoseWire, RoomJoin, WorldAgent, WorldInfo } from './protocol';

interface Sent { to: number | null; d: GzMsg }

function fakeClient() {
  const sent: Sent[] = [];
  const listeners: ((m: ServerMsg<GzMsg>) => void)[] = [];
  const closers: (() => void)[] = [];
  const client = {
    id: 2, connected: true, lastHeardAt: 0,
    connect: vi.fn(async () => true),
    queue: vi.fn(),
    leave: vi.fn(),
    send: (to: number | null, d: GzMsg) => { sent.push({ to, d }); },
    chat: vi.fn(),
    drop: vi.fn(),
    onMessage: (fn: (m: ServerMsg<GzMsg>) => void) => { listeners.push(fn); },
    onClose: (fn: () => void) => { closers.push(fn); },
  } as unknown as NetClient<GzMsg>;
  return {
    client, sent,
    emit: (m: ServerMsg<GzMsg>) => listeners.forEach((l) => l(m)),
    close: () => closers.forEach((c) => c()),
  };
}

const WORLD: WorldInfo = { protocol: 1, seed: 7, preset: 'default' as never, regions: 8, tick: 100, hostId: 1, hourPin: null, weatherForce: null, code: 'ABCD' };
const pw = (id: number, x: number): PlayerWire => ({ id, uid: id, alive: 1, light: 0, x, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, speed: 0, stance: 0, veh: -1, loadKg: 0 });
const ag = (uid: number, x: number): WorldAgent => ({ uid, kind: 0, sub: 0, folk: 0, x, z: 0, vx: 0, vz: 0, hp: 1, state: 0, infection: 0, faction: 0, ctrl: 0 });
const POSE: PoseWire = { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, speed: 0, stance: 0, veh: -1, loadKg: 0 };

function snap(n: number, at: number, players: PlayerWire[], agents: WorldAgent[], extra: Partial<Extract<GzMsg, { t: 'snap' }>> = {}): GzMsg {
  return { t: 'snap', n, at, tick: 100 + n, you: null, players, agents: packAgents(agents), nAgents: agents.length, vehicles: [], events: [], light: 0, ...extra };
}

let clockMs = 1000;
async function setup() {
  const f = fakeClient();
  const join: RoomJoin = {
    client: f.client, matchId: 'm', you: 2, hostId: 1, seed: 7, code: 'ABCD',
    players: [{ id: 1, name: 'Host', character: '', color: 0 }, { id: 2, name: 'Me', character: '', color: 0 }],
  };
  const link = await createGuestLink(join, () => clockMs);
  const relay = (d: GzMsg) => f.emit({ t: 'relay', from: 1, d });
  return { f, link, relay };
}

beforeEach(() => { vi.useFakeTimers(); clockMs = 1000; });
afterEach(() => { vi.useRealTimers(); });

describe('GuestLink', () => {
  it('retries hi until the world arrives, then joins', async () => {
    const { f, link, relay } = await setup();
    const his = () => f.sent.filter((s) => s.d.t === 'hi' && s.to === 1).length;
    expect(link.status).toBe('waiting');
    expect(his()).toBe(1);
    vi.advanceTimersByTime(4100);
    expect(his()).toBe(3);
    relay({ t: 'world', w: WORLD, you: 2 });
    expect(link.status).toBe('joined');
    vi.advanceTimersByTime(10_000);
    expect(his()).toBe(3);
    expect(link.world()?.seed).toBe(7);
  });

  it('gives up after 15 s without a world', async () => {
    const { link } = await setup();
    vi.advanceTimersByTime(15_100);
    expect(link.status).toBe('lost');
  });

  it('interpolates players and agents, excludes me, ignores non-hosts', async () => {
    const { f, link, relay } = await setup();
    relay({ t: 'world', w: WORLD, you: 2 });
    clockMs = 1000;
    relay(snap(1, 5000, [pw(1, 0), pw(2, 99)], [ag(10, 0)]));
    clockMs = 1200;
    relay(snap(2, 5200, [pw(1, 10), pw(2, 99)], [ag(10, 20)]));
    f.emit({ t: 'relay', from: 3, d: snap(3, 5400, [pw(5, 1)], []) });
    // delay is about 100 ms: at 1250 playback time is ~1150, between the samples at 1000 and 1200
    const ps = link.players(1250);
    expect(ps.map((p) => p.id)).toEqual([1]);
    expect(ps[0].x).toBeGreaterThan(5);
    expect(ps[0].x).toBeLessThan(9.5);
    const as = link.agents(1250);
    expect(as).toHaveLength(1);
    expect(as[0].x).toBeGreaterThan(10);
    expect(as[0].x).toBeLessThan(19);
    expect(link.players(1000).length).toBe(1);
    expect(link.players(1000)[0].x).toBe(0);
  });

  it('extrapolates the tick', async () => {
    const { link, relay } = await setup();
    relay({ t: 'world', w: WORLD, you: 2 });
    clockMs = 2000;
    relay(snap(1, 5000, [], []));
    expect(link.tick(2000)).toBe(101);
    expect(link.tick(4500)).toBeCloseTo(103.5, 5);
  });

  it('throttles pose sends and numbers them', async () => {
    const { f, link } = await setup();
    f.sent.length = 0;
    link.sendPose(POSE, 0);
    link.sendPose(POSE, 20);
    link.sendPose(POSE, 70);
    link.sendPose(POSE, 100);
    const poses = f.sent.filter((s) => s.d.t === 'pose');
    expect(poses.length).toBe(2);
    expect(poses.every((s) => s.to === 1)).toBe(true);
    expect(poses.map((s) => (s.d as { n: number }).n)).toEqual([1, 2]);
  });

  it('act resolves on res and times out otherwise', async () => {
    const { f, link, relay } = await setup();
    const p1 = link.act({ k: 'drink' });
    const p2 = link.act({ k: 'exit' });
    const acts = f.sent.filter((s) => s.d.t === 'act').map((s) => s.d as { id: number });
    relay({ t: 'res', id: acts[0].id, r: { ok: true, message: 'ok' } });
    await expect(p1).resolves.toEqual({ ok: true, message: 'ok' });
    vi.advanceTimersByTime(5100);
    await expect(p2).resolves.toEqual({ ok: false, message: 'timeout' });
  });

  it('delivers events once', async () => {
    const { link, relay } = await setup();
    relay({ t: 'world', w: WORLD, you: 2 });
    relay(snap(1, 5000, [], [], { events: [{ k: 'say', text: 'hi' }] }));
    expect(link.takeEvents()).toHaveLength(1);
    expect(link.takeEvents()).toHaveLength(0);
  });

  it('ends when the host leaves', async () => {
    const { f, link, relay } = await setup();
    relay({ t: 'world', w: WORLD, you: 2 });
    const seen: string[] = [];
    link.onStatus((s) => seen.push(s));
    f.emit({ t: 'left', id: 1 });
    expect(link.status).toBe('ended');
    expect(seen).toEqual(['ended']);
  });

  it('E12: lights, warp and the open proposal', async () => {
    const { link, relay } = await setup();
    relay({ t: 'world', w: WORLD, you: 2 });
    expect(link.lights()).toEqual([]);
    expect(link.warp()).toBe(1);
    expect(link.proposal()).toBeNull();
    const l = { id: 'candle:1,1', kind: 'candle' as const, wx: 1, wz: 1, untilTick: 999 };
    relay(snap(1, 10, [], [], { lights: [l], warp: 15 }));
    expect(link.lights()).toEqual([l]);
    expect(link.warp()).toBe(15);
    relay(snap(2, 210, [], []));
    expect(link.lights()).toEqual([]);
    expect(link.warp()).toBe(1);
    relay({ t: 'votes', topic: 'warp:5', yes: 1, no: 0, of: 2, label: 'Skip?', open: true });
    expect(link.proposal()).toEqual({ topic: 'warp:5', label: 'Skip?', yes: 1, no: 0, of: 2 });
    relay({ t: 'votes', topic: 'warp:5', yes: 2, no: 0, of: 2, open: false });
    expect(link.proposal()).toBeNull();
  });
});
