// The save registry (docs/roadmaps/gta-refactor-review.md, 4.2): one `defineStore` per progress key. It states whether the
// key syncs to the cloud, validates on load, and tells the cloud save when it changed, so the 37 hand-rolled load/save
// pairs and the hand-kept GTA_SAVE_KEYS list can be derived from one registry.
import { notifySaveChanged } from './saveHook';

export type StoreKey = `gta-${string}`;
export type StoreSync = 'cloud' | 'device';
export type StoreStorage = Pick<Storage, 'getItem' | 'setItem'>;

export interface StoreOpts<T> {
  key: StoreKey;
  /** Must be stated; there is no default. 'cloud' keys are exported, imported and mirrored to the cloud save. */
  sync: StoreSync;
  fallback: () => T;
  /** Validate or migrate the parsed JSON from an older shape; throw or return the fallback for garbage. */
  parse?: (raw: unknown) => T;
  /** How two device copies of a cloud key combine (null / absent: the newer side wins). */
  merge?: (a: string, b: string) => string;
  /** Tests pass a fake; default is localStorage. */
  storage?: StoreStorage;
}

export interface Store<T> {
  readonly key: StoreKey;
  readonly sync: StoreSync;
  readonly merge?: (a: string, b: string) => string;
  load(): T;
  save(value: T): void;
}

const registry = new Map<StoreKey, Store<unknown>>();

export function defineStore<T>(opts: StoreOpts<T>): Store<T> {
  const storage = (): StoreStorage | undefined => opts.storage ?? (typeof localStorage !== 'undefined' ? localStorage : undefined);
  const store: Store<T> = {
    key: opts.key,
    sync: opts.sync,
    merge: opts.merge,
    load() {
      try {
        const raw = storage()?.getItem(opts.key);
        if (raw === null || raw === undefined) return opts.fallback();
        const json: unknown = JSON.parse(raw);
        return opts.parse ? opts.parse(json) : (json as T);
      } catch {
        return opts.fallback();
      }
    },
    save(value) {
      try {
        storage()?.setItem(opts.key, JSON.stringify(value));
        if (opts.sync === 'cloud') notifySaveChanged();
      } catch {
        // storage blocked or full: the value lives in memory only
      }
    },
  };
  registry.set(opts.key, store as Store<unknown>);
  return store;
}

/** Every store defined so far. */
export function registeredStores(): Store<unknown>[] {
  return [...registry.values()];
}

/** The keys of every registered store with sync 'cloud' (what GTA_SAVE_KEYS will derive from once all stores are adopted). */
export function cloudStoreKeys(): StoreKey[] {
  return registeredStores().filter((s) => s.sync === 'cloud').map((s) => s.key);
}
