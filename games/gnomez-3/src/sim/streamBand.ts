// src/sim/streamBand.ts (E6c). The 16-tile edge band of the streaming window.
// Agents in a band at a window edge leave the kernel every SWEEP_TICKS and become counts in the chunk
// beyond that edge (emigrants). The same chunk sends a share of its counts back in at deterministic
// positions in the band (immigrants). synthesizeRecords turns summary counts into agent records when
// a chunk is hydrated. Everything here is a pure function of its arguments plus the kernel uid counter.
import { makeRng, mixSeed } from '../world/rng';
import { goblinShare as folkShare } from '../world/stream/summary';
import {
  AGENT_REC_BYTES,
  BAND,
  CHUNK,
  KIND_ANIMAL,
  KIND_HUMAN,
  KIND_ZOMBIE,
  WINDOW,
  chunkIdOf,
  chunkXY,
  type ChunkId,
  type ChunkStore,
  type WindowState,
} from '../world/stream/types';
import type { StreamKernel } from './kernelStream';

export interface SynthCounts { humans: number; zombies: number; infected: number; deer: number; wolves: number; boars: number }

// Animal subkinds (AG_SUBKIND) and zombie subkinds, as in assembly/sim.ts.
const ANI_DEER = 0;
const ANI_WOLF = 1;
const ANI_BOAR = 2;
const ZOM_WALKER = 0;
const ZOM_RUNNER = 1;
const ZOM_ALPHA = 2;

const INFECTION_NEW = 60;
const NO_GROUP = 0xffff;
const MATURE_AGE = 250;
const SEED_SALT = 0x51a7;

// Type codes for the record order: humans, zombies, infected, deer, wolves, boars.
const T_HUMAN = 0;
const T_ZOMBIE = 1;
const T_INFECTED = 2;
const T_DEER = 3;
const T_WOLF = 4;
const T_BOAR = 5;

type Rect = [number, number, number, number]; // x0, y0, x1, y1 (exclusive end)
type RectWH = [number, number, number, number]; // x0, y0, w, h

const COUNT_KEYS = ['humans', 'zombies', 'infected', 'deer', 'wolves', 'boars'] as const;
type CountKey = (typeof COUNT_KEYS)[number];

function zeroCounts(): SynthCounts {
  return { humans: 0, zombies: 0, infected: 0, deer: 0, wolves: 0, boars: 0 };
}

function countKeyOf(kind: number, sub: number, infection: number): CountKey | null {
  if (kind === KIND_HUMAN) return infection > 0 ? 'infected' : 'humans';
  if (kind === KIND_ZOMBIE) return 'zombies';
  if (kind === KIND_ANIMAL) return sub === ANI_WOLF ? 'wolves' : sub === ANI_BOAR ? 'boars' : 'deer';
  return null;
}

