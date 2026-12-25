// The deeds: which estates (Hangar Two 'air', the Mossbank Boathouse 'water') the player has bought. Pure data + localStorage.
import { defineStore } from '../save/store';
import type { DeedStore, EstateKind, EstatesSave, LockupStorage, StorageKind } from './types';

/** localStorage when the browser exposes it and it is not blocked; null otherwise. */
function defaultStorage(): LockupStorage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function isObj(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === 'object' && !Array.isArray(x);
}

function noneOwned(): EstatesSave {
  return { v: 1, owned: { air: false, water: false } };
}

/** The owned flags from the parsed save. Garbage means nothing owned. */
function parseOwned(parsed: unknown): EstatesSave {
  const out = noneOwned();
  if (!isObj(parsed) || parsed.v !== 1 || !isObj(parsed.owned)) return out;
  const flags = parsed.owned;
  for (const kind of ['air', 'water'] as const) {
    if (flags[kind] === true) out.owned[kind] = true;
  }
  return out;
}

export function createDeedStore(storage: LockupStorage | null = defaultStorage()): DeedStore {
  // No storage (null) persists nothing; otherwise the save goes through the registry store (key 'gta-estates-v1').
  const store = storage ? defineStore<EstatesSave>({
    key: 'gta-estates-v1',
    sync: 'cloud',
    fallback: noneOwned,
    parse: parseOwned,
    storage,
  }) : null;
  const owned: Record<EstateKind, boolean> = (store ? store.load() : noneOwned()).owned;
  const listeners = new Set<() => void>();

  /** Write the flags (when there is storage), then call the listeners. store.save swallows storage errors. */
  function persist(): void {
    const save: EstatesSave = { v: 1, owned: { air: owned.air, water: owned.water } };
    store?.save(save);
    for (const cb of listeners) cb();
  }

  return {
    owns(kind: StorageKind): boolean {
      if (kind === 'ground') return true;
      return owned[kind];
    },

    grant(kind: EstateKind): boolean {
      if (owned[kind]) return false;
      owned[kind] = true;
      persist();
      return true;
    },

    revoke(kind: EstateKind): boolean {
      if (!owned[kind]) return false;
      owned[kind] = false;
      persist();
      return true;
    },

    onChange(cb: () => void): () => void {
      listeners.add(cb);
      return () => { listeners.delete(cb); };
    },
  };
}
