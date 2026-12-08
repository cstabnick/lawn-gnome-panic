// The player's weapons for one life: what they own, what is equipped, which attachments sit on which weapon, and
// crafting from Scrap and Gear. Pure data + a localStorage mirror; the arsenal panel (ui/arsenalPanel.ts) drives it.
import type { AttachmentId, Cost, ResolvedWeapon, WeaponId } from '../combat/types';
import { ATTACHMENT_IDS, WEAPON_IDS } from '../combat/types';
import { ATTACHMENTS, WEAPONS } from '../combat/catalog';
import { attachProblem, resolveById } from '../combat/resolve';

export const ARSENAL_KEY = 'gnomez-3.arsenal.v1';

export interface Arsenal {
  /** Weapons owned, always including 'fist'. */
  owned: WeaponId[];
  equipped: WeaponId;
  /** Attachments fitted on each weapon. */
  fitted: Partial<Record<WeaponId, AttachmentId[]>>;
  /** Attachments crafted but not on any weapon. */
  spare: AttachmentId[];
}

export interface KeyValueStore { getItem(key: string): string | null; setItem(key: string, value: string): void }

const MAX_FITTED_PER_WEAPON = 3;
const MAX_SPARE = 50;

/** The browser's localStorage, or null when there is none (node tests, private modes that throw). */
function browserStore(): KeyValueStore | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function newArsenal(): Arsenal {
  return { owned: ['fist', 'trowel'], equipped: 'trowel', fitted: {}, spare: [] };
}

export function equippedWeapon(a: Arsenal): ResolvedWeapon {
  const id = a.owned.includes(a.equipped) ? a.equipped : 'fist';
  return resolveById(id, a.fitted[id] ?? []);
}

/** Equip an owned weapon. False (and no change) when it is not owned. */
export function equip(a: Arsenal, id: WeaponId): boolean {
  if (!a.owned.includes(id)) return false;
  a.equipped = id;
  return true;
}

/** Equip the next (dir 1) or previous (dir -1) owned weapon in WEAPON_IDS order, wrapping. Returns the new equipped id. */
export function cycleWeapon(a: Arsenal, dir: 1 | -1): WeaponId {
  const list = WEAPON_IDS.filter((w) => a.owned.includes(w));
  if (list.length === 0) return a.equipped;
  const here = Math.max(0, list.indexOf(a.equipped));
  const next = list[(here + dir + list.length) % list.length];
  a.equipped = next;
  return next;
}

/** Craft a weapon from its recipe. Null on success (owned, not equipped); otherwise the message to show the player. */
export function craftWeapon(a: Arsenal, id: WeaponId, pay: (c: Cost) => boolean): string | null {
  if (a.owned.includes(id)) return 'You already have one.';
  const recipe = WEAPONS[id].recipe;
  if (!recipe) return 'Cannot be made.';
  if (!pay(recipe)) return 'Not enough scrap or gear.';
  a.owned = WEAPON_IDS.filter((w) => w === id || a.owned.includes(w));
  return null;
}

/** Craft an attachment into the spare pile. Several of one kind may exist. */
export function craftAttachment(a: Arsenal, id: AttachmentId, pay: (c: Cost) => boolean): string | null {
  if (!pay(ATTACHMENTS[id].recipe)) return 'Not enough scrap or gear.';
  a.spare.push(id);
  return null;
}

/** Move one spare attachment onto a weapon. Null on success; otherwise the reason to show the player. */
export function fit(a: Arsenal, weapon: WeaponId, att: AttachmentId): string | null {
  if (!a.owned.includes(weapon)) return 'You do not have that.';
  const at = a.spare.indexOf(att);
  if (at < 0) return 'Make one first.';
  const current = a.fitted[weapon] ?? [];
  const problem = attachProblem(weapon, current, att);
  if (problem) return problem;
  a.spare.splice(at, 1);
  a.fitted[weapon] = [...current, att];
  return null;
}

/** Take one attachment off a weapon back into spare. False when it was not fitted there. */
export function unfit(a: Arsenal, weapon: WeaponId, att: AttachmentId): boolean {
  const current = a.fitted[weapon] ?? [];
  const at = current.indexOf(att);
  if (at < 0) return false;
  a.fitted[weapon] = current.filter((_, i) => i !== at);
  a.spare.push(att);
  return true;
}

/** Mirror the arsenal to a store (localStorage by default). Errors are swallowed: the game must not stop on a full disk. */
export function saveArsenal(a: Arsenal, store: KeyValueStore | null = browserStore()): void {
  if (!store) return;
  try {
    store.setItem(ARSENAL_KEY, JSON.stringify(a));
  } catch {
    // quota or privacy mode: keep playing without the mirror
  }
}

/** Read the mirror back, repairing bad fields. Null when missing, unparsable, or not an object. */
export function loadArsenal(store: KeyValueStore | null = browserStore()): Arsenal | null {
  if (!store) return null;
  let raw: string | null;
  try {
    raw = store.getItem(ARSENAL_KEY);
  } catch {
    return null;
  }
  if (raw == null) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const o = data as Record<string, unknown>;

  const knownWeapons = (v: unknown): WeaponId[] =>
    Array.isArray(v) ? (v.filter((x) => (WEAPON_IDS as readonly unknown[]).includes(x)) as WeaponId[]) : [];
  const knownAttachments = (v: unknown): AttachmentId[] =>
    Array.isArray(v) ? (v.filter((x) => (ATTACHMENT_IDS as readonly unknown[]).includes(x)) as AttachmentId[]) : [];

  const ownedSet = new Set<WeaponId>(knownWeapons(o.owned));
  ownedSet.add('fist');
  const owned = WEAPON_IDS.filter((w) => ownedSet.has(w));

  const equipped = (WEAPON_IDS as readonly unknown[]).includes(o.equipped) && owned.includes(o.equipped as WeaponId)
    ? (o.equipped as WeaponId)
    : 'fist';

  const fitted: Partial<Record<WeaponId, AttachmentId[]>> = {};
  const rawFitted = o.fitted && typeof o.fitted === 'object' && !Array.isArray(o.fitted)
    ? (o.fitted as Record<string, unknown>)
    : {};
  for (const w of WEAPON_IDS) {
    const list = knownAttachments(rawFitted[w]).slice(0, MAX_FITTED_PER_WEAPON);
    if (list.length > 0) fitted[w] = list;
  }

  const spare = knownAttachments(o.spare).slice(0, MAX_SPARE);

  return { owned, equipped, fitted, spare };
}
