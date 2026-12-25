// Faction freezing and restoring for the streamed window (E6d).
// A faction keeps a stable world id (wid) for its whole life; the kernel slot is only a window-local handle.
// Record layout: see the comment above exportFaction in assembly/sim.ts (256 bytes, slot-indexed relations; 192..255 hold the GnomeZ 3 policy, leader and approval).
import { FACTION_REC_BYTES, type ChunkDelta, type ChunkStore } from '../world/stream/types';
import type { StreamKernel } from './kernelStream';

export interface FactionLedger {
  slotToWid(slot: number): number; // -1 unknown
  widToSlot(wid: number): number; // -1 not resident
  sync(k: StreamKernel): void; // register newly founded slots: new wid from a counter, keyed by (slot, founded tick)
}

const REC = FACTION_REC_BYTES;
const MAX_FACTIONS = 32;
const SOC_SOCIETY = 2;
const OFF_WAR_TARGET = 64;
const OFF_REPUBLIC = 67;
const OFF_REL_ROW = 96;
const OFF_REL_COL = 128;
const TAIL_ENTRY = 6; // u32 wid, i8 row, i8 col
const NONE = 255;

class Ledger implements FactionLedger {
  constructor(private readonly wids: { next: number }) {}
  private bySlot = new Map<number, { wid: number; founded: number }>();
  private byWid = new Map<number, number>();

  slotToWid(slot: number): number {
    const e = this.bySlot.get(slot);
    return e === undefined ? -1 : e.wid;
  }

  widToSlot(wid: number): number {
    const s = this.byWid.get(wid);
    return s === undefined ? -1 : s;
  }

  sync(k: StreamKernel): void {
    const active = k.activeFactionSlots();
    const live = new Set(active);
    // Drop mappings of slots that are no longer active; their wid stays valid in the store when frozen.
    for (const [slot, e] of this.bySlot) {
      if (!live.has(slot)) {
        this.bySlot.delete(slot);
        this.byWid.delete(e.wid);
      }
    }
    for (const slot of active) {
      const founded = k.views.facFounded[slot] >>> 0;
      const e = this.bySlot.get(slot);
      if (e !== undefined && e.founded === founded) continue;
      // New founding (or slot reuse): a new wid.
      this.put(slot, this.wids.next++, founded);
    }
  }

  put(slot: number, wid: number, founded: number): void {
    const old = this.bySlot.get(slot);
    if (old !== undefined) this.byWid.delete(old.wid);
    const oldSlot = this.byWid.get(wid);
    if (oldSlot !== undefined) this.bySlot.delete(oldSlot);
    this.bySlot.set(slot, { wid, founded });
    this.byWid.set(wid, slot);
    if (wid >= this.wids.next) this.wids.next = wid + 1;
  }
}

/** `wids`: a counter shared by the windows of one world, so faction ids never collide in the shared store (E11). */
export function createLedger(wids: { next: number } = { next: 1 }): FactionLedger {
  return new Ledger(wids);
}

