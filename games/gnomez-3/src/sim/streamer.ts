// WindowStreamer (E6b): slides the 2048x2048 kernel window over the world in 1024-tile strips.
// Leaving chunks are saved as planes + delta + agent records; incoming chunks are rebuilt from the
// baseline, the delta, the warm records (or synthesized from summary counts). Between ticks only.
import type { MacroWorld, Lot, RegionTiles } from '../world/types';
import { materializeChunk } from '../world/materialize';
import { mixSeed } from '../world/rng';
import { applyDeltaLoot, applyDeltaTiles } from '../world/stream/delta';
import { runEncodeJob, type EncodeJob } from '../world/stream/encodeJob';
import { DeltaEncoder } from './deltaEncoder';
import { awakeChunks, goblinShare, sweepDue, sweepSummaries } from '../world/stream/summary';
import { VISIT_PATTERN, visitBlocks, type VisitBand } from '../world/stream/visitTiers';
import {
  CHUNK, WINDOW, SWEEP_TICKS, chunkIdOf, chunkXY, chunksPerSide,
  type ChunkDelta, type ChunkId, type ChunkPlanes, type ChunkSource, type ChunkStore,
  type PopulationDensity, type StreamCommand, type StreamStats, type WindowState, type WindowView,
} from '../world/stream/types';
import type { DeadGridSim } from './bridge';
import type { SharedWorld } from './sharedWorld';
import type { StreamKernel, KernelViews } from './kernelStream';
import { ensureSiteBase, installSiteDefs } from '../sites/siteState';
import { createLedger, freezeStrip, reattachAllegiances, restoreStrip, type FactionLedger } from './streamFactions';
import { applyCtrl, emigrate, immigrate, snapshotCtrl, synthesizeRecords, type SynthCounts } from './streamBand';

