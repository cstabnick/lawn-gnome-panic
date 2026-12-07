import { describe, expect, it } from 'vitest';
import type { PrimaryWindow, Seat, SeatEnv, SeatParcel, SeatRuntime, SecondaryParts } from '../net/api';
import type { PoseWire } from '../net/protocol';
import { createInventory } from '../game/inventory';
import { createWindowManager } from './windows';
import { assignWindows, candidateBlocks, clusterPlayers, rectOf } from './windowsPlan';

const pt = (netId: number, wx: number, wz: number) => ({ netId, wx, wz });
const POSE: PoseWire = { x: 0, y: 0, z: 0, yaw: 0, vx: 0, vz: 0, speed: 0, stance: 0, veh: -1, loadKg: 0 };

describe('clusterPlayers', () => {
  it('links single-link chains', () => {
    const g = clusterPlayers([pt(1, 0, 0), pt(2, 1400, 0), pt(3, 2800, 0), pt(4, 9000, 0)], new Map(), 1500, 1800);
    expect(g.map((x) => x.members)).toEqual([[1, 2, 3], [4]]);
  });
  it('keeps a pair together inside the hysteresis band and splits new pairs', () => {
    const pts = [pt(1, 0, 0), pt(2, 1700, 0)];
    expect(clusterPlayers(pts, new Map(), 1500, 1800)).toHaveLength(2);
    expect(clusterPlayers(pts, new Map([[1, 7], [2, 7]]), 1500, 1800)).toHaveLength(1);
    expect(clusterPlayers([pt(1, 0, 0), pt(2, 1900, 0)], new Map([[1, 7], [2, 7]]), 1500, 1800)).toHaveLength(2);
  });
  it('keeps group ids stable and never reuses one', () => {
    const a = clusterPlayers([pt(1, 0, 0), pt(2, 5000, 0)], new Map(), 1500, 1800);
    const prev = new Map<number, number>();
    for (const g of a) for (const m of g.members) prev.set(m, g.id);
    const b = clusterPlayers([pt(1, 10, 0), pt(2, 5010, 0), pt(3, 9000, 0)], prev, 1500, 1800);
    expect(b.find((g) => g.members.includes(1))!.id).toBe(prev.get(1));
    expect(b.find((g) => g.members.includes(2))!.id).toBe(prev.get(2));
    expect(new Set(b.map((g) => g.id)).size).toBe(3);
  });
});

describe('candidateBlocks', () => {
  it('returns aligned blocks that hold the centroid and avoid others', () => {
    const c = candidateBlocks({ x: 6500, y: 5000 }, [rectOf(4096, 4096)], 32768);
    expect(c.length).toBeGreaterThan(0);
    for (const b of c) { expect(b.x % 1024).toBe(0); expect(b.y % 1024).toBe(0); expect(b.x).toBeGreaterThanOrEqual(6144); }
    expect(c[0]).toEqual({ x: 6144, y: 4096 });
  });
  it('is empty when blocked or at the world edge', () => {
    expect(candidateBlocks({ x: 6500, y: 5000 }, [rectOf(4096, 4096), rectOf(6144, 3072), rectOf(6144, 4096), rectOf(5120, 3072)], 32768)).toEqual([]);
    expect(candidateBlocks({ x: 100, y: 100 }, [], 1024)).toEqual([]);
  });
});

describe('assignWindows', () => {
  const base = { primary: rectOf(4096, 4096), secondaries: [], pending: [], cap: 4, worldTiles: 32768 };
  const g = (id: number, mx: number, mz: number) => ({ id, members: [id], cx: mx, cz: mz });
  it('primary group, new block, then light past the cap', () => {
    const d = assignWindows({ ...base, cap: 2, groups: [g(1, 10000, 10000), g(2, 13000, 10000), g(3, 40000, 40000)], primaryGroupId: 1 });
    expect(d.map((x) => x.kind)).toEqual(['primary', 'new', 'light']);
  });
  it('uses an existing secondary and waits for a pending one', () => {
    const sec = { id: 1, rect: rectOf(6144, 4096) };
    const d = assignWindows({ ...base, secondaries: [sec], groups: [g(2, 13000, 10000)], primaryGroupId: 1 });
    expect(d[0]).toEqual({ groupId: 2, kind: 'secondary', id: 1 });
    const p = assignWindows({ ...base, pending: [rectOf(6144, 4096)], groups: [g(2, 13000, 10000)], primaryGroupId: 1 });
    expect(p[0].kind).toBe('pending');
  });
  it('is light when no block is free', () => {
    const d = assignWindows({ ...base, groups: [g(2, 6000, 6000)], primary: rectOf(0, 0), worldTiles: 2048, primaryGroupId: 1 });
    expect(d[0].kind).toBe('light');
  });
});

