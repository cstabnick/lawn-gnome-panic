// Faction names (E10). Deterministic from the slot and the founding tick; see docs/lore R-297 for the word lists.
const KIND = ['Clay', 'Mortar', 'Twig', 'Dewdrop', 'Kettle', 'Hearth', 'Pebble', 'Lantern', 'Thistle', 'Moss-Free', 'Brick', 'Pigeon'];
const BODY = ['Lot', 'Band', 'Commons', 'Muster', 'Company', 'Hearth', 'Watch', 'Table'];

function hash(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35);
  h ^= h >>> 13;
  h = Math.imul(h, 0x27d4eb2d);
  h ^= h >>> 15;
  return h >>> 0;
}

/** "The Kettle Commons". Same slot and founded tick, same name. */
export function factionName(slot: number, founded: number): string {
  const h = hash(slot + 1, founded >>> 0);
  return `The ${KIND[h % KIND.length]} ${BODY[(h >>> 8) % BODY.length]}`;
}

// ---- Persistent names (E11.7): a restored faction keeps its name even if its founding tick differs after a resume.
const stored = new Map<number, string>();
/** Founding tick a stored name was last confirmed against (absent right after a restore). */
const seenFounded = new Map<number, number>();

export function setFactionNames(names: Record<string, string>): void {
  stored.clear();
  seenFounded.clear();
  if (!names || typeof names !== 'object') return;
  for (const [k, v] of Object.entries(names)) {
    const slot = Number(k);
    if (Number.isInteger(slot) && slot >= 0 && typeof v === 'string' && v) stored.set(slot, v);
  }
}

export function exportFactionNames(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [slot, name] of stored) out[String(slot)] = name;
  return out;
}

export function rememberFactionName(slot: number, name: string): void {
  stored.set(slot, name);
}

/** The name to show: the stored one first; else the deterministic default, which is remembered so a save carries it. */
export function nameOfFaction(slot: number, founded: number): string {
  const f = founded >>> 0;
  const have = stored.get(slot);
  if (have !== undefined) {
    const seen = seenFounded.get(slot);
    if (seen === undefined) { seenFounded.set(slot, f); return have; }
    if (seen === f) return have;
    // The slot was founded again (different tick): a new faction, a new name.
  }
  const name = factionName(slot, f);
  stored.set(slot, name);
  seenFounded.set(slot, f);
  return name;
}