const CELLS = CHUNK * CHUNK;
const AGENT_BYTES = 64;
const MAX_LOG = 4096;
const NEAR = 256;
const VISIT_TICKS = 8; // full tile sim ticks per visit to a chunk block outside the camera window
const VISIT_EVERY = 4; // one visit slot per this many sweeps; the band for each slot comes from VISIT_PATTERN
const VISIT_TRIES = 6; // blocks tried per visit slot before giving up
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
  private readonly ledger: FactionLedger;
  private readonly warmIds: Set<ChunkId>;
  private readonly shared: SharedWorld | undefined;
  private readonly id: number;
  private parked: boolean;
  private readonly log: StreamCommand[] = [];
  private shifts = 0;
  private visits = 0;
  private visiting = false;
  private pendingEncodes: Promise<void>[] = [];
  private readonly encoder = new DeltaEncoder();
  private lastSweepIdx = -1;
  private visitSlot = 0;
  private readonly bandCursor: Record<VisitBand, number> = { near: 0, mid: 0, far: 0 };
  private pendingVisit: { cx: number; cy: number } | null = null;
  private epoch = 0;
  private lastTick = 0;
  private pending = false;
  private visitsEnabled = true;
  private warnedCtrlShift = false;

  constructor(deps: {
    sim: DeadGridSim; world: MacroWorld; source: ChunkSource; store: ChunkStore; density: PopulationDensity;
    shared?: SharedWorld; id?: number; parked?: boolean;
  }) {
    this.shared = deps.shared;
    this.ledger = createLedger(deps.shared?.widCounter);
    this.id = deps.id ?? 0;
    this.parked = deps.parked === true;
    this.warmIds = deps.shared?.warm ?? new Set<ChunkId>();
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
    installSiteDefs(deps.sim.stream);
    if (!this.parked) {
      if (this.shared !== undefined && !this.shared.registry.claim(this.id, this.windowChunks().map((p) => chunkIdOf(p.cx, p.cy, this.regions)))) {
        throw new Error('WindowStreamer: the start window overlaps chunks resident in another window');
      }
      for (const p of this.windowChunks()) this.ensureSites(p.cx, p.cy);
      this.ledger.sync(deps.sim.stream);
      // Resident chunks keep their agents in the kernel, so their summaries count zero.
      for (const p of this.windowChunks()) {
        const s = this.store.summary(chunkIdOf(p.cx, p.cy, this.regions));
        s.humans = 0; s.zombies = 0; s.infected = 0; s.deer = 0; s.wolves = 0; s.boars = 0;
        this.store.setSummary(s);
      }
    }
    deps.sim.onCommand = (kind, args) => this.record(kind, args);
  }

  update(camWx: number, camWy: number): 'idle' | 'prefetch' | 'waiting' | 'shifted' {
    if (this.parked) return 'idle';
    if (this.visiting) return 'waiting';
    const ox = this.win.originX, oy = this.win.originY;
    const lx = camWx - ox, ly = camWy - oy;
    let dx = 0, dy = 0;
    if (lx >= HI && ox + WINDOW < this.worldSize) dx = CHUNK;
    else if (lx < LO && ox > 0) dx = -CHUNK;
    else if (ly >= HI && oy + WINDOW < this.worldSize) dy = CHUNK;
    else if (ly < LO && oy > 0) dy = -CHUNK;

    if (dx !== 0 || dy !== 0) {
      // A control-byte agent (player, near tier) must never leave the window: refuse the shift. Play mode moves the window.
      if (this.ctrlLeaving(dx, dy)) {
        if (!this.warnedCtrlShift) {
          console.warn('WindowStreamer: shift refused, a controlled agent would leave the window');
          this.warnedCtrlShift = true;
        }
        this.pending = false;
        return 'idle';
      }
      const incoming = this.incomingChunks(dx, dy);
      if (incoming.some((p) => this.foreign(chunkIdOf(p.cx, p.cy, this.regions)))) {
        this.pending = false;
        return 'idle'; // another window holds those chunks
      }
      const missing = incoming.filter((p) => this.source.peek(p.cx, p.cy) === null);
      if (missing.length > 0) {
        for (const p of missing) this.source.prefetch(p.cx, p.cy);
        this.pending = true;
        return 'waiting';
      }
      this.pending = false;
      this.shift(dx, dy);
      this.claimWindow();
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
    // One sweep per SWEEP_TICKS window. Frames advance by any tick count, so test the window index, not tick % 64.
    const idx = Math.floor(tick / SWEEP_TICKS);
    if (idx <= this.lastSweepIdx) return;
    this.lastSweepIdx = idx;
    tick = idx * SWEEP_TICKS;
    const k = this.sim.stream;
    this.ledger.sync(k);
    if (this.shared === undefined || this.id === this.shared.sweepOwner) {
      // A parked window holds nothing: measure distances from far outside the world so every chunk is swept as far.
      const ref: WindowState = this.parked ? { originX: -8 * CHUNK, originY: -8 * CHUNK } : this.win;
      let due = sweepDue(this.regions, ref, tick, this.warmIds);
      if (this.shared !== undefined) due = due.filter((c) => this.shared!.registry.ownerOf(c) < 0);
      sweepSummaries(this.store, this.world, tick, due);
    }
    if (this.parked) return;
    emigrate(k, this.store, this.regions, this.win, tick, this.shared === undefined ? undefined : (c) => this.foreign(c));
    immigrate(k, this.store, this.regions, this.win, tick, this.seed);
    if ((tick / SWEEP_TICKS) % VISIT_EVERY === 0) this.scheduleVisit(tick);
  }

  /** Turns visits on or off (play mode turns them off near players). Off: visit() is a no-op returning false. */
  setVisitsEnabled(on: boolean): void {
    this.visitsEnabled = on;
  }

  /**
   * Full tile sim for chunks outside the camera window, in rotation (E7). Picks a due chunk (same tiers as
   * the sweep: far chunks are visited less often) and tries it. A visit evicts the window, admits the chunk's
   * 2x2 block at its own origin, steps VISIT_TICKS ticks, evicts it again and restores the camera window.
   * Chunks whose 2x2 block is not materialised yet are prefetched and skipped this time.
   */
  private scheduleVisit(tick: number): void {
    if (this.visiting || this.parked) return;
    // The block prefetched last slot goes first, so it is used as soon as its chunks are ready.
    const pending = this.pendingVisit;
    if (pending !== null && this.visitable(pending.cx, pending.cy)) {
      const block = this.blockOf(pending.cx, pending.cy);
      if (block.every((p) => this.source.peek(p.cx, p.cy) !== null)) {
        this.pendingVisit = null;
        void this.visit(pending.cx, pending.cy);
        return;
      } else {
        return; // still materialising: wait for the next slot rather than starting another block
      }
    }
    this.pendingVisit = null;
    // Near blocks get the most visit slots, far blocks the fewest (VISIT_PATTERN). Within a band, a cursor walks the
    // blocks in order, so every block in the band is reached in turn.
    const band = VISIT_PATTERN[this.visitSlot++ % VISIT_PATTERN.length];
    const list = visitBlocks(this.regions, this.win, band);
    if (list.length === 0) return;
    const start = this.bandCursor[band] % list.length;
    this.bandCursor[band] = start + 1;
    const tries = Math.min(VISIT_TRIES, list.length);
    let toPrefetch: { cx: number; cy: number; block: ChunkPos[] } | null = null;
    for (let i = 0; i < tries; i++) {
      const { cx, cy } = list[(start + i) % list.length];
      if (!this.visitable(cx, cy)) continue;
      const block = this.blockOf(cx, cy);
      if (block.every((p) => this.source.peek(p.cx, p.cy) !== null)) {
        void this.visit(cx, cy);
        return;
      } else if (toPrefetch === null) {
        toPrefetch = { cx, cy, block };
      }
    }
    // Nothing ready: warm the first candidate's block for the next slot.
    if (toPrefetch !== null) {
      for (const p of toPrefetch.block) this.source.prefetch(p.cx, p.cy);
      this.pendingVisit = { cx: toPrefetch.cx, cy: toPrefetch.cy };
    }
  }

  private blockOf(cx: number, cy: number): ChunkPos[] {
    return [{ cx, cy }, { cx: cx + 1, cy }, { cx, cy: cy + 1 }, { cx: cx + 1, cy: cy + 1 }];
  }

  /** In bounds, and not overlapping the camera window. */
  private visitable(cx: number, cy: number): boolean {
    const side = chunksPerSide(this.regions);
    if (cx < 0 || cy < 0 || cx + 1 >= side || cy + 1 >= side) return false;
    if (this.blockOf(cx, cy).some((p) => this.foreign(chunkIdOf(p.cx, p.cy, this.regions)))) return false;
    const cx0 = this.win.originX / CHUNK, cy0 = this.win.originY / CHUNK;
    return !(cx <= cx0 + 1 && cx + 1 >= cx0 && cy <= cy0 + 1 && cy + 1 >= cy0);
  }

  /** Simulates the 2x2 chunk block at (cx, cy) in the kernel for VISIT_TICKS, then restores the camera window. */
  /**
   * Visits the 2x2 chunk block at (cx, cy): evicts the camera window, clears the kernel, admits the block,
   * steps VISIT_TICKS, evicts it, clears, and restores the camera window. Delta encoding runs in the worker,
   * so the frame waits only for copies and admits. Resolves true when the visit ran.
   */
  async visit(cx: number, cy: number): Promise<boolean> {
    if (!this.visitsEnabled || this.visiting || this.parked || !this.visitable(cx, cy)) return false;
    const block = this.blockOf(cx, cy);
    for (const p of block) {
      if (this.source.peek(p.cx, p.cy) === null) {
        this.source.prefetch(p.cx, p.cy);
        return false;
      }
    }
    this.visiting = true;
    // The visited block is held in the registry too (on top of the camera window) until the visit ends.
    this.shared?.registry.claim(this.id, block.map((p) => chunkIdOf(p.cx, p.cy, this.regions)));
    try {
      const k = this.sim.stream;
      const camX = this.win.originX, camY = this.win.originY;
      this.ledger.sync(k);
      // Control bytes are not in the agent record: remember them, and set them again after the camera window is back.
      const ctrl = snapshotCtrl(k);
      this.evictWindow(true);
      k.clearWindow();
      this.ledger.sync(k);
      this.win.originX = cx * CHUNK;
      this.win.originY = cy * CHUNK;
      this.admitSorted(block);
      this.sim.step(VISIT_TICKS);
      this.ledger.sync(k);
      this.evictWindow(true);
      k.clearWindow();
      this.ledger.sync(k);
      await this.flushEncodes();
      this.win.originX = camX;
      this.win.originY = camY;
      this.admitSorted(this.windowChunks());
      const lost = applyCtrl(k, ctrl);
      if (lost.length > 0) console.warn(`WindowStreamer: visit lost ${lost.length} controlled agent(s)`);
      this.visits++;
      return true;
    } finally {
      this.claimWindow();
      this.visiting = false;
    }
  }

  /** True while a visit holds the kernel: it is cleared or holds another block, so do not step or draw it. */
  get isVisiting(): boolean {
    return this.visiting;
  }

  get visitCount(): number {
    return this.visits;
  }

  private evictWindow(deferred: boolean): void {
    for (const { p, rect } of this.windowRects()) this.evict(p.cx, p.cy, rect, deferred);
  }

  private slotMap(): Int32Array {
    const m = new Int32Array(256);
    for (let s = 0; s < m.length; s++) m[s] = this.ledger.slotToWid(s);
    return m;
  }

  private async flushEncodes(): Promise<void> {
    const pending = this.pendingEncodes;
    this.pendingEncodes = [];
    await Promise.all(pending);
  }

  private windowRects(): Array<{ p: ChunkPos; rect: Rect }> {
    const cx0 = this.win.originX / CHUNK, cy0 = this.win.originY / CHUNK;
    const out: Array<{ p: ChunkPos; rect: Rect }> = [];
    if (this.parked) return out;
    for (let dy = 0; dy < 2; dy++) {
      for (let dx = 0; dx < 2; dx++) {
        out.push({
          p: { cx: cx0 + dx, cy: cy0 + dy },
          rect: { x0: dx * CHUNK, y0: dy * CHUNK, x1: dx * CHUNK + CHUNK, y1: dy * CHUNK + CHUNK },
        });
      }
    }
    return out.sort((a, b) => chunkIdOf(a.p.cx, a.p.cy, this.regions) - chunkIdOf(b.p.cx, b.p.cy, this.regions));
  }

  private admitSorted(chunks: ChunkPos[]): void {
    const k = this.sim.stream;
    const sorted = [...chunks].sort((a, b) => chunkIdOf(a.cx, a.cy, this.regions) - chunkIdOf(b.cx, b.cy, this.regions));
    const rng = k.getRngState();
    for (const p of sorted) this.admit(p.cx, p.cy);
    reattachAllegiances(k, this.ledger, this.store);
    k.setRngState(rng);
  }

  // ---- E11.2 multi-window API (stubs; the E11.2 issue fills them) ----

  /**
   * Moves this window to the chunk block whose top-left chunk is (cx0, cy0): evicts the resident chunks into the shared
   * store, clears the kernel, admits the new block, claims it in the residency registry. 'waiting' = chunks not
   * materialised yet (prefetched, try again); 'conflict' = a chunk of the block is resident in another window.
   * Controlled agents (ctrl != 0) must have been unbound by the caller first.
   */
  relocate(cx0: number, cy0: number): 'ok' | 'waiting' | 'conflict' {
    const side = chunksPerSide(this.regions);
    if (cx0 < 0 || cy0 < 0 || cx0 + 1 >= side || cy0 + 1 >= side) return 'conflict';
    if (this.visiting) return 'waiting';
    const block = this.blockOf(cx0, cy0);
    const ids = block.map((p) => chunkIdOf(p.cx, p.cy, this.regions));
    if (ids.some((c) => this.foreign(c))) return 'conflict';
    const missing = block.filter((p) => this.source.peek(p.cx, p.cy) === null);
    if (missing.length > 0) {
      for (const p of missing) this.source.prefetch(p.cx, p.cy);
      this.pending = true;
      return 'waiting';
    }
    this.pending = false;
    const k = this.sim.stream;
    this.ledger.sync(k);
    const ctrl = snapshotCtrl(k);
    if (ctrl.size > 0) console.warn(`WindowStreamer: relocate with ${ctrl.size} controlled agent(s) still bound`);
    this.evictWindow(false);
    k.clearWindow();
    this.ledger.sync(k);
    this.shared?.registry.release(this.id);
    this.win.originX = cx0 * CHUNK;
    this.win.originY = cy0 * CHUNK;
    this.parked = false;
    this.shared?.registry.claim(this.id, ids);
    this.admitSorted(block);
    const lost = applyCtrl(k, ctrl);
    if (lost.length > 0) console.warn(`WindowStreamer: relocate lost ${lost.length} controlled agent(s)`);
    this.warnedCtrlShift = false;
    return 'ok';
  }

  /** Evicts every resident chunk into the shared store, clears the kernel and releases the registry: the window is empty and parked. */
  evictAll(): void {
    if (this.parked) return;
    this.ledger.sync(this.sim.stream);
    this.evictWindow(false);
    this.sim.stream.clearWindow();
    this.ledger.sync(this.sim.stream);
    this.shared?.registry.release(this.id);
    this.parked = true;
  }

  /**
   * Copies the resident chunks into the shared store WITHOUT changing the live world (for saves). The kernel can only
   * export destructively, so this evicts the window, keeps copies of what the store gives up on re-admission (warm
   * records, frozen factions, allegiances) and admits the same chunks again, like a visit that does not step.
   */
  snapshotToStore(): void {
    if (this.parked || this.visiting) return;
    const k = this.sim.stream;
    this.ledger.sync(k);
    const ctrl = snapshotCtrl(k);
    this.evictWindow(false);
    const ids = this.residentChunks();
    const warm = new Map<ChunkId, Uint8Array>();
    const facs = new Map<number, Uint8Array>();
    for (const id of ids) {
      const w = this.store.takeWarm(id);
      if (w !== null) { warm.set(id, w.slice()); this.store.putWarm(id, w); }
      const d = this.store.delta(id);
      if (d !== null) for (const wid of d.factions) { const f = this.store.faction(wid); if (f !== null) facs.set(wid, f.slice()); }
    }
    k.clearWindow();
    this.ledger.sync(k);
    this.admitSorted(this.windowChunks());
    applyCtrl(k, ctrl);
    // Admission consumed those records: put the snapshot back (the chunks are resident, so the sweep still skips them).
    for (const [id, w] of warm) { this.store.putWarm(id, w); this.warmIds.delete(id); }
    for (const [wid, f] of facs) this.store.putFaction(wid, f);
    const v = k.views;
    for (let i = 0; i < k.activeAgents; i++) {
      if (v.agKind[i] === 0 || v.agSocial[i] !== 2) continue;
      const wid = this.ledger.slotToWid(v.agGroup[i]);
      if (wid >= 0) this.store.putAllegiance(v.agUid[i] >>> 0, wid);
    }
  }

  /** Chunk ids currently resident in this window ([] when parked). */
  residentChunks(): ChunkId[] {
    return this.windowChunks().map((p) => chunkIdOf(p.cx, p.cy, this.regions));
  }

  /** True when the chunk is resident in a window other than this one. */
  private foreign(id: ChunkId): boolean {
    if (this.shared === undefined) return false;
    const o = this.shared.registry.ownerOf(id);
    return o >= 0 && o !== this.id;
  }

  /** Registry: this window holds exactly its current four chunks. */
  private claimWindow(): void {
    if (this.shared === undefined) return;
    this.shared.registry.release(this.id);
    if (!this.parked) this.shared.registry.claim(this.id, this.residentChunks());
  }

  get window(): WindowState {
    return this.win;
  }

  /** Asks the chunk source for every window chunk not cached yet (the start window is materialised without it, so its lots are missing until this runs). */
  prefetchWindow(): void {
    for (const p of this.windowChunks()) if (this.source.peek(p.cx, p.cy) === null) this.source.prefetch(p.cx, p.cy);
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
    if (this.parked) return [];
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

  /** True if a live agent with ctrl != 0 sits in the strip that a shift by (dx, dy) would evict. */
  private ctrlLeaving(dx: number, dy: number): boolean {
    const v = this.sim.stream.views;
    const n = this.sim.stream.activeAgents;
    for (let i = 0; i < n; i++) {
      if (v.ctrl[i] === 0 || v.agKind[i] === 0) continue;
      const ax = Math.floor(v.agX[i]), ay = Math.floor(v.agY[i]);
      if (dx > 0 && ax < CHUNK) return true;
      if (dx < 0 && ax >= CHUNK) return true;
      if (dy > 0 && ay < CHUNK) return true;
      if (dy < 0 && ay >= CHUNK) return true;
    }
    return false;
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

  private evict(cx: number, cy: number, rect: Rect, deferred = false): void {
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
    // (d) delta against the baseline. A visit encodes in the worker; planes, bases and factions are already copied.
    const job: EncodeJob = { id, tick: this.lastTick, base: this.baseOf(cx, cy), live: planes, bases, factions, slotToWid: this.slotMap() };
    if (deferred) this.pendingEncodes.push(this.encoder.encode(job).then((d) => this.store.putDelta(d)));
    else this.store.putDelta(runEncodeJob(job));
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
      const hc = chunkXY(id, this.regions);
      const share = goblinShare(this.seed, hc.cx >> 1, hc.cy >> 1);
      recs = synthesizeRecords(k, counts, 0, 0, CHUNK, CHUNK, this.seed, id, this.epoch++, share);
      s.humans = 0; s.zombies = 0; s.infected = 0; s.deer = 0; s.wolves = 0; s.boars = 0;
      this.store.setSummary(s);
    }
    k.importAgents(recs, ox, oy);
    restoreStrip(k, this.ledger, this.store, delta, ox, oy);
    this.ensureSites(cx, cy);
  }

  /** Key sites whose centre tile lies in chunk (cx, cy) get their site base, unless the restore already brought it back. */
  private ensureSites(cx: number, cy: number): void {
    const sites = this.world.sites;
    if (sites === undefined) return;
    const k = this.sim.stream;
    for (const s of sites) {
      if (Math.floor(s.tileX / CHUNK) !== cx || Math.floor(s.tileY / CHUNK) !== cy) continue;
      ensureSiteBase(k, s, this.win.originX, this.win.originY);
    }
  }
}
