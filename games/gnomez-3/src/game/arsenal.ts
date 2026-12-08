// The player's weapons for one life: what they own, what is equipped, which attachments sit on which weapon, and
// crafting from Scrap and Gear. Pure data + a localStorage mirror; the arsenal panel (ui/arsenalPanel.ts) drives it.
import type { AttachmentId, Cost, ResolvedWeapon, WeaponId } from '../combat/types';
import { resolveById } from '../combat/resolve';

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

// STUB (foundation): replaced by the arsenal issue.
export function newArsenal(): Arsenal {
  return { owned: ['fist', 'trowel'], equipped: 'trowel', fitted: {}, spare: [] };
}
export function equippedWeapon(a: Arsenal): ResolvedWeapon {
  return resolveById(a.equipped, a.fitted[a.equipped] ?? []);
}
export function equip(a: Arsenal, id: WeaponId): boolean { void a; void id; return false; }
export function cycleWeapon(a: Arsenal, dir: 1 | -1): WeaponId { void dir; return a.equipped; }
export function craftWeapon(a: Arsenal, id: WeaponId, pay: (c: Cost) => boolean): string | null { void a; void id; void pay; return 'not yet'; }
export function craftAttachment(a: Arsenal, id: AttachmentId, pay: (c: Cost) => boolean): string | null { void a; void id; void pay; return 'not yet'; }
export function fit(a: Arsenal, weapon: WeaponId, att: AttachmentId): string | null { void a; void weapon; void att; return 'not yet'; }
export function unfit(a: Arsenal, weapon: WeaponId, att: AttachmentId): boolean { void a; void weapon; void att; return false; }
export function saveArsenal(a: Arsenal, store?: KeyValueStore | null): void { void a; void store; }
export function loadArsenal(store?: KeyValueStore | null): Arsenal | null { void store; return null; }