// ---- manager with fakes
interface Fake extends SeatRuntime { log: string[]; removed: number[] }
function fakeSeats(): Fake {
  const map = new Map<number, Seat>();
  const log: string[] = [];
  const removed: number[] = [];
  const f: Fake = {
    log, removed,
    seats: () => map,
    addSeat(netId, name) { log.push('add:' + netId); const s = { netId, name, uid: -1, state: {} as never, inv: createInventory(), alive: false, lastPoseAt: 0 }; map.set(netId, s); return s; },
    removeSeat(netId) { log.push('remove:' + netId); removed.push(netId); map.delete(netId); },
    setPose: () => true, setVehicle: () => true,
    act: () => ({ ok: true, message: '' }),
    frame() {}, perSecond() {}, nearPlayers: () => [], onBite() {}, rebase() {},
    detach(netId) {
      const s = map.get(netId); if (!s) return null;
      log.push('detach:' + netId); map.delete(netId);
      return { netId, name: s.name, uid: s.uid, inv: s.inv, alive: s.alive, pose: POSE };
    },
    attach(p: SeatParcel) { log.push('attach:' + p.netId); const s = { netId: p.netId, name: p.name, uid: p.uid, state: {} as never, inv: p.inv, alive: p.alive, lastPoseAt: 0 }; map.set(p.netId, s); return s; },
    takeEvents: () => [], you: () => null, expired: () => [], dispose() {},
  };
  return f;
}
const fakeEnv = (win: { originX: number; originY: number }): SeatEnv => ({
  origin: () => ({ x: win.originX, y: win.originY }), tick: () => 0, boxes: () => [], lots: () => [],
  vehicles: { list: () => [] },
} as unknown as SeatEnv);
function fakeSession(id: number, win: { originX: number; originY: number }) {
  return { id, tickBase: 0, shared: { regions: 16 }, streamer: { window: win, onTicks() {} }, sim: { step() {}, readStats: () => ({ tick: 0 }) } } as never;
}

function setup(opts: { cap?: number } = {}) {
  const win = { originX: 4096, originY: 4096 };
  const seats = fakeSeats();
  const primary: PrimaryWindow = {
    session: fakeSession(0, win), seats, env: fakeEnv(win), nearSnaps: () => [], farSnaps: () => [],
  };
  let t = 100_000;
  const made: Array<{ x: number; y: number; parts: SecondaryParts; seats: Fake; disposed: boolean; resolve: () => void }> = [];
  let calls = 0;
  const mgr = createWindowManager({
    primary, cap: opts.cap, now: () => t,
    makeWindow: (x, y) => {
      calls++;
      const sw = { originX: x, originY: y };
      const s = fakeSeats();
      const rec = { x, y, seats: s, disposed: false } as (typeof made)[number];
      rec.parts = { session: fakeSession(made.length + 1, sw), env: fakeEnv(sw), seats: s, frame() {}, nearSnaps: () => [], farSnaps: () => [], dispose() { rec.disposed = true; } };
      made.push(rec);
      return new Promise<SecondaryParts>((res) => { rec.resolve = () => res(rec.parts); });
    },
  });
  return { mgr, win, seats, made, calls: () => calls, advance: (ms: number) => { t += ms; } };
}
const flush = async (): Promise<void> => { for (let i = 0; i < 5; i++) await Promise.resolve(); };

