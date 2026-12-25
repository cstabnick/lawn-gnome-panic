// The tuning the player owns per boat / aircraft model: one JSON object { [kind]: CraftTune } under CRAFT_TUNE_KEY, kept in
// this browser (and carried by the cloud save via saveHook). Blocked storage or a corrupt save gives an empty store.
import type { CraftTune } from './model';
import type { VehicleKind } from '../types';
import { VEHICLES } from '../config';
import { defineStore, type Store } from '../save/store';
import { NO_TUNE, clampTune } from './tuning';

export const CRAFT_TUNE_KEY = 'gta-craft-tune-v1';

export interface TuneStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }

/** The saved shape: only the models with a non-stock tune. */
type TuneSave = Partial<Record<VehicleKind, CraftTune>>;

const owned = new Map<VehicleKind, CraftTune>();
const listeners = new Set<(kind: VehicleKind) => void>();

function defaultStorage(): TuneStorage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

let backend: TuneStorage | null = defaultStorage();

function isTuneKind(kind: string): kind is VehicleKind {
  return Object.prototype.hasOwnProperty.call(VEHICLES, kind);
}

function isZeroTune(t: CraftTune): boolean {
  return t.engine === 0 && t.topSpeed === 0 && t.handling === 0 && t.lift === 0;
}

/** Validate the parsed save: unknown models and stock tunes are dropped, the rest clamped. Garbage gives no tunes. */
function parseTunes(parsed: unknown): TuneSave {
  const out: TuneSave = {};
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return out;
  for (const [kind, t] of Object.entries(parsed as Record<string, unknown>)) {
    if (!isTuneKind(kind) || !t || typeof t !== 'object') continue;
    const c = clampTune(t);
    if (!isZeroTune(c)) out[kind] = c;
  }
  return out;
}

/** The registry store on the current backend (null = no storage at all). */
function tuneStore(): Store<TuneSave> | null {
  if (!backend) return null;
  return defineStore<TuneSave>({
    key: 'gta-craft-tune-v1',
    sync: 'cloud',
    fallback: () => ({}),
    parse: parseTunes,
    storage: backend,
  });
}

/** Fill `owned` from the backend. Never throws: unreadable or garbage data leaves the store empty for that part. */
function load(): void {
  owned.clear();
  const saved = tuneStore()?.load() ?? {};
  for (const [kind, t] of Object.entries(saved)) {
    if (isTuneKind(kind) && t) owned.set(kind, t);
  }
}

/** Write `owned` to the backend. Storage may be blocked: a failed write is ignored (the change still holds this visit). */
function persist(): void {
  const store = tuneStore();
  if (!store) return;
  const out: TuneSave = {};
  for (const [kind, t] of owned) out[kind] = { ...t };
  store.save(out);
}

load();

/** The owned tune for a boat or aircraft model (a copy; stock when none is saved). */
export function getCraftTune(kind: VehicleKind): CraftTune {
  const t = owned.get(kind);
  return t ? { ...t } : { ...NO_TUNE };
}

/** Save the tune the player now owns for a model. All stock deletes the entry. */
export function saveCraftTune(kind: VehicleKind, t: CraftTune): void {
  const c = clampTune(t);
  if (isZeroTune(c)) owned.delete(kind);
  else owned.set(kind, c);
  persist();
  for (const cb of listeners) cb(kind);
}

/** Be told when a model's owned tune changes. Returns the unsubscribe function. */
export function onCraftTuneChange(cb: (kind: VehicleKind) => void): () => void {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

/** Tests only: swap the storage backend (null = none) and reload from it, so tests need no localStorage. */
export function craftTuneStorageForTest(s: TuneStorage | null): void {
  backend = s;
  load();
}
