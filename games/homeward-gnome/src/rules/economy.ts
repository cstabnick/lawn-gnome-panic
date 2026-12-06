// Shops, prices and the Pothouse ration (mechanics §8). Pure: the caller spends acorns.
import type { ItemKind, ItemStack, SettlementId, Sim, Terrain, WorldState } from '../types';
import { INTERACT_R, OILCLOTH_PRICE, PRICES, RATION, STALLS, TRUST } from '../config';
import { PLACES } from '../world/locations';
import { dropLoose } from './fall';
import { putFirstFit } from './load';

// The ration stand is one metre further than the interaction radius.
const RATION_R = INTERACT_R + 1;

function stackOf(kind: ItemKind, count: number): ItemStack {
  return { kind, count, condition: 1, soak: 0 };
}

export function priceOf(kind: ItemKind | 'oilcloth'): number {
  if (kind === 'oilcloth') return OILCLOTH_PRICE;
  return PRICES[kind]?.price ?? 0;
}

/** What the stall at this settlement sells right now. The Pothouse depot is always open; others need Trust. */
export function stallKinds(world: WorldState, at: SettlementId): (ItemKind | 'oilcloth')[] {
  if (at === 'pothouse') return [...STALLS.pothouse];
  return world.trust[at] >= TRUST.stall ? [...STALLS[at]] : [];
}

/** null = the purchase can go ahead, else the reason shown to the player. */
export function canBuy(sim: Sim, at: SettlementId, kind: ItemKind | 'oilcloth', acorns: number): string | null {
  if (!stallKinds(sim.world, at).includes(kind)) {
    // A closed stall that would sell this item opens at Trust 2; anything else is simply not sold here.
    return STALLS[at].includes(kind) && sim.world.trust[at] < TRUST.stall ? 'Opens at Trust 2' : 'Not sold here';
  }
  if (kind === 'oilcloth' && sim.world.story.oilclothOwned) return 'You have one';
  if (acorns < priceOf(kind)) return 'Not enough acorns';
  if (kind !== 'oilcloth') {
    const p = PRICES[kind];
    if (!p) return 'Not sold here';
    const copy = { ...sim.carrier.hod };
    if (!putFirstFit(copy, stackOf(kind, p.count))) return 'No room in the hod';
  }
  return null;
}

/** Adds the goods to the carrier (the caller spends the acorns). false if they cannot be had. */
export function buy(sim: Sim, kind: ItemKind | 'oilcloth'): boolean {
  if (kind === 'oilcloth') {
    if (sim.world.story.oilclothOwned) return false;
    sim.world.story.oilclothOwned = 1;
    sim.carrier.oilcloth = true;
    sim.world.carrier.oilcloth = true;
    return true;
  }
  const p = PRICES[kind];
  if (!p) return false;
  return putFirstFit(sim.carrier.hod, stackOf(kind, p.count));
}

/** Once a day, within reach of the Pothouse ration stand: the ration, into the hod or at the feet. null otherwise. */
export function claimRation(sim: Sim, t: Terrain): ItemStack[] | null {
  const [x, , z] = sim.carrier.pos;
  const [rx, rz] = PLACES.ration;
  if (Math.hypot(x - rx, z - rz) > RATION_R) return null;
  if (sim.world.rationDay === sim.world.day) return null;

  const out: ItemStack[] = [];
  for (const kind of Object.keys(RATION) as ItemKind[]) {
    const count = RATION[kind] ?? 0;
    if (count <= 0) continue;
    const s = stackOf(kind, count);
    out.push(s);
    if (!putFirstFit(sim.carrier.hod, s)) dropLoose(sim, s, x, z, t.heightAt(x, z));
  }
  sim.world.rationDay = sim.world.day;
  return out;
}
