// The record of every life the player has led. Stored in localStorage under 'gnomez-3.chronicle' (oldest first, last 200).
// When storage is missing, throws, or is full, the chronicle is kept in memory for this session.

export type SpawnWay = 'fresh' | 'takeover' | 'kiln';

export interface LifeRecord {
  uid: number; name: string; bornTick: number; diedTick: number;
  /** 'shattered' | 'bitten' | 'turned' | 'starved' | 'thirst' | 'unknown' (free text allowed). */
  cause: string;
  folk: number; rank: number; notes: string[];
  spawn: SpawnWay;
  /** Short facts for the chronicle line. */
  stats: { searched: number; putDown: number; daysLived: number };
}

const KEY = 'gnomez-3.chronicle';
const CAP = 200;

/** In-memory copy: the fallback when localStorage is unavailable or refuses a write. */
let memory: LifeRecord[] = [];
let storageBroken = false;

function storage(): Storage | null {
  try {
    const s = globalThis.localStorage;
    return s ?? null;
  } catch {
    return null;
  }
}

function isLife(v: unknown): v is LifeRecord {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Partial<LifeRecord>;
  return typeof r.uid === 'number' && typeof r.name === 'string' && typeof r.cause === 'string'
    && typeof r.stats === 'object' && r.stats !== null;
}

/** Parsed stored lives, [] for malformed data, or null when storage cannot be read. */
function readStored(): LifeRecord[] | null {
  const s = storage();
  if (!s) return null;
  try {
    const raw = s.getItem(KEY);
    if (raw === null) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isLife);
  } catch {
    return null;
  }
}

export function recordLife(life: LifeRecord): void {
  const next = lives();
  next.push(life);
  const trimmed = next.slice(-CAP);
  memory = trimmed;
  const s = storage();
  if (!s) {
    storageBroken = true;
    return;
  }
  try {
    s.setItem(KEY, JSON.stringify(trimmed));
    storageBroken = false;
  } catch {
    storageBroken = true;
  }
}

/** All recorded lives, oldest first. */
export function lives(): LifeRecord[] {
  if (storageBroken) return memory.slice();
  const stored = readStored();
  if (stored === null) return memory.slice();
  return stored;
}

export function clearChronicle(): void {
  memory = [];
  storageBroken = false;
  const s = storage();
  if (!s) return;
  try {
    s.removeItem(KEY);
  } catch {
    storageBroken = true;
  }
}

const SPAWN_LABEL: Record<SpawnWay, string> = { fresh: 'fresh', takeover: 'taken-over', kiln: 'kiln-fired' };

function causePhrase(cause: string): string {
  switch (cause) {
    case 'shattered': return 'Shattered.';
    case 'bitten': return 'Bitten.';
    case 'turned': return 'Turned.';
    case 'bitten and turned': return 'Bitten and turned.';
    case 'starved': return 'Starved.';
    case 'thirst': return 'Died of thirst.';
    case 'unknown': return 'Cause unknown.';
    default: {
      const t = cause.trim();
      if (!t) return 'Cause unknown.';
      const sentence = t.charAt(0).toUpperCase() + t.slice(1);
      return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
    }
  }
}

/** One line for the chronicle, e.g. "Pip Thistlewick, fresh gnome, lasted 2 days. Bitten and turned." */
export function epitaph(life: LifeRecord): string {
  const days = life.stats.daysLived;
  const span = `lasted ${days} ${days === 1 ? 'day' : 'days'}`;
  return `${life.name}, ${SPAWN_LABEL[life.spawn] ?? life.spawn} gnome, ${span}. ${causePhrase(life.cause)}`;
}

export function summarise(all: LifeRecord[]): { count: number; longestDays: number; totalPutDown: number } {
  let longestDays = 0;
  let totalPutDown = 0;
  for (const l of all) {
    if (l.stats.daysLived > longestDays) longestDays = l.stats.daysLived;
    totalPutDown += l.stats.putDown;
  }
  return { count: all.length, longestDays, totalPutDown };
}
