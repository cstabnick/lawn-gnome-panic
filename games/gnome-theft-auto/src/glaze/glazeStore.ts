// What the player owns at Pay 'n' Glaze: one saved Loadout per vehicle model (VehicleKind), kept in this browser.
// Saved as one JSON object under GLAZE_SAVE_KEY: { [kind]: encodeLoadout code }. Blocked storage or a corrupt save gives an empty store.
import { decodeLoadout, encodeLoadout, normalizeLoadout, type Loadout } from '@lawn/glaze';
import type { VehicleKind } from '../types';
import { notifySaveChanged } from '../save/saveHook';

/**
 * The vehicle models Pay 'n' Glaze can dress (a @lawn/glaze rig, vehicles.ts `dressed`): every ground vehicle a dealer sells,
 * plus the story mowers. Each has hand-tuned mounts (glazeMounts.ts, glazeMountsEuro.ts, glazeMountsOdd.ts). A ground kind
 * left out (the taxi and the job trucks, the Dewdrop, boards and sleds) has no rig: the shop offers it Repair and Handling only
 * (glazePanels.ts glazePanelsFor). G7#3.
 */
export const GLAZE_KINDS: readonly VehicleKind[] = [
  'push-bike', 'ride-on', 'zero-turn', 'combine', 'lowrider', 'boot-float', 'snail-coach', 'mulch-spreader', 'hoa-van',
  // Odd rides, the golf cart and the dirt bike (glazeMountsOdd.ts).
  'pot-rod', 'lawn-roller', 'teacup-trundler', 'barrow-buggy', 'golf-cart', 'dirt-bike',
  // European rides (E29) and the E31 rides (glazeMountsEuro.ts).
  'euro-hatch', 'deux-pots', 'wespa', 'baguette-trike', 'crepe-van', 'ranger-buggy', 'shell-camper', 'cone-van',
];

/** True for a ground model Pay 'n' Glaze dresses (it has a rig and mounts: every tab). */
export function isGlazeKind(kind: VehicleKind): boolean {
  return GLAZE_KINDS.includes(kind);
}

/** Boats and aircraft the Wingwright's Slipway paints (craft/craftShop.ts): their owned look (only `paint` matters) is saved
 *  here like a Pay 'n' Glaze loadout. They have no @lawn/glaze rig; vehicles.ts setVehicleLook re-tints their prefab instead.
 *  Kept apart from GLAZE_KINDS, which means "rigged ground vehicle" to the shop, the mounts and the handling tests. */
export const CRAFT_GLAZE_KINDS: readonly VehicleKind[] = [
  'walnut-dinghy', 'gravy-boat', 'clog-cruiser', 'watering-can-steamer', 'hoa-patrol-boat',
  'plane', 'whirligig', 'hedge-hopper', 'sycamore-copter', 'dandelion-drifter',
];

/** True for a boat or aircraft the Slipway paints. */
export function isCraftKind(kind: VehicleKind): boolean {
  return CRAFT_GLAZE_KINDS.includes(kind);
}

/** The localStorage key the owned loadouts live under (also exported by the save bundle, see saveIO.ts). */
export const GLAZE_SAVE_KEY = 'gta-glaze-v1';

interface GlazeStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const owned = new Map<VehicleKind, Loadout>();
const listeners = new Set<(kind: VehicleKind) => void>();

function defaultStorage(): GlazeStorage | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

let backend: GlazeStorage | null = defaultStorage();

function isSavedKind(kind: string): kind is VehicleKind {
  return (GLAZE_KINDS as readonly string[]).includes(kind) || (CRAFT_GLAZE_KINDS as readonly string[]).includes(kind);
}

/** Fill `owned` from the backend. Never throws: unreadable or garbage data leaves the store empty for that part. */
function load(): void {
  owned.clear();
  if (!backend) return;
  let parsed: unknown;
  try {
    const raw = backend.getItem(GLAZE_SAVE_KEY);
    if (raw === null) return;
    parsed = JSON.parse(raw);
  } catch {
    return;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return;
  for (const [kind, code] of Object.entries(parsed as Record<string, unknown>)) {
    if (!isSavedKind(kind) || typeof code !== 'string') continue;
    const l = decodeLoadout(code);
    if (l) owned.set(kind, l);
  }
}

/** Write `owned` to the backend. Storage may be blocked: a failed write is ignored (the change still holds this visit). */
function persist(): void {
  if (!backend) return;
  const out: Partial<Record<VehicleKind, string>> = {};
  for (const [kind, l] of owned) out[kind] = encodeLoadout(l);
  try {
    backend.setItem(GLAZE_SAVE_KEY, JSON.stringify(out));
    notifySaveChanged();
  } catch {
    // storage may be full or blocked
  }
}

load();

/** The saved loadout for a vehicle model, or null when the player never bought anything for it. */
export function ownedLoadout(kind: VehicleKind): Loadout | null {
  return owned.get(kind) ?? null;
}

/** Save (and normalise) the loadout the player now owns for a model. */
export function saveOwnedLoadout(kind: VehicleKind, l: Loadout): void {
  owned.set(kind, normalizeLoadout(l));
  persist();
  for (const cb of listeners) cb(kind);
}

export function clearOwnedLoadout(kind: VehicleKind): void {
  owned.delete(kind);
  persist();
  for (const cb of listeners) cb(kind);
}

/** Be told when a model's owned loadout changes. Returns the unsubscribe function. */
export function onOwnedChange(cb: (kind: VehicleKind) => void): () => void {
  listeners.add(cb);
  return () => { listeners.delete(cb); };
}

/** Tests only: swap the storage backend (null = none) and reload from it, so tests need no localStorage. */
export function glazeStorageForTest(s: GlazeStorage | null): void {
  backend = s;
  load();
}
