// E11.2: several kernel windows over one shared chunk store. Slow (kernel + materialisation): long timeouts.
import { describe, expect, it } from 'vitest';
import { createSession, createWindowSession, type Session } from '../play/session';
import { deserializeChunkStore } from '../world/stream/store';
import { CHUNK, chunkIdOf } from '../world/stream/types';

const REGIONS = 4;
const SIDE = REGIONS * 2;
const TIMEOUT = 400_000;

async function relocateSettled(s: Session, cx: number, cy: number): Promise<string> {
  for (let i = 0; i < 200; i++) {
    const r = s.streamer.relocate(cx, cy);
    if (r !== 'waiting') return r;
    await new Promise((res) => setTimeout(res, 0));
  }
  throw new Error('relocate did not settle');
}

/** uid -> world position of the live agents inside chunk (cx, cy). */
function agentsIn(s: Session, cx: number, cy: number): Map<number, [number, number]> {
  const k = s.sim.stream, v = k.views, w = s.streamer.window;
  const out = new Map<number, [number, number]>();
  for (let i = 0; i < k.activeAgents; i++) {
    if (v.agKind[i] === 0) continue;
    const x = v.agX[i] + w.originX, y = v.agY[i] + w.originY;
    if (Math.floor(x / CHUNK) === cx && Math.floor(y / CHUNK) === cy) out.set(v.agUid[i] >>> 0, [x, y]);
  }
  return out;
}

function liveCount(s: Session): number {
  const k = s.sim.stream;
  let n = 0;
  for (let i = 0; i < k.activeAgents; i++) if (k.views.agKind[i] !== 0) n++;
  return n;
}

async function pair(): Promise<{ a: Session; b: Session; acx: number; acy: number }> {
  const a = await createSession(2024, 'peninsula', REGIONS);
  const b = await createWindowSession(a);
  return { a, b, acx: a.streamer.window.originX / CHUNK, acy: a.streamer.window.originY / CHUNK };
}

describe('multi-window streamer', () => {
  it('relocate: conflict on overlap, waiting then ok on a disjoint block', async () => {
    const { a, b, acx, acy } = await pair();
    expect(b.id).toBe(1);
    expect(b.streamer.residentChunks()).toEqual([]);
    expect(a.shared.registry.chunksOf(0)).toHaveLength(4);
    expect(b.streamer.relocate(Math.min(acx + 1, SIDE - 2), acy)).toBe('conflict');
    expect(b.streamer.relocate(-1, 0)).toBe('conflict');
    const bx = acx < 4 ? 4 : 0;
    const first = b.streamer.relocate(bx, acy);
    expect(['waiting', 'ok']).toContain(first);
    expect(await relocateSettled(b, bx, acy)).toBe('ok');
    expect(b.streamer.residentChunks()).toHaveLength(4);
    expect(b.shared.registry.ownerOf(chunkIdOf(bx, acy, REGIONS))).toBe(1);
    expect(a.shared.registry.ownerOf(chunkIdOf(acx, acy, REGIONS))).toBe(0);
    expect(b.sim.stream.activeAgents).toBeGreaterThanOrEqual(0);
  }, TIMEOUT);

  it('evictAll then relocate elsewhere keeps the same agents alive', async () => {
    const { a, b, acx, acy } = await pair();
    const before = agentsIn(a, acx, acy);
    expect(before.size).toBeGreaterThan(0);
    a.streamer.evictAll();
    expect(liveCount(a)).toBe(0);
    expect(a.streamer.residentChunks()).toEqual([]);
    expect(a.shared.registry.chunksOf(0)).toEqual([]);
    expect(a.streamer.update(0, 0)).toBe('idle');
    const bx = acx > 0 ? acx - 1 : 0; // the block still holds A's chunk (acx, acy)
    expect(await relocateSettled(b, bx, acy)).toBe('ok');
    const after = agentsIn(b, acx, acy);
    expect([...after.keys()].sort()).toEqual([...before.keys()].sort());
    for (const [uid, [x, y]] of before) {
      // The kernel import may nudge an agent standing on a blocked tile by about a tile.
      const p = after.get(uid)!;
      expect(Math.abs(p[0] - x)).toBeLessThan(2);
      expect(Math.abs(p[1] - y)).toBeLessThan(2);
    }
  }, TIMEOUT);

  it('update refuses to shift into another window', async () => {
    const { a, b, acx, acy } = await pair();
    const east = acx + 3 <= SIDE - 1;
    const bx = east ? acx + 2 : acx - 2;
    expect(await relocateSettled(b, bx, acy)).toBe('ok');
    const w = a.streamer.window;
    const ox = w.originX, oy = w.originY;
    const camX = east ? ox + 1700 : ox + 100;
    expect(a.streamer.update(camX, oy + 1024)).toBe('idle');
    expect(w.originX).toBe(ox);
    expect(w.originY).toBe(oy);
  }, TIMEOUT);

  it('snapshotToStore leaves the live world alone and the serialized store restores it', async () => {
    const { a, acx, acy } = await pair();
    const k = a.sim.stream;
    const snap = (): Map<number, [number, number]> => {
      const out = new Map<number, [number, number]>();
      for (let i = 0; i < k.activeAgents; i++) if (k.views.agKind[i] !== 0) out.set(k.views.agUid[i] >>> 0, [k.views.agX[i], k.views.agY[i]]);
      return out;
    };
    const before = snap();
    const chunkBefore = agentsIn(a, acx + 1, acy);
    expect(chunkBefore.size).toBeGreaterThan(0);
    a.streamer.snapshotToStore();
    const after = snap();
    expect(after.size).toBe(before.size);
    for (const [uid, [x, y]] of before) {
      const p = after.get(uid)!;
      expect(p).toBeDefined();
      expect(Math.abs(p[0] - x)).toBeLessThan(1);
      expect(Math.abs(p[1] - y)).toBeLessThan(1);
    }
    expect(a.streamer.residentChunks()).toHaveLength(4);
    expect(a.shared.registry.chunksOf(0)).toHaveLength(4);
    const bytes = a.shared.store.serialize();
    expect(() => deserializeChunkStore(bytes, a.sim.openWorld!.world, a.sim.density)).not.toThrow();

    const c = await createSession(2024, 'peninsula', REGIONS, { storeBytes: bytes, tickBase: 99 });
    expect(c.sim.readStats().tick).toBe(99); // E12: the kernel clock is the world tick
    expect(c.tickBase).toBe(0);
    expect(c.streamer.residentChunks()).toEqual([]);
    expect(liveCount(c)).toBe(0);
    expect(await relocateSettled(c, acx, acy)).toBe('ok');
    const restored = agentsIn(c, acx + 1, acy);
    expect([...restored.keys()].sort()).toEqual([...chunkBefore.keys()].sort());
  }, TIMEOUT);

  it('only the sweep owner changes far summaries', async () => {
    const { a, b } = await pair();
    const store = a.shared.store;
    const all = (): string => {
      const out: unknown[] = [];
      for (let id = 0; id < SIDE * SIDE; id++) out.push(store.summary(id));
      return JSON.stringify(out);
    };
    const start = all();
    for (const t of [64, 128, 192]) b.streamer.onTicks(t);
    expect(all()).toBe(start);
    for (const t of [64, 128, 192]) a.streamer.onTicks(t);
    expect(all()).not.toBe(start);
  }, TIMEOUT);
});