/** Synthesizes `n` agent records (64 B each) for the counts, positions uniform in the rect (x0,y0,w,h). */
export function synthesizeRecords(
  k: StreamKernel,
  counts: SynthCounts,
  x0: number,
  y0: number,
  w: number,
  h: number,
  seed: number,
  chunkId: number,
  epoch: number,
  goblinShare = 0,
): Uint8Array {
  const types: number[] = [];
  const push = (n: number, t: number): void => {
    for (let i = 0; i < n; i++) types.push(t);
  };
  push(Math.max(0, counts.humans | 0), T_HUMAN);
  push(Math.max(0, counts.zombies | 0), T_ZOMBIE);
  push(Math.max(0, counts.infected | 0), T_INFECTED);
  push(Math.max(0, counts.deer | 0), T_DEER);
  push(Math.max(0, counts.wolves | 0), T_WOLF);
  push(Math.max(0, counts.boars | 0), T_BOAR);

  const out = new Uint8Array(types.length * AGENT_REC_BYTES);
  if (types.length === 0) return out;
  const dv = new DataView(out.buffer);
  const rng = makeRng(mixSeed(seed, chunkId, epoch, SEED_SALT));

  for (let i = 0; i < types.length; i++) {
    const t = types[i];
    const off = i * AGENT_REC_BYTES;

    // Position: uniform in [x0, x0+w) x [y0, y0+h), kept below the exclusive end after float32 rounding.
    let px = Math.fround(x0 + rng.next() * w);
    if (px >= x0 + w) px = x0 + w - 0.001;
    let py = Math.fround(y0 + rng.next() * h);
    if (py >= y0 + h) py = y0 + h - 0.001;

    dv.setUint32(off, k.takeUid(), true);
    dv.setFloat32(off + 4, px, true);
    dv.setFloat32(off + 8, py, true);
    // vx, vy stay 0.
    dv.setInt16(off + 20, Math.floor(px), true);
    dv.setInt16(off + 22, Math.floor(py), true);
    dv.setUint16(off + 24, NO_GROUP, true);
    dv.setUint16(off + 26, rng.int(65536), true);

    let kind = KIND_HUMAN;
    let sub = 0;
    let hp = 100;
    let hunger = 78 + rng.int(22);
    let thirst = 78 + rng.int(22);
    let infection = 0;
    let age = 0;
    if (t === T_HUMAN || t === T_INFECTED) {
      kind = KIND_HUMAN;
      sub = rng.int(4); // Scavenger, Builder, Guard, Trader
      age = MATURE_AGE + rng.int(400);
      if (t === T_INFECTED) infection = INFECTION_NEW;
    } else if (t === T_ZOMBIE) {
      kind = KIND_ZOMBIE;
      const r = rng.next();
      sub = r < 1 / 15 ? ZOM_ALPHA : r < 1 / 15 + 0.25 ? ZOM_RUNNER : ZOM_WALKER;
      hp = 75 + rng.int(40);
      hunger = 60;
      thirst = 60;
    } else {
      kind = KIND_ANIMAL;
      sub = t === T_WOLF ? ANI_WOLF : t === T_BOAR ? ANI_BOAR : ANI_DEER;
      hp = sub === ANI_BOAR ? 70 : 50;
      hunger = 75 + rng.int(25);
      thirst = 75 + rng.int(25);
    }

    dv.setUint16(off + 28, age, true);
    dv.setInt16(off + 30, -1, true); // homeBase
    out[off + 32] = kind;
    out[off + 33] = sub;
    out[off + 34] = hp;
    out[off + 35] = hunger;
    out[off + 36] = thirst;
    out[off + 37] = 100; // energy
    if (kind === KIND_HUMAN) {
      out[off + 38] = 2 + rng.int(4); // food
      out[off + 39] = 2 + rng.int(4); // water
      out[off + 40] = 10 + rng.int(18); // gear
      out[off + 41] = rng.int(2); // meds
      out[off + 42] = rng.int(3); // mats
    }
    out[off + 43] = 0; // state
    out[off + 44] = 0; // social: solo
    out[off + 45] = 0; // rep
    out[off + 46] = 0; // cooldown
    out[off + 47] = infection;
    out[off + 48] = rng.int(6); // pdStrategy
    out[off + 49] = 0; // pdMem
    out[off + 50] = 0; // adaptTrust
    out[off + 51] = 255; // missionFac
    out[off + 52] = 0; // birthCd
    // Folk (byte 55): drawn after every other draw of the record, and only when goblins are requested,
    // so goblinShare 0 keeps the rng stream and the records unchanged. Goblins turn slower (nothing else here).
    if (goblinShare > 0 && kind === KIND_HUMAN && rng.next() < goblinShare) out[off + 55] = 1;
  }
  return out;
}

/** Uid -> control byte of every live agent with ctrl != 0 (1 near tier, 2 player). */
export function snapshotCtrl(k: StreamKernel): Map<number, number> {
  const v = k.views;
  const out = new Map<number, number>();
  for (let i = 0; i < k.activeAgents; i++) {
    const c = v.ctrl[i];
    if (c !== 0 && v.agKind[i] !== 0) out.set(v.agUid[i] >>> 0, c);
  }
  return out;
}

/** Sets the control byte of each listed uid that is live in the kernel. Returns the uids not found. */
export function applyCtrl(k: StreamKernel, ctrl: Map<number, number>): number[] {
  const v = k.views;
  const missing = new Set(ctrl.keys());
  for (let i = 0; i < k.activeAgents; i++) {
    if (v.agKind[i] === 0) continue;
    const uid = v.agUid[i] >>> 0;
    const c = ctrl.get(uid);
    if (c === undefined) continue;
    v.ctrl[i] = c;
    missing.delete(uid);
  }
  return [...missing];
}

