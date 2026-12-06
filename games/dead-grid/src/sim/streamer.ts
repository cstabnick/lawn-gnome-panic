// WindowStreamer (E6b): slides the 2048x2048 kernel window over the world in 1024-tile strips.
// Leaving chunks are saved as planes + delta + agent records; incoming chunks are rebuilt from the
// baseline, the delta, the warm records (or synthesized from summary counts). Between ticks only.
import type { MacroWorld, Lot, RegionTiles } from '../world/types';
import { materializeChunk } from '../world/materialize';
import { mixSeed } from '../world/rng';
import { applyDeltaLoot, applyDeltaTiles, encodeDelta } from '../world/stream/delta';
import { awakeChunks, sweepDue, sweepSummaries } from '../world/stream/summary';
import {
  CHUNK, WINDOW, SWEEP_TICKS, chunkIdOf,
  type ChunkDelta, type ChunkId, type ChunkPlanes, type ChunkSource, type ChunkStore,
  type PopulationDensity, type StreamCommand, type StreamStats, type WindowState, type WindowView,
} from '../world/stream/types';
import type { DeadGridSim } from './bridge';
import type { StreamKernel, KernelViews } from './kernelStream';
import { createLedger, freezeStrip, reattachAllegiances, restoreStrip, type FactionLedger } from './streamFactions';
import { emigrate, immigrate, synthesizeRecords, type SynthCounts } from './streamBand';

const CELLS = CHUNK * CHUNK;
const AGENT_BYTES = 56;
const MAX_LOG = 4096;
const NEAR = 256;
const HI = (WINDOW * 3) / 4; // window-local: camera past this pushes the window forward (1536)
const LO = WINDOW / 4; // window-local: camera before this pulls it back (512)

interface Rect { x0: number; y0: number; x1: number; y1: number }
interface ChunkPos { cx: number; cy: number }

function newPlanes(): ChunkPlanes {
  return {
    tile: new Uint8Array(CELLS), roadCond: new Uint8Array(CELLS),
    lootFood: new Uint8Array(CELLS), lootWater: new Uint8Array(CELLS), lootGear: new Uint8Array(CELLS),
    claim: new Uint8Array(CELLS),
  };
}

/** Copies a 1024x1024 window rect out of a 2048-wide kernel plane (row by row). */
function getRows(plane: Uint8Array, ox: number, oy: number): Uint8Array {
  const out = new Uint8Array(CELLS);
  for (let r = 0; r < CHUNK; r++) {
    const s = (oy + r) * WINDOW + ox;
    out.set(plane.subarray(s, s + CHUNK), r * CHUNK);
  }
  return out;
}

/** Writes a chunk-local 1024x1024 plane into a 2048-wide kernel plane at a window-local origin. */
function putRows(plane: Uint8Array, src: Uint8Array, ox: number, oy: number): void {
  for (let r = 0; r < CHUNK; r++) {
    const d = (oy + r) * WINDOW + ox;
    plane.set(src.subarray(r * CHUNK, (r + 1) * CHUNK), d);
  }
}

function zeroRows(plane: Uint8Array, ox: number, oy: number): void {
  for (let r = 0; r < CHUNK; r++) {
    const d = (oy + r) * WINDOW + ox;
    plane.fill(0, d, d + CHUNK);
  }
}

function planesOf(v: KernelViews, rect: Rect): ChunkPlanes {
  const ox = rect.x0, oy = rect.y0;
  return {
    tile: getRows(v.tile, ox, oy),
    roadCond: getRows(v.roadCond, ox, oy),
    lootFood: getRows(v.lootFood, ox, oy),
    lootWater: getRows(v.lootWater, ox, oy),
    lootGear: getRows(v.lootGear, ox, oy),
    claim: getRows(v.claim, ox, oy),
  };
}

export class WindowStreamer {
  private readonly sim: DeadGridSim;
  private readonly world: MacroWorld;
  private readonly source: ChunkSource;
  private readonly store: ChunkStore;
  private readonly density: PopulationDensity;
  private readonly regions: number;
  private readonly worldSize: number;
  private readonly seed: number;
  private readonly win: WindowState;
  private readonly ledger: FactionLedger = createLedger();
  private readonly warmIds = new Set<ChunkId>();
  private readonly log: StreamCommand[] = [];
  private shifts = 0;
  private epoch = 0;
  private lastTick = 0;
  private pending = false;

