// Chunk store (E4b): summaries, deltas, warm agent records (LRU), factions, allegiances.
// Serialized as a versioned little-endian binary ('DGST', version 1).
import type { MacroWorld } from '../types';
import {
  AGENT_REC_BYTES, FACTION_REC_BYTES, KIND_ANIMAL, KIND_HUMAN, KIND_ZOMBIE,
  type ChunkDelta, type ChunkId, type ChunkStore, type ChunkSummary, type PopulationDensity,
} from './types';
import { baselineSummary } from './summary';

const MAGIC = 0x54534744;
const VERSION = 1;
const WARM_MAX_BYTES = 8 * 1024 * 1024;
const DEFAULT_CAP = 24 * 1024 * 1024;
const DEFAULT_WARM_CHUNKS = 16;
const SUMMARY_BYTES = 64;

interface State {
  world: MacroWorld;
  density: PopulationDensity;
  capBytes: number;
  warmChunks: number;
  touched: Map<ChunkId, ChunkSummary>;
  deltas: Map<ChunkId, ChunkDelta>;
  warm: Map<ChunkId, Uint8Array>; // insertion order = LRU order (oldest first)
  factions: Map<number, Uint8Array>;
  allegiance: Map<number, number>;
  deltaBytes: number;
  warmBytes: number;
  factionBytes: number;
}

function newState(world: MacroWorld, density: PopulationDensity, opts?: { capBytes?: number; warmChunks?: number }): State {
  return {
    world,
    density,
    capBytes: opts?.capBytes ?? DEFAULT_CAP,
    warmChunks: opts?.warmChunks ?? DEFAULT_WARM_CHUNKS,
    touched: new Map(),
    deltas: new Map(),
    warm: new Map(),
    factions: new Map(),
    allegiance: new Map(),
    deltaBytes: 0,
    warmBytes: 0,
    factionBytes: 0,
  };
}

function deltaSize(d: ChunkDelta): number {
  return d.tileDiff.length + d.roadCond.length + d.loot.length + d.claim.length + d.bases.length + 4 * d.claimWids.length + 4 * d.factions.length;
}

function copySummary(s: ChunkSummary): ChunkSummary {
  return { ...s, factions: s.factions.map((f) => ({ ...f })) };
}

function storedOrBaseline(st: State, id: ChunkId): ChunkSummary {
  return copySummary(st.touched.get(id) ?? baselineSummary(st.world, id, st.density));
}

function setSummaryRaw(st: State, s: ChunkSummary): void {
  st.touched.set(s.id, { ...copySummary(s), touched: true });
}

function putDeltaRaw(st: State, d: ChunkDelta): void {
  const old = st.deltas.get(d.id);
  if (old) st.deltaBytes -= deltaSize(old);
  st.deltas.set(d.id, d);
  st.deltaBytes += deltaSize(d);
}

function putWarmRaw(st: State, id: ChunkId, recs: Uint8Array): void {
  const old = st.warm.get(id);
  if (old) {
    st.warmBytes -= old.length;
    st.warm.delete(id);
  }
  st.warm.set(id, recs);
  st.warmBytes += recs.length;
}

function takeWarmRaw(st: State, id: ChunkId): Uint8Array | null {
  const r = st.warm.get(id) ?? null;
  if (r) {
    st.warm.delete(id);
    st.warmBytes -= r.length;
  }
  return r;
}

function putFactionRaw(st: State, wid: number, rec: Uint8Array): void {
  const old = st.factions.get(wid);
  if (old) st.factionBytes -= old.length;
  st.factions.set(wid, rec);
  st.factionBytes += rec.length;
}

/** Counts the agent records of one chunk by kind and adds them to its summary. */
function collapseOldest(st: State): void {
  const oldest = st.warm.keys().next();
  if (oldest.done) return;
  const id = oldest.value;
  const recs = takeWarmRaw(st, id) ?? new Uint8Array(0);
  const s = storedOrBaseline(st, id);
  const n = Math.floor(recs.length / AGENT_REC_BYTES);
  for (let i = 0; i < n; i++) {
    const off = i * AGENT_REC_BYTES;
    const kind = recs[off + 32];
    const sub = recs[off + 33];
    if (kind === KIND_HUMAN) {
      s.humans += 1;
      if (recs[off + 47] > 0) s.infected += 1;
    } else if (kind === KIND_ZOMBIE) {
      s.zombies += 1;
    } else if (kind === KIND_ANIMAL) {
      if (sub === 0) s.deer += 1;
      else if (sub === 1) s.wolves += 1;
      else if (sub === 2) s.boars += 1;
    }
  }
  setSummaryRaw(st, s);
}