/**
 * Like k.exportAgents over a rect, but agents with ctrl != 0 never leave: the kernel export removes them, so
 * their records are re-imported at the same place with the same uid and ctrl byte. Returns the other records.
 */
export function exportNonCtrl(k: StreamKernel, x0: number, y0: number, x1: number, y1: number): Uint8Array {
  const held = new Map<number, number>();
  const v = k.views;
  for (let i = 0; i < k.activeAgents; i++) {
    const c = v.ctrl[i];
    if (c === 0 || v.agKind[i] === 0) continue;
    const ax = Math.floor(v.agX[i]), ay = Math.floor(v.agY[i]);
    if (ax < x0 || ax >= x1 || ay < y0 || ay >= y1) continue;
    held.set(v.agUid[i] >>> 0, c);
  }
  const recs = k.exportAgents(x0, y0, x1, y1);
  if (held.size === 0) return recs;
  const n = recs.length / AGENT_REC_BYTES;
  const dv = new DataView(recs.buffer, recs.byteOffset, recs.byteLength);
  const heldRecs: number[] = [];
  const rest: number[] = [];
  for (let i = 0; i < n; i++) {
    (held.has(dv.getUint32(i * AGENT_REC_BYTES, true)) ? heldRecs : rest).push(i);
  }
  const pack = (idx: number[]): Uint8Array => {
    const out = new Uint8Array(idx.length * AGENT_REC_BYTES);
    idx.forEach((src, j) => out.set(recs.subarray(src * AGENT_REC_BYTES, (src + 1) * AGENT_REC_BYTES), j * AGENT_REC_BYTES));
    return out;
  };
  if (heldRecs.length > 0) {
    // Export positions are relative to the rect origin, so importing at the origin restores them in place.
    k.importAgents(pack(heldRecs), x0, y0);
    applyCtrl(k, held);
  }
  return pack(rest);
}

/** Window sides whose neighbouring chunks exist in the world. */
function sides(regions: number, win: WindowState): { north: boolean; south: boolean; west: boolean; east: boolean } {
  const span = regions * WINDOW;
  return {
    north: win.originY > 0,
    south: win.originY + WINDOW < span,
    west: win.originX > 0,
    east: win.originX + WINDOW < span,
  };
}

/** Moves the agents in the edge bands into the summaries of the chunks beyond the window. */
export function emigrate(
  k: StreamKernel, store: ChunkStore, regions: number, win: WindowState, _tick: number,
  /** E11: true for a destination chunk resident in another window: its agents stay in the band instead of emigrating. */
  foreign?: (id: ChunkId) => boolean,
): void {
  const s = sides(regions, win);
  const cxW = win.originX / CHUNK;
  const cyW = win.originY / CHUNK;
  // Corners belong to the north and south bands; west and east take only the rows those leave out.
  const yLo = s.north ? BAND : 0;
  const yHi = s.south ? WINDOW - BAND : WINDOW;
  const xLo = s.west ? BAND : 0;
  const xHi = s.east ? WINDOW - BAND : WINDOW;
  const jobs: Array<{ rect: Rect; dest: (wx: number, wy: number) => ChunkId }> = [];
  if (s.north) {
    jobs.push({ rect: [0, 0, WINDOW, BAND], dest: (wx) => chunkIdOf(cxW + (wx < CHUNK ? 0 : 1), cyW - 1, regions) });
  }
  if (s.south) {
    jobs.push({ rect: [0, WINDOW - BAND, WINDOW, WINDOW], dest: (wx) => chunkIdOf(cxW + (wx < CHUNK ? 0 : 1), cyW + 2, regions) });
  }
  if (s.west) {
    jobs.push({ rect: [0, yLo, BAND, yHi], dest: (_wx, wy) => chunkIdOf(cxW - 1, cyW + (wy < CHUNK ? 0 : 1), regions) });
  }
  if (s.east) {
    jobs.push({ rect: [WINDOW - BAND, yLo, WINDOW, yHi], dest: (_wx, wy) => chunkIdOf(cxW + 2, cyW + (wy < CHUNK ? 0 : 1), regions) });
  }

  for (const job of jobs) {
    const [rx0, ry0, rx1, ry1] = job.rect;
    const recs = exportNonCtrl(k, rx0, ry0, rx1, ry1);
    const n = recs.length / AGENT_REC_BYTES;
    if (n === 0) continue;
    const dv = new DataView(recs.buffer, recs.byteOffset, recs.byteLength);
    const perChunk = new Map<ChunkId, SynthCounts>();
    const stay: number[] = [];
    for (let i = 0; i < n; i++) {
      const off = i * AGENT_REC_BYTES;
      // Exported positions are relative to the rect origin: add it back for window-local coordinates.
      const wx = Math.floor(dv.getFloat32(off + 4, true) + rx0);
      const wy = Math.floor(dv.getFloat32(off + 8, true) + ry0);
      const key = countKeyOf(recs[off + 32], recs[off + 33], recs[off + 47]);
      if (key === null) continue;
      const id = job.dest(wx, wy);
      if (foreign !== undefined && foreign(id)) { stay.push(i); continue; }
      let c = perChunk.get(id);
      if (c === undefined) {
        c = zeroCounts();
        perChunk.set(id, c);
      }
      c[key]++;
    }
    for (const [id, c] of perChunk) {
      const sum = store.summary(id);
      for (const key of COUNT_KEYS) sum[key] += c[key];
      store.setSummary(sum);
    }
    if (stay.length > 0) {
      const back = new Uint8Array(stay.length * AGENT_REC_BYTES);
      stay.forEach((src, j) => back.set(recs.subarray(src * AGENT_REC_BYTES, (src + 1) * AGENT_REC_BYTES), j * AGENT_REC_BYTES));
      k.importAgents(back, rx0, ry0); // positions are rect-relative: importing at the origin restores them in place
    }
  }
}

