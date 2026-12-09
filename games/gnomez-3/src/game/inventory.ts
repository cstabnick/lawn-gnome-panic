// Carried items and their use against the kernel planes (E6.1).
// Kernel-backed items (food, water, meds, mats, gear) live in the player agent's inv planes when a
// ctx is given; without a ctx they fall back to Inventory.items. Everything else lives in Inventory.items.
import type { KernelViews, StreamKernel } from '../sim/kernelStream';
import { MOVE, REPEL, SERUM } from '../config';
import { playerSlot } from './playerAgent';
import { bleedOf, bodyBandage, bodyDentist, bodyMeds, hasToothache, partValue } from './body';
import { MAIN_PARTS, PART_FULL } from './bodyParts';

export type ItemId = 'food' | 'water' | 'meds' | 'bandage' | 'pliers' | 'serum' | 'sourgrass' | 'torch' | 'candle' | 'brazier' | 'black-dew' | 'mats' | 'gear';

/** Kernel-backed items live in the agent's inv planes (agInvFood/Water/Meds/Mats/Gear); the rest live in Inventory.items. */
export const KERNEL_ITEMS: readonly ItemId[] = ['food', 'water', 'meds', 'mats', 'gear'];

export interface Inventory {
  items: Partial<Record<ItemId, number>>;
  /** burn left in ticks of the lit carried torch (0 = none lit) */
  torchLit: number;
}

export interface ItemInfo { id: ItemId; name: string; kg: number; max: number; prefab: string; about: string }

export const ITEM_INFO: Record<ItemId, ItemInfo> = {
  food: { id: 'food', name: 'Food', kg: 0.5, max: 12, prefab: 'bread-loaf', about: 'Bread for a hungry gnome.' },
  water: { id: 'water', name: 'Water', kg: 0.5, max: 12, prefab: 'glaze-pot', about: 'Clean-ish water in a glazed pot.' },
  meds: { id: 'meds', name: 'Meds', kg: 0.2, max: 6, prefab: 'glaze-pot', about: 'Treats infection, if taken in time.' },
  bandage: { id: 'bandage', name: 'Mending wrap', kg: 0.1, max: 8, prefab: 'rag', about: 'Binds a crack. Stops the clay dust running.' },
  pliers: { id: 'pliers', name: 'Tooth pliers', kg: 0.3, max: 1, prefab: 'gz3-tooth-pliers', about: 'For a bad tooth. You will not talk for a while after.' },
  serum: { id: 'serum', name: 'Sourdraught', kg: 0.4, max: 4, prefab: 'sourdraught-flask', about: 'Freezes infection for a while. Costs food and drink.' },
  sourgrass: { id: 'sourgrass', name: 'Sourgrass bundle', kg: 0.3, max: 10, prefab: 'sourgrass-bundle', about: 'A one-use torch. Lights the carried torch.' },
  torch: { id: 'torch', name: 'Sourgrass torch', kg: 0.6, max: 3, prefab: 'sourgrass-torch', about: 'Burns for a while and keeps the Hatless off you.' },
  candle: { id: 'candle', name: 'Sourgrass candle', kg: 0.2, max: 6, prefab: 'sourgrass-candle', about: 'Set it down for a small camp edge that the Hatless avoid.' },
  brazier: { id: 'brazier', name: 'Sourgrass brazier', kg: 3, max: 1, prefab: 'sourgrass-brazier', about: 'Set it down for a wide ring the Hatless will not cross.' },
  'black-dew': { id: 'black-dew', name: 'Black Dew', kg: 1, max: 4, prefab: 'black-dew-can', about: 'Fuel for a vehicle.' },
  mats: { id: 'mats', name: 'Scrap', kg: 0.4, max: 12, prefab: 'scrap-tools', about: 'Materials for building.' },
  gear: { id: 'gear', name: 'Gear', kg: 0.3, max: 10, prefab: 'scrap-tools', about: 'Tools and spare parts.' },
};

export interface UseCtx { views: KernelViews; kernel: Pick<StreamKernel, 'setSerum' | 'placeRepel'>; uid: number; /** player window-local tile */ tileX: number; tileY: number }

export type Ctx = { views: KernelViews; uid: number };