  constructor(deps: { sim: DeadGridSim; world: MacroWorld; source: ChunkSource; store: ChunkStore; density: PopulationDensity }) {
    this.sim = deps.sim;
    this.world = deps.world;
    this.source = deps.source;
    this.store = deps.store;
    this.density = deps.density;
    const ow = deps.sim.openWorld;
    if (ow === null) throw new Error('WindowStreamer needs an open world');
    this.win = ow.window;
    this.regions = deps.world.spec.regions;
    this.worldSize = this.regions * WINDOW;
    this.seed = deps.world.spec.seed;
    this.lastTick = deps.sim.readStats().tick;
    this.ledger.sync(deps.sim.stream);
    // Resident chunks keep their agents in the kernel, so their summaries count zero.
    for (const p of this.windowChunks()) {
      const s = this.store.summary(chunkIdOf(p.cx, p.cy, this.regions));
      s.humans = 0; s.zombies = 0; s.infected = 0; s.deer = 0; s.wolves = 0; s.boars = 0;
      this.store.setSummary(s);
    }
    deps.sim.onCommand = (kind, args) => this.record(kind, args);
  }

  update(camWx: number, camWy: number): 'idle' | 'prefetch' | 'waiting' | 'shifted' {
    const ox = this.win.originX, oy = this.win.originY;
    const lx = camWx - ox, ly = camWy - oy;
    let dx = 0, dy = 0;
    if (lx >= HI && ox + WINDOW < this.worldSize) dx = CHUNK;
    else if (lx < LO && ox > 0) dx = -CHUNK;
    else if (ly >= HI && oy + WINDOW < this.worldSize) dy = CHUNK;
    else if (ly < LO && oy > 0) dy = -CHUNK;

    if (dx !== 0 || dy !== 0) {
      const incoming = this.incomingChunks(dx, dy);
      const missing = incoming.filter((p) => this.source.peek(p.cx, p.cy) === null);
      if (missing.length > 0) {
        for (const p of missing) this.source.prefetch(p.cx, p.cy);
        this.pending = true;
        return 'waiting';
      }
      this.pending = false;
      this.shift(dx, dy);
      return 'shifted';
    }

    this.pending = false;
    const near = this.nearStrip(lx, ly);
    if (near !== null) {
      for (const p of near) if (this.source.peek(p.cx, p.cy) === null) this.source.prefetch(p.cx, p.cy);
      return 'prefetch';
    }
    return 'idle';
  }

  onTicks(tick: number): void {
    this.lastTick = tick;
    if (tick % SWEEP_TICKS !== 0) return;
    const k = this.sim.stream;
    this.ledger.sync(k);
    sweepSummaries(this.store, this.world, tick, sweepDue(this.regions, this.win, tick, this.warmIds));
    emigrate(k, this.store, this.regions, this.win, tick);
    immigrate(k, this.store, this.regions, this.win, tick, this.seed);
  }

  get window(): WindowState {
    return this.win;
  }

  windowView(): WindowView {
    const lots: Lot[] = [];
    for (const p of this.windowChunks()) {
      const t = this.source.peek(p.cx, p.cy);
      if (t === null) continue;
      const offX = p.cx * CHUNK - this.win.originX;
      const offY = p.cy * CHUNK - this.win.originY;
      for (const lot of t.lots) {
        const x = offX + lot.x, y = offY + lot.y;
        if (x < 0 || y < 0 || x >= WINDOW || y >= WINDOW) continue;
        lots.push({ ...lot, x, y });
      }
    }
    return { originX: this.win.originX, originY: this.win.originY, worldSize: this.worldSize, lots };
  }

  stats(): StreamStats {
    const resident = new Set<ChunkId>(this.windowChunks().map((p) => chunkIdOf(p.cx, p.cy, this.regions)));
    let farHumans = 0, farZombies = 0, farAnimals = 0;
    // Warm chunks keep their records outside the summary (summary counts are 0), so they are not summed here.
    for (const id of this.store.touchedIds()) {
      if (resident.has(id) || this.warmIds.has(id)) continue;
      const s = this.store.summary(id);
      farHumans += s.humans;
      farZombies += s.zombies;
      farAnimals += s.deer + s.wolves + s.boars;
    }
    return {
      originX: this.win.originX,
      originY: this.win.originY,
      shifts: this.shifts,
      pending: this.pending,
      storeBytes: this.store.bytes(),
      touchedChunks: this.store.touchedIds().length,
      warmChunks: this.warmIds.size,
      awakeChunks: awakeChunks(this.store, this.regions, this.win).length,
      farHumans,
      farZombies,
      farAnimals,
    };
  }

  commandLog(): readonly StreamCommand[] {
    return this.log;
  }

  // ---- internals ----