/** Sends a share of each beyond chunk's summary back into the band, at deterministic positions. */
export function immigrate(k: StreamKernel, store: ChunkStore, regions: number, win: WindowState, tick: number, seed: number): void {
  const s = sides(regions, win);
  const cxW = win.originX / CHUNK;
  const cyW = win.originY / CHUNK;
  const epoch = tick >> 6;
  const slots: Array<{ id: ChunkId; rect: RectWH }> = [];
  for (let h = 0; h < 2; h++) {
    if (s.north) slots.push({ id: chunkIdOf(cxW + h, cyW - 1, regions), rect: [h * CHUNK, 0, CHUNK, BAND] });
    if (s.south) slots.push({ id: chunkIdOf(cxW + h, cyW + 2, regions), rect: [h * CHUNK, WINDOW - BAND, CHUNK, BAND] });
    if (s.west) slots.push({ id: chunkIdOf(cxW - 1, cyW + h, regions), rect: [0, h * CHUNK, BAND, CHUNK] });
    if (s.east) slots.push({ id: chunkIdOf(cxW + 2, cyW + h, regions), rect: [WINDOW - BAND, h * CHUNK, BAND, CHUNK] });
  }

  for (const slot of slots) {
    const sum = store.summary(slot.id);
    const take: SynthCounts = {
      humans: sum.humans >> 5,
      zombies: sum.zombies >> 5,
      infected: sum.infected >> 5,
      deer: sum.deer >> 6,
      wolves: sum.wolves >> 6,
      boars: sum.boars >> 6,
    };
    if (COUNT_KEYS.every((key) => take[key] === 0)) continue;
    for (const key of COUNT_KEYS) sum[key] -= take[key];
    store.setSummary(sum);

    const requested = COUNT_KEYS.reduce((acc, key) => acc + take[key], 0);
    const { cx, cy } = chunkXY(slot.id, regions);
    const share = folkShare(seed, cx >> 1, cy >> 1);
    const recs = synthesizeRecords(k, take, slot.rect[0], slot.rect[1], slot.rect[2], slot.rect[3], seed, slot.id, epoch, share);
    const imported = k.importAgents(recs, 0, 0);
    if (imported < requested) {
      // The kernel took the first `imported` records (in count order); return the tail to the summary.
      let missing = requested - imported;
      const back = store.summary(slot.id);
      for (const key of [...COUNT_KEYS].reverse()) {
        const r = Math.min(missing, take[key]);
        back[key] += r;
        missing -= r;
      }
      store.setSummary(back);
    }
  }
}