describe('window manager', () => {
  it('adds players to the primary and removes them', () => {
    const s = setup();
    s.mgr.addPlayer(2, 'Moss');
    expect(s.seats.log).toEqual(['add:2']);
    expect(s.mgr.windowOf(2)!.kind).toBe('primary');
    expect(s.mgr.windowOf(99)).toBeNull();
    s.mgr.removePlayer(2);
    expect(s.seats.removed).toEqual([2]);
    expect(s.mgr.windowOf(2)).toBeNull();
  });

  it('splits a walker into a new window once, attaches the parcel, then merges back', async () => {
    const s = setup();
    s.mgr.addPlayer(2, 'Moss');
    // local at tile (5100,5100) = metres 10200; guest far east, past the primary's right edge (tile 6144).
    s.mgr.setPlayers([{ netId: 1, wx: 10200, wz: 10200, local: true }, pt(2, 13000, 10200)]);
    expect(s.mgr.primaryFocus()).toBeNull();
    s.mgr.tick();
    expect(s.seats.log).toEqual(['add:2', 'detach:2']);
    expect(s.mgr.windowOf(2)!.kind).toBe('light');
    expect(s.mgr.windowOf(2)!.seats.act(2, { t: 'noop' } as never).message).toContain('hazy');
    s.mgr.tick(); // no second window for the same block
    expect(s.calls()).toBe(1);
    expect(s.made[0]).toMatchObject({ x: 6144, y: 4096 });
    s.made[0].resolve();
    await flush();
    expect(s.made[0].seats.log).toEqual(['attach:2']);
    expect(s.mgr.windowOf(2)!.kind).toBe('full');
    expect(s.mgr.windows().map((w) => w.kind)).toEqual(['primary', 'full']);
    expect(s.mgr.stats().map((x) => [x.kind, x.memMiB])).toEqual([['primary', 96], ['full', 96]]);

    // the guest comes within hysteresis range of the local player: same group, but too soon to merge.
    s.mgr.setPlayers([{ netId: 1, wx: 12000, wz: 10200, local: true }, pt(2, 13000, 10200)]);
    s.mgr.tick();
    expect(s.made[0].disposed).toBe(false);
    s.advance(11_000);
    s.mgr.tick();
    expect(s.made[0].disposed).toBe(true);
    expect(s.made[0].seats.log).toEqual(['attach:2', 'detach:2']);
    expect(s.mgr.windowOf(2)!.kind).toBe('light'); // the primary's rect does not hold him yet
    expect(s.mgr.primaryFocus()).toEqual({ x: Math.floor(12500 / 2), y: Math.floor(10200 / 2) });
    // the host's window follows the group; once its rect holds the guest he is attached.
    s.win.originX = 5120;
    s.mgr.tick();
    expect(s.seats.log.slice(-1)).toEqual(['attach:2']);
    expect(s.mgr.windowOf(2)!.kind).toBe('primary');
    expect(s.mgr.windows()).toHaveLength(1);
  });

  it('gives light windows past the cap', async () => {
    const s = setup({ cap: 1 });
    s.mgr.addPlayer(2, 'Moss');
    s.mgr.setPlayers([{ netId: 1, wx: 10200, wz: 10200, local: true }, pt(2, 13000, 10200)]);
    s.mgr.tick();
    await flush();
    expect(s.calls()).toBe(0);
    const v = s.mgr.windowOf(2)!;
    expect(v.kind).toBe('light');
    expect(v.seats.seats().has(2)).toBe(true);
    expect(v.vehiclesAround(0, 0, 100)).toEqual([]);
    expect(s.mgr.stats().find((x) => x.kind === 'light')).toMatchObject({ players: [2], memMiB: 0 });
    s.mgr.removePlayer(2);
    expect(s.mgr.windows()).toHaveLength(1);
  });

  it('closes a secondary whose rect the primary runs into', async () => {
    const s = setup();
    s.mgr.addPlayer(2, 'Moss');
    s.mgr.setPlayers([{ netId: 1, wx: 10200, wz: 10200, local: true }, pt(2, 13000, 10200)]);
    s.mgr.tick();
    s.made[0].resolve();
    await flush();
    s.win.originX = 5120; // primary now overlaps 6144..8192
    s.mgr.setPlayers([{ netId: 1, wx: 10200, wz: 10200, local: true }, pt(2, 13000, 10200)]);
    s.mgr.tick();
    expect(s.made[0].disposed).toBe(true);
    expect(s.mgr.windowOf(2)!.kind).toBe('primary'); // 6500 is inside 5120..7168
  });

  it('removes a player from the window they are in', async () => {
    const s = setup();
    s.mgr.addPlayer(2, 'Moss');
    s.mgr.setPlayers([{ netId: 1, wx: 10200, wz: 10200, local: true }, pt(2, 13000, 10200)]);
    s.mgr.tick();
    s.made[0].resolve();
    await flush();
    s.mgr.removePlayer(2);
    expect(s.made[0].seats.removed).toEqual([2]);
    s.mgr.dispose();
    expect(s.made[0].disposed).toBe(true);
  });
});
