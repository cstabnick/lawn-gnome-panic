import { describe, expect, it, vi } from 'vitest';
import type { ServerMsg } from '@lawn/mp/protocol';
import type { HostWindowView, SeatRuntime, WindowManager, NetHostDeps } from './api';
import { unpackAgents } from './codec';
import { createNetHost } from './host';
import { GZ_PROTOCOL, NETCFG, type GzMsg, type PoseWire, type WorldAgent, type WorldInfo } from './protocol';

const pose = (x: number, z: number): PoseWire => ({ x, y: 0, z, yaw: 0, vx: 0, vz: 0, speed: 0, stance: 0, veh: -1, loadKg: 0 });
const agent = (uid: number, x: number): WorldAgent => ({
  uid, kind: 1, sub: 0, folk: 0, x, z: 5, vx: 0, vz: 0, hp: 10, state: 0, infection: 0, faction: -1, ctrl: 0,
});

function setup(opts: { light?: number[]; localPose?: boolean } = {}) {
  const sent: { to: number | null; d: GzMsg }[] = [];
  let listener: (m: ServerMsg<GzMsg>) => void = () => {};
  const client = {
    id: 1, connected: true, lastHeardAt: 0,
    connect: async () => false, queue() {}, leave() {}, chat() {}, drop() {}, onClose() {},
    send: (to: number | null, d: GzMsg) => { sent.push({ to, d }); },
    onMessage: (fn: (m: ServerMsg<GzMsg>) => void) => { listener = fn; },
  };
  const poses: { id: number; p: PoseWire }[] = [];
  const events = new Map<number, GzMsg extends never ? never : import('./protocol').EventWire[]>();
  const removed: number[] = [];
  const added: { id: number; name: string }[] = [];
  const expiredNext: number[] = [];
  const seats: SeatRuntime = {
    seats: () => new Map([[2, { netId: 2, name: 'b', uid: 77, alive: true }], [3, { netId: 3, name: 'c', uid: 78, alive: true }]]) as never,
    setPose: (id: number, p: PoseWire) => { poses.push({ id, p }); return true; },
    setVehicle: () => true,
    act: (_id: number, a: { k: string }) => ({ ok: true, message: a.k }),
    takeEvents: (id: number) => { const e = events.get(id) ?? []; events.delete(id); return e; },
    you: (id: number) => ({ uid: id } as never),
    expired: () => expiredNext.splice(0),
  } as unknown as SeatRuntime;
  const agentsList = [agent(1, 10), agent(2, 20)];
  const mkWin = (kind: 'primary' | 'light'): HostWindowView => ({
    id: kind === 'light' ? 2 : 1, kind, seats, env: {} as never, session: null, snapshot() {},
    agentsAround: () => agentsList,
    vehiclesAround: () => [],
  });
  const full = mkWin('primary');
  const light = mkWin('light');
  const lightIds = new Set(opts.light ?? []);
  const manager = {
    addPlayer: (id: number, name: string) => { added.push({ id, name }); },
    removePlayer: (id: number) => { removed.push(id); },
    windowOf: (id: number) => (lightIds.has(id) ? light : full),
  } as unknown as WindowManager;
  const world: WorldInfo = { protocol: 1, seed: 5, preset: 'plain' as never, regions: 8, tick: 0, hostId: 1, hourPin: null, weatherForce: null, code: 'ABCD' };
  const deps: NetHostDeps = {
    client: client as never, world, players: [{ id: 1, name: 'host', character: '', color: 0 }, { id: 2, name: 'Bea', character: '', color: 1 }],
    manager, localId: 1, tick: () => 42,
    localPose: () => (opts.localPose === false ? null : { pose: pose(30, 30), uid: 5, alive: true }),
  };
  const clock = { tick: 42 };
  deps.tick = () => clock.tick;
  const host = createNetHost(deps);
  const push = (m: ServerMsg<GzMsg> | unknown) => listener(m as ServerMsg<GzMsg>);
  const relay = (from: number, d: unknown) => push({ t: 'relay', from, d });
  const snaps = (to: number) => sent.filter((s) => s.to === to && s.d.t === 'snap').map((s) => s.d as Extract<GzMsg, { t: 'snap' }>);
  return { host, clock, sent, relay, push, poses, removed, added, events, lightIds, snaps, expiredNext };
}

const hi = { t: 'hi', v: GZ_PROTOCOL, name: 'x' };