/** Freezes the factions whose seat lies in `rect` (one chunk, window-local, end exclusive). */
export function freezeStrip(
  k: StreamKernel,
  led: FactionLedger,
  store: ChunkStore,
  rect: { x0: number; y0: number; x1: number; y1: number },
): { bases: Uint8Array; factions: number[] } {
  const { x0, y0, x1, y1 } = rect;
  led.sync(k);
  const bases = k.exportBases(x0, y0, x1, y1);

  const seated = k.activeFactionSlots().filter((s) => {
    const v = k.views;
    const fx = v.facX[s];
    const fy = v.facY[s];
    return fx >= x0 && fx < x1 && fy >= y0 && fy < y1;
  });

  const wids: number[] = [];
  for (const slot of seated) {
    const wid = led.slotToWid(slot);
    if (wid < 0) continue;

    // Members lose their slot on export, so remember their allegiance first.
    const v = k.views;
    for (let i = 0; i < k.activeAgents; i++) {
      if (v.agKind[i] !== 0 && v.agSocial[i] === SOC_SOCIETY && v.agGroup[i] === slot) {
        store.putAllegiance(v.agUid[i] >>> 0, wid);
      }
    }

    const rec = k.exportFaction(slot, x0, y0);
    if (rec === null) continue;

    // The stored copy drops the slot-indexed relations and remaps the slot-indexed war target and
    // republic. Relations are stored by world id in a tail instead. The exported record is a copy,
    // so the kernel clearing this faction's claims (exportFaction) does not affect it.
    const tail: Array<{ wid: number; row: number; col: number }> = [];
    for (let j = 0; j < MAX_FACTIONS; j++) {
      if (j === slot) continue;
      const row = (rec[OFF_REL_ROW + j] << 24) >> 24;
      const col = (rec[OFF_REL_COL + j] << 24) >> 24;
      if (row === 0 && col === 0) continue;
      const other = led.slotToWid(j);
      if (other < 0) continue;
      tail.push({ wid: other, row, col });
    }
    const wt = rec[OFF_WAR_TARGET];
    const warWid = wt < MAX_FACTIONS ? Math.max(0, led.slotToWid(wt)) : 0;

    const out = new Uint8Array(REC + 1 + tail.length * TAIL_ENTRY + 4);
    out.set(rec, 0);
    out.fill(0, OFF_REL_ROW, OFF_REL_COL + MAX_FACTIONS);
    out[OFF_WAR_TARGET] = NONE;
    out[OFF_REPUBLIC] = NONE;
    out[REC] = tail.length;
    const dv = new DataView(out.buffer);
    let p = REC + 1;
    for (const t of tail) {
      dv.setUint32(p, t.wid >>> 0, true);
      dv.setInt8(p + 4, t.row);
      dv.setInt8(p + 5, t.col);
      p += TAIL_ENTRY;
    }
    dv.setUint32(p, warWid >>> 0, true);

    store.putFaction(wid, out);
    wids.push(wid);
  }

  // The seated factions are gone from the window now: drop their mappings.
  led.sync(k);
  return { bases, factions: wids };
}

/** Restores one chunk's bases and the factions frozen with it, then re-attaches allegiances. */
export function restoreStrip(
  k: StreamKernel,
  led: FactionLedger,
  store: ChunkStore,
  delta: ChunkDelta | null,
  chunkOx: number,
  chunkOy: number,
): void {
  if (delta === null) return;
  led.sync(k);
  if (delta.bases.length > 0) k.importBases(delta.bases, chunkOx, chunkOy);

  for (const wid of delta.factions) {
    const stored = store.faction(wid);
    if (stored === null) continue;

    const n = stored[REC];
    const sv = new DataView(stored.buffer, stored.byteOffset, stored.byteLength);
    const warWid = sv.getUint32(REC + 1 + n * TAIL_ENTRY, true);

    const rec = new Uint8Array(REC);
    rec.set(stored.subarray(0, REC));
    let p = REC + 1;
    for (let i = 0; i < n; i++) {
      const otherWid = sv.getUint32(p, true);
      const s = led.widToSlot(otherWid);
      if (s >= 0) {
        rec[OFF_REL_ROW + s] = stored[p + 4];
        rec[OFF_REL_COL + s] = stored[p + 5];
      }
      p += TAIL_ENTRY;
    }
    const ws = warWid > 0 ? led.widToSlot(warWid) : -1;
    rec[OFF_WAR_TARGET] = ws >= 0 ? ws : NONE;
    rec[OFF_REPUBLIC] = NONE;

    const slot = k.importFaction(rec, chunkOx, chunkOy);
    if (slot < 0) continue;
    if (led instanceof Ledger) {
      const founded = k.views.facFounded[slot] >>> 0;
      led.put(slot, wid, founded);
    }
    store.dropFaction(wid);
  }

  reattachAllegiances(k, led, store);
}

/** Solo agents whose stored allegiance faction is resident rejoin it (social 2, group = slot). */
export function reattachAllegiances(k: StreamKernel, led: FactionLedger, store: ChunkStore): void {
  const v = k.views;
  const n = k.activeAgents;
  for (let i = 0; i < n; i++) {
    if (v.agKind[i] === 0 || v.agSocial[i] !== 0) continue;
    const uid = v.agUid[i] >>> 0;
    const wid = store.takeAllegiance(uid);
    if (wid === undefined) continue;
    const slot = led.widToSlot(wid);
    if (slot < 0) {
      store.putAllegiance(uid, wid);
      continue;
    }
    v.agSocial[i] = SOC_SOCIETY;
    v.agGroup[i] = slot;
  }
}