function bytesOf(st: State): number {
  return st.deltaBytes + st.warmBytes + SUMMARY_BYTES * st.touched.size + st.factionBytes + 8 * st.allegiance.size;
}

/** Warm-record limits: count and megabytes. */
function enforceWarmLimits(st: State): void {
  while (st.warm.size > 0 && (st.warm.size > st.warmChunks || st.warmBytes > WARM_MAX_BYTES)) collapseOldest(st);
}

/** Memory cap: warm records collapse first; deltas, summaries and factions are never dropped. */
function enforceCap(st: State): void {
  while (bytesOf(st) > st.capBytes && st.warm.size > 0) collapseOldest(st);
}

function afterPut(st: State): void {
  enforceWarmLimits(st);
  enforceCap(st);
}

function buildStore(st: State): ChunkStore {
  return {
    summary: (id) => storedOrBaseline(st, id),
    baseline: (id) => baselineSummary(st.world, id, st.density),
    setSummary: (s) => {
      setSummaryRaw(st, s);
      afterPut(st);
    },
    touchedIds: () => [...st.touched.keys()].sort((a, b) => a - b),
    putDelta: (d) => {
      putDeltaRaw(st, d);
      afterPut(st);
    },
    delta: (id) => st.deltas.get(id) ?? null,
    putWarm: (id, recs) => {
      putWarmRaw(st, id, recs);
      afterPut(st);
    },
    takeWarm: (id) => takeWarmRaw(st, id),
    putFaction: (wid, rec) => {
      // Faction records are the 192-byte export plus a variable tail of relations (see streamFactions.ts).
      if (rec.length < FACTION_REC_BYTES) throw new Error(`faction record must be at least ${FACTION_REC_BYTES} bytes`);
      putFactionRaw(st, wid, rec.slice());
      afterPut(st);
    },
    faction: (wid) => st.factions.get(wid) ?? null,
    dropFaction: (wid) => {
      const old = st.factions.get(wid);
      if (old) st.factionBytes -= old.length;
      st.factions.delete(wid);
    },
    putAllegiance: (uid, wid) => {
      st.allegiance.set(uid, wid);
      afterPut(st);
    },
    takeAllegiance: (uid) => {
      const w = st.allegiance.get(uid);
      st.allegiance.delete(uid);
      return w;
    },
    bytes: () => bytesOf(st),
    serialize: () => serializeState(st),
  };
}

export function createChunkStore(world: MacroWorld, density: PopulationDensity, opts?: { capBytes?: number; warmChunks?: number }): ChunkStore {
  return buildStore(newState(world, density, opts));
}

class ByteWriter {
  private buf = new Uint8Array(4096);
  private view = new DataView(this.buf.buffer);
  private len = 0;
  private ensure(n: number): void {
    if (this.len + n <= this.buf.length) return;
    const nb = new Uint8Array(Math.max(this.buf.length * 2, this.len + n));
    nb.set(this.buf.subarray(0, this.len));
    this.buf = nb;
    this.view = new DataView(nb.buffer);
  }
  u8(v: number): void {
    this.ensure(1);
    this.view.setUint8(this.len, v);
    this.len += 1;
  }
  u32(v: number): void {
    this.ensure(4);
    this.view.setUint32(this.len, v >>> 0, true);
    this.len += 4;
  }
  bytes(a: Uint8Array): void {
    this.ensure(a.length);
    this.buf.set(a, this.len);
    this.len += a.length;
  }
  finish(): Uint8Array {
    return this.buf.slice(0, this.len);
  }
}

class ByteReader {
  private pos = 0;
  private view: DataView;
  constructor(private b: Uint8Array) {
    this.view = new DataView(b.buffer, b.byteOffset, b.byteLength);
  }
  private need(n: number): void {
    if (this.pos + n > this.b.length) throw new Error('chunk store: truncated data');
  }
  u8(): number {
    this.need(1);
    return this.view.getUint8(this.pos++);
  }
  u32(): number {
    this.need(4);
    const v = this.view.getUint32(this.pos, true);
    this.pos += 4;
    return v;
  }
  bytes(n: number): Uint8Array {
    this.need(n);
    const r = this.b.slice(this.pos, this.pos + n);
    this.pos += n;
    return r;
  }
}