const EAT_HUNGER = 46;
const EAT_HP = 6;
const DRINK_THIRST = 48;
const MEDS_HP = 20;
const MEDS_TOO_LATE = 180;
const CANDLE_RADIUS_TILES = 2;
const FULL_STRENGTH = 255;
const SERUM_TICKS_PER_UNIT = 8;
const ITEM_IDS = Object.keys(ITEM_INFO) as ItemId[];

export function createInventory(): Inventory {
  return { items: {}, torchLit: 0 };
}

function isKernelItem(item: ItemId): boolean {
  return (KERNEL_ITEMS as readonly ItemId[]).includes(item);
}

function planeOf(views: KernelViews, item: ItemId): Uint8Array | null {
  switch (item) {
    case 'food': return views.agInvFood;
    case 'water': return views.agInvWater;
    case 'meds': return views.agInvMeds;
    case 'mats': return views.agInvMats;
    case 'gear': return views.agInvGear;
    default: return null;
  }
}

interface Store { read(): number; write(v: number): void }

/** Where an item's count lives, or null when the kernel plane cannot be reached (no agent for uid). */
function storeFor(inv: Inventory, item: ItemId, ctx?: Ctx): Store | null {
  if (ctx && isKernelItem(item)) {
    const plane = planeOf(ctx.views, item);
    const slot = playerSlot(ctx.views, ctx.uid);
    if (!plane || slot < 0) return null;
    return { read: () => plane[slot], write: (v) => { plane[slot] = v; } };
  }
  return { read: () => inv.items[item] ?? 0, write: (v) => { inv.items[item] = v; } };
}

export function count(inv: Inventory, item: ItemId, ctx?: Ctx): number {
  const s = storeFor(inv, item, ctx);
  return s ? s.read() : 0;
}

/** Returns how many fit: capped by ITEM_INFO.max and by the carry limit (MOVE.loadKgMax). */
export function add(inv: Inventory, item: ItemId, n: number, ctx?: Ctx): number {
  const s = storeFor(inv, item, ctx);
  if (!s) return 0;
  const info = ITEM_INFO[item];
  const want = Math.max(0, Math.floor(n));
  const have = s.read();
  const byMax = Math.max(0, info.max - have);
  const spareKg = MOVE.loadKgMax - weightKg(inv, ctx) + 1e-9;
  const byWeight = info.kg > 0 ? Math.max(0, Math.floor(spareKg / info.kg)) : want;
  const fit = Math.min(want, byMax, byWeight);
  if (fit > 0) s.write(have + fit);
  return fit;
}

/** Returns how many were removed. */
export function remove(inv: Inventory, item: ItemId, n: number, ctx?: Ctx): number {
  const s = storeFor(inv, item, ctx);
  if (!s) return 0;
  const have = s.read();
  const out = Math.min(have, Math.max(0, Math.floor(n)));
  if (out > 0) s.write(have - out);
  return out;
}

export function weightKg(inv: Inventory, ctx?: Ctx): number {
  let kg = 0;
  for (const id of ITEM_IDS) kg += count(inv, id, ctx) * ITEM_INFO[id].kg;
  return kg;
}

type UseResult = { ok: boolean; message: string };

/** A bleed, or any main part below full health. */
function hasWounds(body: Uint8Array, slot: number): boolean {
  if (bleedOf(body, slot) > 0) return true;
  for (const p of MAIN_PARTS) if (partValue(body, slot, p) < PART_FULL) return true;
  return false;
}

function fail(message: string): UseResult {
  return { ok: false, message };
}

function ok(message: string): UseResult {
  return { ok: true, message };
}