  private windowChunks(): ChunkPos[] {
    const cx0 = this.win.originX / CHUNK, cy0 = this.win.originY / CHUNK;
    return [{ cx: cx0, cy: cy0 }, { cx: cx0 + 1, cy: cy0 }, { cx: cx0, cy: cy0 + 1 }, { cx: cx0 + 1, cy: cy0 + 1 }];
  }

  /** The two chunks of the strip that a shift brings in (world chunk coordinates). */
  private incomingChunks(dx: number, dy: number): ChunkPos[] {
    const cx0 = this.win.originX / CHUNK, cy0 = this.win.originY / CHUNK;
    if (dx === CHUNK) return [{ cx: cx0 + 2, cy: cy0 }, { cx: cx0 + 2, cy: cy0 + 1 }];
    if (dx === -CHUNK) return [{ cx: cx0 - 1, cy: cy0 }, { cx: cx0 - 1, cy: cy0 + 1 }];
    if (dy === CHUNK) return [{ cx: cx0, cy: cy0 + 2 }, { cx: cx0 + 1, cy: cy0 + 2 }];
    return [{ cx: cx0, cy: cy0 - 1 }, { cx: cx0 + 1, cy: cy0 - 1 }];
  }

  private nearStrip(lx: number, ly: number): ChunkPos[] | null {
    const ox = this.win.originX, oy = this.win.originY;
    if (lx >= HI - NEAR && lx < HI && ox + WINDOW < this.worldSize) return this.incomingChunks(CHUNK, 0);
    if (lx >= LO && lx < LO + NEAR && ox > 0) return this.incomingChunks(-CHUNK, 0);
    if (ly >= HI - NEAR && ly < HI && oy + WINDOW < this.worldSize) return this.incomingChunks(0, CHUNK);
    if (ly >= LO && ly < LO + NEAR && oy > 0) return this.incomingChunks(0, -CHUNK);
    return null;
  }

  private baseOf(cx: number, cy: number): RegionTiles {
    return this.source.peek(cx, cy) ?? materializeChunk(this.world, cx, cy);
  }

  private record(kind: string, args: number[]): void {
    const a = args.slice();
    const ox = this.win.originX, oy = this.win.originY;
    if (a.length >= 2) {
      a[0] = a[0] + ox;
      a[1] = a[1] + oy;
    }
    const cx = a.length >= 2 ? Math.floor(a[0] / CHUNK) : ox / CHUNK;
    const cy = a.length >= 2 ? Math.floor(a[1] / CHUNK) : oy / CHUNK;
    this.log.push({ tick: this.lastTick, chunk: chunkIdOf(cx, cy, this.regions), kind, args: a });
    if (this.log.length > MAX_LOG) this.log.splice(0, this.log.length - MAX_LOG);
  }

  private shift(dx: number, dy: number): void {
    const k = this.sim.stream;
    const rng = k.getRngState();
    const incoming = this.incomingChunks(dx, dy).sort(
      (a, b) => chunkIdOf(a.cx, a.cy, this.regions) - chunkIdOf(b.cx, b.cy, this.regions),
    );

    // 1. Evict the leaving strip (ascending chunk id).
    const leaving = this.leavingChunks(dx, dy).sort(
      (a, b) => chunkIdOf(a.p.cx, a.p.cy, this.regions) - chunkIdOf(b.p.cx, b.p.cy, this.regions),
    );
    for (const { p, rect } of leaving) this.evict(p.cx, p.cy, rect);

    // 2. Slide the kernel window.
    k.shiftWindow(dx, dy);
    this.win.originX += dx;
    this.win.originY += dy;
    this.shifts++;
    this.ledger.sync(k);

    // 3. Admit the incoming strip (ascending chunk id).
    for (const p of incoming) this.admit(p.cx, p.cy);
    reattachAllegiances(k, this.ledger, this.store);

    // 4. The shift never draws from the kernel's global RNG; restore it anyway.
    k.setRngState(rng);
  }

  private leavingChunks(dx: number, dy: number): Array<{ p: ChunkPos; rect: Rect }> {
    const cx0 = this.win.originX / CHUNK, cy0 = this.win.originY / CHUNK;
    const out: Array<{ p: ChunkPos; rect: Rect }> = [];
    if (dx !== 0) {
      const col = dx > 0 ? 0 : CHUNK;
      for (let r = 0; r < 2; r++) {
        out.push({
          p: { cx: dx > 0 ? cx0 : cx0 + 1, cy: cy0 + r },
          rect: { x0: col, y0: r * CHUNK, x1: col + CHUNK, y1: r * CHUNK + CHUNK },
        });
      }
    } else {
      const row = dy > 0 ? 0 : CHUNK;
      for (let c = 0; c < 2; c++) {
        out.push({
          p: { cx: cx0 + c, cy: dy > 0 ? cy0 : cy0 + 1 },
          rect: { x0: c * CHUNK, y0: row, x1: c * CHUNK + CHUNK, y1: row + CHUNK },
        });
      }
    }
    return out;
  }