function serializeState(st: State): Uint8Array {
  const w = new ByteWriter();
  w.u32(MAGIC);
  w.u8(VERSION);

  const ids = [...st.touched.keys()].sort((a, b) => a - b);
  w.u32(ids.length);
  for (const id of ids) {
    const s = st.touched.get(id)!;
    w.u32(s.id);
    w.u32(s.humans);
    w.u32(s.zombies);
    w.u32(s.infected);
    w.u32(s.deer);
    w.u32(s.wolves);
    w.u32(s.boars);
    w.u32(s.food);
    w.u32(s.water);
    w.u32(s.gear);
    w.u32(s.lastSweep);
    w.u8(s.factions.length);
    for (const f of s.factions) {
      w.u32(f.fid);
      w.u32(f.pop);
    }
  }

  const dIds = [...st.deltas.keys()].sort((a, b) => a - b);
  w.u32(dIds.length);
  for (const id of dIds) {
    const d = st.deltas.get(id)!;
    w.u32(d.id);
    w.u32(d.tick);
    for (const arr of [d.tileDiff, d.roadCond, d.loot, d.claim, d.bases]) {
      w.u32(arr.length);
      w.bytes(arr);
    }
    w.u32(d.claimWids.length);
    for (const x of d.claimWids) w.u32(x);
    w.u32(d.factions.length);
    for (const x of d.factions) w.u32(x);
  }

  w.u32(st.warm.size);
  for (const [id, recs] of st.warm) {
    w.u32(id);
    w.u32(recs.length);
    w.bytes(recs);
  }

  const fIds = [...st.factions.keys()].sort((a, b) => a - b);
  w.u32(fIds.length);
  for (const wid of fIds) {
    w.u32(wid);
    const rec = st.factions.get(wid)!;
    w.u32(rec.length);
    w.bytes(rec);
  }

  const uids = [...st.allegiance.keys()].sort((a, b) => a - b);
  w.u32(uids.length);
  for (const uid of uids) {
    w.u32(uid);
    w.u32(st.allegiance.get(uid)!);
  }
  return w.finish();
}

export function deserializeChunkStore(bytes: Uint8Array, world: MacroWorld, density: PopulationDensity): ChunkStore {
  const r = new ByteReader(bytes);
  if (r.u32() !== MAGIC) throw new Error('chunk store: bad magic');
  const version = r.u8();
  if (version !== VERSION) throw new Error(`chunk store: unsupported version ${version}`);
  const st = newState(world, density);

  const nS = r.u32();
  for (let i = 0; i < nS; i++) {
    const s: ChunkSummary = {
      id: r.u32(), humans: r.u32(), zombies: r.u32(), infected: r.u32(), deer: r.u32(), wolves: r.u32(), boars: r.u32(),
      food: r.u32(), water: r.u32(), gear: r.u32(), factions: [], lastSweep: r.u32(), touched: true,
    };
    const nf = r.u8();
    for (let k = 0; k < nf; k++) s.factions.push({ fid: r.u32(), pop: r.u32() });
    setSummaryRaw(st, s);
  }

  const nD = r.u32();
  for (let i = 0; i < nD; i++) {
    const id = r.u32();
    const tick = r.u32();
    const arrs: Uint8Array[] = [];
    for (let k = 0; k < 5; k++) arrs.push(r.bytes(r.u32()));
    const claimWids: number[] = [];
    const nw = r.u32();
    for (let k = 0; k < nw; k++) claimWids.push(r.u32());
    const factions: number[] = [];
    const nfa = r.u32();
    for (let k = 0; k < nfa; k++) factions.push(r.u32());
    putDeltaRaw(st, {
      v: 1, id, tick, tileDiff: arrs[0], roadCond: arrs[1], loot: arrs[2], claim: arrs[3], bases: arrs[4], claimWids, factions,
    });
  }

  const nW = r.u32();
  for (let i = 0; i < nW; i++) {
    const id = r.u32();
    const len = r.u32();
    putWarmRaw(st, id, r.bytes(len));
  }

  const nF = r.u32();
  for (let i = 0; i < nF; i++) {
    const wid = r.u32();
    const len = r.u32();
    putFactionRaw(st, wid, r.bytes(len));
  }

  const nA = r.u32();
  for (let i = 0; i < nA; i++) {
    const uid = r.u32();
    st.allegiance.set(uid, r.u32());
  }
  return buildStore(st);
}