export function use(inv: Inventory, item: ItemId, ctx: UseCtx): UseResult {
  const views = ctx.views;
  const slot = playerSlot(views, ctx.uid);
  if (slot < 0) return fail('You are not in the world.');
  const info = ITEM_INFO[item];
  if (count(inv, item, ctx) < 1) return fail(`You are not carrying ${info.name.toLowerCase()}.`);

  switch (item) {
    case 'food': {
      remove(inv, 'food', 1, ctx);
      views.agHunger[slot] = Math.min(100, views.agHunger[slot] + EAT_HUNGER);
      views.agHp[slot] = Math.min(100, views.agHp[slot] + EAT_HP);
      return ok('You eat. Hunger eases.');
    }
    case 'water': {
      remove(inv, 'water', 1, ctx);
      views.agThirst[slot] = Math.min(100, views.agThirst[slot] + DRINK_THIRST);
      return ok('You drink. Thirst eases.');
    }
    case 'meds': {
      // Treats an infection (while it is still early) and/or wounds (bleed, hurt main parts). One meds either way.
      const infection = views.agInfection[slot];
      const curable = infection > 0 && infection < MEDS_TOO_LATE;
      const wounded = hasWounds(views.body, slot);
      if (infection === 0 && !wounded) return fail('nothing to treat');
      if (infection > 0 && !curable && !wounded) return fail('too late for meds');
      remove(inv, 'meds', 1, ctx);
      if (wounded) bodyMeds(views.body, slot);
      if (curable) {
        views.agInfection[slot] = 0;
        views.agHp[slot] = Math.min(100, views.agHp[slot] + MEDS_HP);
        return ok('The meds take. The infection is gone.');
      }
      return ok('The meds dull the pain. Cracks close a little.');
    }
    case 'bandage': {
      if (bleedOf(views.body, slot) === 0) return fail('no crack to bind');
      remove(inv, 'bandage', 1, ctx);
      bodyBandage(views.body, slot);
      return ok('You bind the crack. The dust stops.');
    }
    case 'pliers': {
      // Not used up: the pliers stay in the pack.
      if (!hasToothache(views.body, slot)) return fail('no bad tooth');
      bodyDentist(views.body, slot);
      return ok('You pull the bad tooth. Your mouth is numb: no talking for a while.');
    }
    case 'serum': {
      remove(inv, 'serum', 1, ctx);
      ctx.kernel.setSerum(slot, Math.round(SERUM.freezeTicks / SERUM_TICKS_PER_UNIT));
      return ok('Disgusting. The moss stops for a while.');
    }
    case 'sourgrass': {
      if (inv.torchLit > 0) return fail('already lit');
      remove(inv, 'sourgrass', 1, ctx);
      inv.torchLit = REPEL.torchBurnTicks;
      return ok('The bundle catches. The torch is lit.');
    }
    case 'torch': {
      if (inv.torchLit > 0) return fail('already lit');
      remove(inv, 'torch', 1, ctx);
      inv.torchLit = REPEL.torchBurnTicks;
      return ok('The torch is lit.');
    }
    case 'candle': {
      remove(inv, 'candle', 1, ctx);
      ctx.kernel.placeRepel(ctx.tileX, ctx.tileY, CANDLE_RADIUS_TILES, FULL_STRENGTH);
      return ok('You set the candle down. The Hatless keep back.');
    }
    case 'brazier': {
      remove(inv, 'brazier', 1, ctx);
      ctx.kernel.placeRepel(ctx.tileX, ctx.tileY, REPEL.brazierRadiusTiles, FULL_STRENGTH);
      return ok('You set the brazier down. The ring is lit.');
    }
    case 'black-dew':
      return fail('Fuel for a vehicle.');
    case 'mats':
      return fail('Materials for building.');
    case 'gear':
      return fail('Tools and spare parts.');
  }
}

/** 1 Hz: burns the lit torch down, and stamps its repel field round the carrier while lit. */
export function tickCarried(inv: Inventory, ctx: UseCtx): void {
  if (inv.torchLit <= 0) return;
  inv.torchLit -= 1;
  if (inv.torchLit > 0) ctx.kernel.placeRepel(ctx.tileX, ctx.tileY, REPEL.torchRadiusTiles, FULL_STRENGTH);
}

/** Drink from a water tile next to the player: raises thirst. ctx.views tile plane is checked for T.WATER by the caller; this just applies it. */
export function drinkFromWater(views: KernelViews, uid: number): { ok: boolean; message: string } {
  const slot = playerSlot(views, uid);
  if (slot < 0) return fail('You are not in the world.');
  views.agThirst[slot] = Math.min(100, views.agThirst[slot] + DRINK_THIRST);
  return ok('You drink from the water. Thirst eases.');
}
