import { beforeAll, describe, expect, it } from 'vitest';
import { createSim, DEFAULT_PARAMS, type DeadGridSim } from '../sim/bridge';
import { shapeInfo } from '../world/shape';
import { WindowStreamer } from '../sim/streamer';
import { createChunkSource } from '../world/stream/chunkSource';
import { createChunkStore } from '../world/stream/store';
import { T } from '../world/tiles';
import {
  freshSpawnTile, gnomeName, spawnAnchor, kilnSpawnAvailable, listTakeOverCandidates, spawnAtKiln, spawnFresh, takeOver,
  type SpawnContext,
} from './spawn';

const SEED = 1337;
const WINDOW = 2048;
let sim: DeadGridSim;
let ctx: SpawnContext;
let streamer: WindowStreamer;

function makeCtx(): SpawnContext {
  const ow = sim.openWorld!;
  return {
    views: sim.stream.views, kernel: sim.stream, world: ow.world,
    originX: streamer.window.originX, originY: streamer.window.originY,
    activeAgents: sim.stream.activeAgents, tick: sim.readStats().tick,
  };
}

function nearestEdge(tx: number, ty: number): number {
  const wx = tx + ctx.originX, wy = ty + ctx.originY;
  let best = Infinity;
  for (const n of ctx.world.nodes) best = Math.min(best, Math.hypot(wx - n.x, wy - n.y) - n.radius);
  return best;
}

beforeAll(async () => {
  const params = { ...DEFAULT_PARAMS, worldMode: 'open' as const, worldRegions: 8, worldShape: 'fenced-basin' as const };
  sim = await createSim(SEED, params);
  const ow = sim.openWorld!;
  const start = shapeInfo(ow.world.spec)!.start;
  const rx = Math.min(7, Math.max(0, Math.floor(start.x / 2048)));
  const ry = Math.min(7, Math.max(0, Math.floor(start.y / 2048)));
  if (rx !== ow.rx || ry !== ow.ry) sim.reset(SEED, { ...params, regionX: rx, regionY: ry });
  const w = sim.openWorld!.world;
  streamer = new WindowStreamer({ sim, world: w, source: createChunkSource(w.spec), store: createChunkStore(w, sim.density), density: sim.density });
  // The start lies far from any settlement: centre the window on the nearest one, as the host will.
  const anchor = spawnAnchor(sim.openWorld!.world, start)!;
  for (let i = 0; i < 600; i++) {
    const r = streamer.update(anchor.x, anchor.y);
    const l = anchor.x - streamer.window.originX, m = anchor.y - streamer.window.originY;
    if ((r === 'shifted' || r === 'idle') && l >= 512 && l < 1536 && m >= 512 && m < 1536) break;
    await new Promise((res) => setTimeout(res, 50));
  }
  ctx = makeCtx();
}, 120_000);

describe('spawn', () => {
  it('names are deterministic two-word names', () => {
    expect(gnomeName(42)).toBe(gnomeName(42));
    expect(gnomeName(42).split(' ')).toHaveLength(2);
  });

  it('fresh spawn tiles are passable, in the middle half and ordered by difficulty', () => {
    const dist: Record<string, number> = {};
    for (const d of ['easy', 'normal', 'hard'] as const) {
      const t = freshSpawnTile(ctx, d, 0);
      expect(t, d).not.toBeNull();
      const { tileX, tileY } = t!;
      expect(tileX).toBeGreaterThanOrEqual(512);
      expect(tileX).toBeLessThan(1536);
      expect(tileY).toBeGreaterThanOrEqual(512);
      expect(tileY).toBeLessThan(1536);
      const tile = ctx.views.tile[tileY * WINDOW + tileX];
      expect([T.WATER, T.BUILDING, T.TREE, T.WALL, T.FENCE, T.MOUNTAIN]).not.toContain(tile);
      dist[d] = nearestEdge(tileX, tileY);
    }
    console.log('spawn distances to settlement edge (tiles):', dist);
    expect(dist.easy).toBeGreaterThanOrEqual(-8);
    expect(dist.easy).toBeLessThanOrEqual(6);
    expect(dist.easy).toBeLessThan(dist.normal);
    expect(dist.normal).toBeLessThan(dist.hard);
    expect(dist.hard).toBeGreaterThanOrEqual(150);
  });

  it('salt varies the pick', () => {
    const picks = new Set<string>();
    for (let s = 0; s < 6; s++) {
      const t = freshSpawnTile(ctx, 'easy', s)!;
      picks.add(`${t.tileX},${t.tileY}`);
    }
    expect(picks.size).toBeGreaterThan(1);
    const ds = [0, 1, 2, 3, 4, 5].map((i) => { const t = freshSpawnTile(ctx, 'easy', i)!; return nearestEdge(t.tileX, t.tileY); });
    console.log('easy distances by salt:', ds.map((d) => d.toFixed(1)).join(' '));
  });

  it('spawnFresh makes a human with a new uid and takeOver binds it', () => {
    const t = freshSpawnTile(ctx, 'easy', 0)!;
    const before = sim.stream.getUidCounter();
    const uid = spawnFresh(ctx, t.tileX, t.tileY, 'easy');
    expect(uid).toBe(before);
    const v = sim.stream.views;
    const slot = v.agUid.indexOf(uid);
    expect(slot).toBeGreaterThanOrEqual(0);
    expect(v.agKind[slot]).toBe(1);
    expect(v.folk[slot]).toBe(0);
    expect(v.agInvFood[slot]).toBe(2);
    expect(Math.floor(v.agX[slot])).toBeGreaterThan(0);
    expect(v.ctrl[slot]).toBe(0);
    takeOver(v, uid);
    expect(v.ctrl[slot]).toBe(2);
    expect(() => takeOver(v, uid)).toThrow();
  });

  it('candidates skip goblins and the player, nearest first; takeOver throws on a goblin', () => {
    const c2 = makeCtx();
    const v = c2.views;
    // Make one living human a goblin to prove exclusion.
    let goblin = -1;
    for (let i = 0; i < c2.activeAgents; i++) {
      if (v.agKind[i] === 1 && v.agHp[i] > 0 && v.ctrl[i] === 0) { v.folk[i] = 1; goblin = v.agUid[i]; break; }
    }
    expect(goblin).toBeGreaterThan(0);
    const t = freshSpawnTile(c2, 'easy', 0)!;
    const list = listTakeOverCandidates(c2, t.tileX, t.tileY, 12);
    expect(list.length).toBeGreaterThan(0);
    expect(list.length).toBeLessThanOrEqual(12);
    expect(list.some((c) => c.uid === goblin)).toBe(false);
    for (let i = 1; i < list.length; i++) expect(list[i].distM).toBeGreaterThanOrEqual(list[i - 1].distM);
    expect(() => takeOver(v, goblin)).toThrow();
    const pick = list[0];
    takeOver(v, pick.uid);
    expect(listTakeOverCandidates(c2, t.tileX, t.tileY, 500).some((c) => c.uid === pick.uid)).toBe(false);
  });

  it('kiln spawn is unavailable for a faction that owns none', () => {
    expect(kilnSpawnAvailable(ctx, 31)).toBe(false);
    expect(spawnAtKiln(ctx, 31, 'easy')).toBe(-1);
  });
});