  private evict(cx: number, cy: number, rect: Rect): void {
    const k = this.sim.stream;
    const id = chunkIdOf(cx, cy, this.regions);
    // (a) planes first, before anything is exported.
    const planes = planesOf(k.views, rect);
    // (b) bases and factions of the strip chunk.
    const { bases, factions } = freezeStrip(k, this.ledger, this.store, rect);
    // (c) agent records; allegiances are taken out of the records, the warm copy keeps them as solo agents.
    const recs = k.exportAgents(rect.x0, rect.y0, rect.x1, rect.y1);
    this.detachAllegiances(recs);
    this.store.putWarm(id, recs);
    this.warmIds.add(id);
    // (d) delta against the baseline.
    const base = this.baseOf(cx, cy);
    const delta: ChunkDelta = encodeDelta(base, planes, {
      id,
      tick: this.lastTick,
      slotToWid: (slot) => this.ledger.slotToWid(slot),
      bases,
      factions,
    });
    this.store.putDelta(delta);
    // (e) mark the summary touched.
    this.store.setSummary(this.store.summary(id));
  }

  private detachAllegiances(recs: Uint8Array): void {
    const dv = new DataView(recs.buffer, recs.byteOffset, recs.byteLength);
    const n = Math.floor(recs.length / AGENT_BYTES);
    for (let i = 0; i < n; i++) {
      const off = i * AGENT_BYTES;
      if (recs[off + 44] !== 2) continue;
      const uid = dv.getUint32(off, true);
      const group = dv.getUint16(off + 24, true);
      const wid = this.ledger.slotToWid(group);
      if (wid >= 0) this.store.putAllegiance(uid, wid);
      dv.setUint16(off + 24, 0xffff, true);
      recs[off + 44] = 0;
    }
  }

  private admit(cx: number, cy: number): void {
    const k = this.sim.stream;
    const id = chunkIdOf(cx, cy, this.regions);
    const base = this.baseOf(cx, cy);
    const ox = cx * CHUNK - this.win.originX;
    const oy = cy * CHUNK - this.win.originY;
    const v = k.views;

    // Baseline rows.
    putRows(v.tile, base.tile, ox, oy);
    putRows(v.elevation, base.elevation, ox, oy);
    putRows(v.waterDepth, base.water, ox, oy);
    putRows(v.roadCond, base.roadCond, ox, oy);

    // Delta tiles, roads and claims over the baseline.
    const delta = this.store.delta(id);
    if (delta !== null) {
      const scratch = newPlanes();
      applyDeltaTiles(base, delta, scratch, (wid) => this.ledger.widToSlot(wid));
      putRows(v.tile, scratch.tile, ox, oy);
      putRows(v.roadCond, scratch.roadCond, ox, oy);
      putRows(v.claim, scratch.claim, ox, oy);
    } else {
      zeroRows(v.claim, ox, oy);
    }

    // Loot: seeded, then scaled down by the delta.
    k.seedLootRect(ox, oy, CHUNK, CHUNK, mixSeed(this.seed, id));
    if (delta !== null) {
      const seeded = {
        lootFood: getRows(v.lootFood, ox, oy),
        lootWater: getRows(v.lootWater, ox, oy),
        lootGear: getRows(v.lootGear, ox, oy),
      };
      applyDeltaLoot(seeded, delta);
      putRows(v.lootFood, seeded.lootFood, ox, oy);
      putRows(v.lootWater, seeded.lootWater, ox, oy);
      putRows(v.lootGear, seeded.lootGear, ox, oy);
    }

    // Agents: warm records, or synthesized from the summary counts (which then move into the kernel).
    let recs = this.store.takeWarm(id);
    if (recs !== null) {
      this.warmIds.delete(id);
    } else {
      const s = this.store.summary(id);
      const counts: SynthCounts = {
        humans: s.humans, zombies: s.zombies, infected: s.infected, deer: s.deer, wolves: s.wolves, boars: s.boars,
      };
      recs = synthesizeRecords(k, counts, 0, 0, CHUNK, CHUNK, this.seed, id, this.epoch++);
      s.humans = 0; s.zombies = 0; s.infected = 0; s.deer = 0; s.wolves = 0; s.boars = 0;
      this.store.setSummary(s);
    }
    k.importAgents(recs, ox, oy);
    restoreStrip(k, this.ledger, this.store, delta, ox, oy);
  }
}
