// E11.7: world saves (WorldSaver in net/api.ts). Container: 'GZ3S', u32 version, u32 JSON length, JSON header (every
// WorldSaveData field but `store`), u32 store length, raw store bytes. Local copy: IndexedDB 'gnomez-3-worlds' (in-memory
// Map where there is no IndexedDB, e.g. vitest). Cloud: only through a RoomSaves the caller injects. NOTE: no default
// RoomSaves is created here, because packages/platform has no `Game` enum value for GnomeZ yet (createRoomSaves would need
// one); once it exists, the caller passes createRoomSaves({ game }) in.
import type { SaveListing, WorldSaveData, WorldSaver } from '../net/api';
import type { RoomSaves } from '@lawn/cloudsave/room';

const MAGIC = [0x47, 0x5a, 0x33, 0x53]; // 'GZ3S'
const VERSION = 1;

export function packSave(d: WorldSaveData): Uint8Array {
  const { store, ...head } = d;
  const json = new TextEncoder().encode(JSON.stringify(head));
  const out = new Uint8Array(4 + 4 + 4 + json.length + 4 + store.length);
  const dv = new DataView(out.buffer);
  out.set(MAGIC, 0);
  dv.setUint32(4, VERSION, true);
  dv.setUint32(8, json.length, true);
  out.set(json, 12);
  dv.setUint32(12 + json.length, store.length, true);
  out.set(store, 16 + json.length);
  return out;
}

export function unpackSave(b: Uint8Array): WorldSaveData {
  if (!(b instanceof Uint8Array) || b.length < 16) throw new Error('Not a GnomeZ 3 world save (too short).');
  for (let i = 0; i < 4; i++) if (b[i] !== MAGIC[i]) throw new Error('Not a GnomeZ 3 world save (bad magic).');
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const ver = dv.getUint32(4, true);
  if (ver !== VERSION) throw new Error(`Unsupported world save version ${ver}.`);
  const jl = dv.getUint32(8, true);
  if (12 + jl + 4 > b.length) throw new Error('World save is truncated (header).');
  let head: Omit<WorldSaveData, 'store'>;
  try {
    head = JSON.parse(new TextDecoder().decode(b.subarray(12, 12 + jl)));
  } catch {
    throw new Error('World save header is corrupt.');
  }
  if (!head || typeof head !== 'object' || typeof head.code !== 'string') throw new Error('World save header is corrupt.');
  const sl = dv.getUint32(12 + jl, true);
  if (16 + jl + sl !== b.length) throw new Error('World save is truncated or has trailing bytes (store).');
  return { ...head, store: b.slice(16 + jl, 16 + jl + sl) };
}

interface LocalRec { data: WorldSaveData; tick: number; savedAt: number; summary: string }

const DB = 'gnomez-3-worlds';
const OS = 'worlds';
const mem = new Map<string, LocalRec>();
let dbp: Promise<IDBDatabase> | null = null;

const hasIdb = (): boolean => typeof indexedDB !== 'undefined';

function openDb(): Promise<IDBDatabase> {
  if (!dbp) {
    dbp = new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(OS);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => { dbp = null; reject(req.error); };
    });
  }
  return dbp;
}

async function idb<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction(OS, mode);
    const req = run(tx.objectStore(OS));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

async function localPut(code: string, rec: LocalRec): Promise<void> {
  if (!hasIdb()) { mem.set(code, rec); return; }
  await idb('readwrite', (s) => s.put(rec, code));
}
async function localGet(code: string): Promise<LocalRec | null> {
  if (!hasIdb()) return mem.get(code) ?? null;
  try {
    const v = await idb<unknown>('readonly', (s) => s.get(code));
    return v && typeof v === 'object' ? (v as LocalRec) : null;
  } catch { return null; }
}
async function localAll(): Promise<LocalRec[]> {
  if (!hasIdb()) return [...mem.values()];
  try {
    const v = await idb<unknown[]>('readonly', (s) => s.getAll());
    return (v ?? []).filter((r): r is LocalRec => !!r && typeof r === 'object');
  } catch { return []; }
}

function summaryOf(d: WorldSaveData): string {
  const day = Math.floor(d.tick / 1440) + 1;
  const n = d.seats.length + (d.hostPos ? 1 : 0);
  return `Day ${day}, ${n} player${n === 1 ? '' : 's'}`;
}

/** Local IndexedDB always; cloud (RoomSaves) only when injected. */
export function createWorldSaver(opts?: { rooms?: RoomSaves }): WorldSaver {
  const rooms = opts?.rooms;
  return {
    async save(d) {
      const summary = summaryOf(d);
      try {
        await localPut(d.code, { data: d, tick: d.tick, savedAt: d.savedAt, summary });
      } catch { return false; }
      if (rooms) {
        try {
          if (rooms.available()) await rooms.push(d.code, packSave(d), d.tick, summary); // too-big / stale never fail the local save
        } catch { /* cloud is best effort */ }
      }
      return true;
    },
    async load(code) {
      const local = await localGet(code);
      let best: WorldSaveData | null = local ? local.data : null;
      if (rooms) {
        try {
          if (rooms.available()) {
            const c = await rooms.pull(code);
            if (c && (!best || c.tick > best.tick)) best = unpackSave(c.data);
          }
        } catch { /* unreadable or offline cloud copy: keep the local one */ }
      }
      return best;
    },
    async list() {
      const all = await localAll();
      return all
        .map((r): SaveListing => ({ code: r.data.code, tick: r.tick, savedAt: r.savedAt, summary: r.summary }))
        .sort((a, b) => b.savedAt - a.savedAt);
    },
  };
}