describe('createNetHost', () => {
  it('answers hi with the world and the tick, using the roster name', () => {
    const s = setup();
    s.relay(2, hi);
    expect(s.added).toEqual([{ id: 2, name: 'Bea' }]);
    const w = s.sent.find((m) => m.d.t === 'world')!;
    expect(w.to).toBe(2);
    expect((w.d as { w: WorldInfo; you: number }).w.tick).toBe(42);
    expect((w.d as { you: number }).you).toBe(2);
    expect(s.host.guestIds()).toEqual([2]);
  });

  it('ignores a wrong protocol and pose from a guest that never said hi', () => {
    const s = setup();
    s.relay(2, { t: 'hi', v: 99, name: 'x' });
    s.relay(3, { t: 'pose', n: 1, at: 0, p: pose(1, 1) });
    expect(s.host.guestIds()).toEqual([]);
    expect(s.poses).toEqual([]);
  });

  it('routes pose to the guest window and answers act with res', () => {
    const s = setup();
    s.relay(2, hi);
    s.relay(2, { t: 'pose', n: 1, at: 0, p: pose(3, 4) });
    expect(s.poses).toHaveLength(1);
    expect(s.poses[0].id).toBe(2);
    s.relay(2, { t: 'act', id: 9, a: { k: 'drink' } });
    const res = s.sent.find((m) => m.d.t === 'res')!;
    expect(res.to).toBe(2);
    expect(res.d).toMatchObject({ t: 'res', id: 9, r: { ok: true, message: 'drink' } });
  });

  it('paces snapshots at 5 Hz per guest, staggered', () => {
    const s = setup();
    s.relay(2, hi);
    s.relay(3, hi);
    for (const id of [2, 3]) s.relay(id, { t: 'pose', n: 1, at: 0, p: pose(0, 0) });
    const t0 = performance.now();
    for (let i = 0; i <= 100; i++) s.host.frame(0.01, t0 + i * 10); // 1 s
    expect(s.snaps(2).length).toBeGreaterThanOrEqual(5);
    expect(s.snaps(2).length).toBeLessThanOrEqual(6);
    expect(s.snaps(3).length).toBeGreaterThanOrEqual(4);
    expect(s.snaps(3).length).toBeLessThanOrEqual(6);
    const first2 = s.snaps(2)[0].at;
    const first3 = s.snaps(3)[0].at;
    expect(first2).not.toBe(first3);
  });

  it('builds snapshot content: agents, players without the receiver, light flag, events drained once', () => {
    const s = setup({ light: [3] });
    s.relay(2, hi);
    s.relay(3, hi);
    s.relay(2, { t: 'pose', n: 1, at: 0, p: pose(0, 0) });
    s.relay(3, { t: 'pose', n: 1, at: 0, p: pose(50, 50) });
    s.events.set(2, [{ k: 'say', text: 'hey' }]);
    s.host.frame(0.1, 10_000);
    const a = s.snaps(2)[0];
    expect(unpackAgents(a.agents, a.nAgents).map((x) => x.uid)).toEqual([1, 2]);
    expect(a.tick).toBe(42);
    expect(a.you?.uid).toBe(2);
    expect(a.players.map((p) => p.id).sort()).toEqual([1, 3]);
    expect(a.players.find((p) => p.id === 3)).toMatchObject({ light: 1, uid: 78, alive: 1 });
    expect(a.players.find((p) => p.id === 1)).toMatchObject({ uid: 5, x: 30 });
    expect(a.events).toEqual([{ k: 'say', text: 'hey' }]);
    expect(a.light).toBe(0);
    const b = s.snaps(3)[0];
    expect(b.light).toBe(1);
    expect(b.events).toEqual([{ k: 'window', kind: 'light' }]);
    s.host.frame(0.1, 10_300);
    expect(s.snaps(2)[1].events).toEqual([]);
    expect(s.snaps(3)[1].events).toEqual([]);
  });

  it('sends only you before the first pose', () => {
    const s = setup();
    s.relay(2, hi);
    s.host.frame(0.1, 5000);
    const a = s.snaps(2)[0];
    expect(a.nAgents).toBe(0);
    expect(a.players).toEqual([]);
    expect(a.you?.uid).toBe(2);
  });

  it('left removes the guest and its votes', () => {
    const s = setup();
    s.relay(2, hi);
    s.relay(2, { t: 'vote', topic: 'warp:5', yes: true });
    expect(s.host.votes('warp:5')).toEqual({ yes: 1, no: 0, of: 2 });
    s.push({ t: 'left', id: 2 });
    expect(s.removed).toEqual([2]);
    expect(s.host.guestIds()).toEqual([]);
    expect(s.host.votes('warp:5')).toEqual({ yes: 0, no: 0, of: 1 });
    expect(s.host.roster().map((p) => p.id)).toEqual([1]);
  });

  it('drops an expired seat', () => {
    const s = setup();
    s.relay(2, hi);
    s.expiredNext.push(2);
    s.host.frame(0.1, 1000);
    expect(s.removed).toEqual([2]);
    expect(s.host.guestIds()).toEqual([]);
  });

  it('tallies votes and broadcasts changes', () => {
    const s = setup();
    s.relay(2, hi);
    s.relay(3, hi);
    s.relay(2, { t: 'vote', topic: 'warp:5', yes: true });
    s.host.castVote('warp:5', false);
    s.relay(3, { t: 'vote', topic: 'warp:5', yes: true });
    expect(s.host.votes('warp:5')).toEqual({ yes: 2, no: 1, of: 3 });
    const votes = s.sent.filter((m) => m.d.t === 'votes');
    expect(votes).toHaveLength(3);
    expect(votes[2]).toMatchObject({ to: null, d: { yes: 2, no: 1, of: 3 } });
    s.relay(3, { t: 'vote', topic: 'warp:5', yes: true }); // unchanged
    expect(s.sent.filter((m) => m.d.t === 'votes')).toHaveLength(3);
  });

  it('does not throw on malformed messages', () => {
    const s = setup();
    s.relay(2, hi);
    for (const d of [null, 5, 'x', [], {}, { t: 7 }, { t: 'pose' }, { t: 'pose', p: 'no' }, { t: 'act', id: 'a' }, { t: 'act', id: 1, a: 3 }, { t: 'vote', topic: 3 }, { t: 'vpose', v: null }]) {
      expect(() => s.relay(2, d)).not.toThrow();
    }
    expect(() => s.push({ t: 'host', hostId: 3 })).not.toThrow();
    expect(() => s.push(null)).not.toThrow();
    expect(() => s.relay(2, { t: 'pose', n: 1, at: 0, p: { x: 'a', z: NaN } })).not.toThrow();
  });

  it('caps the agent payload', () => {
    const s = setup();
    expect(NETCFG.maxAgents).toBeGreaterThan(0);
    s.relay(2, hi);
    s.relay(2, { t: 'pose', n: 1, at: 0, p: pose(0, 0) });
    s.host.frame(0.1, 1000);
    expect(JSON.stringify(s.snaps(2)[0]).length).toBeLessThan(64_000);
  });

  describe('E12 lights, warp and proposals', () => {
    const light = (id: string, wx: number, wz: number, untilTick = 2000) => ({ id, kind: 'brazier' as const, wx, wz, untilTick });

    it('a brazier placed by seat A reaches guest B within 400 m, not 2 km away', () => {
      const s = setup();
      for (const id of [2, 3]) s.relay(id, hi);
      s.relay(2, { t: 'pose', n: 1, at: 0, p: pose(0, 0) });
      s.relay(3, { t: 'pose', n: 1, at: 0, p: pose(2000, 0) });
      s.events.set(2, [{ k: 'light', ...light('brazier:100,0', 100, 0) }]);
      s.host.frame(0.1, 10_000);
      expect(s.snaps(2)[0].lights?.map((l) => l.id)).toEqual(['brazier:100,0']);
      expect(s.snaps(3)[0].lights).toBeUndefined();
      s.host.frame(0.1, 10_300);
      expect(s.snaps(2)[1].lights).toHaveLength(1);
    });

    it('addLight replaces the same id, expires by tick and is capped at 64', () => {
      const s = setup();
      s.relay(2, hi);
      s.relay(2, { t: 'pose', n: 1, at: 0, p: pose(0, 0) });
      s.host.addLight(light('a', 10, 0, 100));
      s.host.addLight(light('a', 20, 0, 100));
      s.host.frame(0.1, 10_000);
      expect(s.snaps(2)[0].lights).toMatchObject([{ id: 'a', wx: 20 }]);
      s.clock.tick = 100;
      s.host.frame(0.1, 10_300);
      expect(s.snaps(2)[1].lights).toBeUndefined();
      s.clock.tick = 0;
      for (let i = 0; i < 80; i++) s.host.addLight(light(`l${i}`, 1, 1, 500));
      s.host.frame(0.1, 10_600);
      expect(s.snaps(2)[2].lights).toHaveLength(64);
    });

    it('carries warp in snapshots only when it is not 1', () => {
      const s = setup();
      s.relay(2, hi);
      s.host.frame(0.1, 10_000);
      expect(s.snaps(2)[0].warp).toBeUndefined();
      s.host.setWarp(15);
      s.host.frame(0.1, 10_300);
      expect(s.snaps(2)[1].warp).toBe(15);
    });

    it('propose with no guests resolves true at once', async () => {
      const s = setup();
      expect(await s.host.propose('warp:5', 'Skip time?')).toBe(true);
    });

    it('propose resolves true when the guest says yes, false on no, false on timeout, false when the guest leaves', async () => {
      const s = setup();
      s.relay(2, hi);
      const p1 = s.host.propose('warp:5', 'Skip time?');
      expect(s.sent.filter((m) => m.d.t === 'votes').pop()?.d).toMatchObject({ topic: 'warp:5', label: 'Skip time?', open: true });
      s.relay(2, { t: 'vote', topic: 'warp:5', yes: true });
      expect(await p1).toBe(true);
      expect(s.sent.filter((m) => m.d.t === 'votes').pop()?.d).toMatchObject({ open: false });
      const p2 = s.host.propose('warp:15', 'More?');
      s.relay(2, { t: 'vote', topic: 'warp:15', yes: false });
      expect(await p2).toBe(false);
      vi.useFakeTimers();
      const p3 = s.host.propose('warp:40', 'Lots?', 1000);
      vi.advanceTimersByTime(1100);
      expect(await p3).toBe(false);
      const p4 = s.host.propose('warp:1', 'Again?', 1000);
      s.push({ t: 'left', id: 2 });
      expect(await p4).toBe(false);
      vi.useRealTimers();
    });
  });
});
