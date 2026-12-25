// Hod loading: slots, mass, centre of mass (mechanics §1 Load). Pure.
import type { HodSlotId, HodSlots, ItemStack } from '../types';
import { HOD_SLOT_IDS } from '../types';
import {
  CAP_COMFORT, CAP_MAX_R, FRAGILE, GNOME_COM, GNOME_MASS, HIP_H, HOD_SLOTS, ITEMS, OILCLOTH_MASS, OVERLOAD_SLOW,
} from '../config';

const TOO_HEAVY = 'Too heavy to stand up with';
const CAP_KG = CAP_COMFORT * CAP_MAX_R;
const EPS = 1e-9;

export function emptyHod(): HodSlots {
  return { low: null, mid: null, high: null, hookL: null, hookR: null, hands: null };
}

export function stackMass(s: ItemStack | null): number {
  return s ? ITEMS[s.kind].mass * s.count : 0;
}

export function hodMass(h: HodSlots, oilcloth = false): number {
  let m = 0;
  for (const id of HOD_SLOT_IDS) m += stackMass(h[id]);
  return m + (oilcloth ? OILCLOTH_MASS : 0);
}

export function loadRatio(h: HodSlots, oilcloth = false): number {
  return hodMass(h, oilcloth) / CAP_COMFORT;
}

export function allStacks(h: HodSlots): ItemStack[] {
  const out: ItemStack[] = [];
  for (const id of HOD_SLOT_IDS) {
    const s = h[id];
    if (s) out.push(s);
  }
  return out;
}

/** null = ok, else the reason (first failing check). */
export function canPut(h: HodSlots, slot: HodSlotId, s: ItemStack): string | null {
  const cur = h[slot];
  if (cur && (cur.kind !== s.kind || cur.jobId !== s.jobId)) return 'Slot holds something else';
  const count = (cur?.count ?? 0) + s.count;
  if (count > ITEMS[s.kind].stack) return 'Too many for one slot';
  if (ITEMS[s.kind].mass * count > HOD_SLOTS[slot].max + EPS) return 'Too heavy for this slot';
  if ((slot === 'hookL' || slot === 'hookR') && ITEMS[s.kind].fragility >= FRAGILE) {
    return "Fragile cargo can't hang on a hook";
  }
  if (hodMass(h) + stackMass(s) > CAP_KG + EPS) return TOO_HEAVY;
  return null;
}

export function putItem(h: HodSlots, slot: HodSlotId, s: ItemStack): boolean {
  if (s.count <= 0 || canPut(h, slot, s) !== null) return false;
  const cur = h[slot];
  if (!cur) {
    h[slot] = { ...s };
    return true;
  }
  const total = cur.count + s.count;
  h[slot] = {
    ...cur,
    count: total,
    condition: (cur.condition * cur.count + s.condition * s.count) / total,
    soak: Math.max(cur.soak, s.soak),
  };
  return true;
}

export function putFirstFit(h: HodSlots, s: ItemStack): boolean {
  for (const slot of ['low', 'mid', 'high', 'hookL', 'hookR'] as const) {
    if (putItem(h, slot, s)) return true;
  }
  return false;
}

export function takeItem(h: HodSlots, slot: HodSlotId, count?: number): ItemStack | null {
  const cur = h[slot];
  if (!cur) return null;
  const n = count === undefined ? cur.count : Math.min(count, cur.count);
  if (n <= 0) return null;
  if (n >= cur.count) {
    h[slot] = null;
    return { ...cur };
  }
  h[slot] = { ...cur, count: cur.count - n };
  return { ...cur, count: n };
}

/** The largest count of s (<= s.count) that canPut accepts in this slot; 0 if none. */
function maxFit(h: HodSlots, slot: HodSlotId, s: ItemStack): number {
  for (let n = s.count; n >= 1; n--) {
    if (canPut(h, slot, { ...s, count: n }) === null) return n;
  }
  return 0;
}

/** Puts as much of s as fits in the slots, in order. Returns what is left, or null. */
function fitInto(h: HodSlots, s: ItemStack, slots: HodSlotId[]): ItemStack | null {
  let cur: ItemStack | null = s;
  for (const slot of slots) {
    if (!cur) break;
    const n = maxFit(h, slot, cur);
    if (n > 0) {
      putItem(h, slot, { ...cur, count: n });
      cur = cur.count - n > 0 ? { ...cur, count: cur.count - n } : null;
    }
  }
  return cur;
}

export function autoPack(items: ItemStack[]): { hod: HodSlots; left: ItemStack[]; reason: string | null } {
  const hod = emptyHod();
  const left: ItemStack[] = [];
  let tooHeavy = false;

  // A stack that would take the hod past the standing limit stops the whole pack.
  const place = (s: ItemStack, slots: HodSlotId[]): ItemStack | null => {
    if (tooHeavy || hodMass(hod) + stackMass(s) > CAP_KG + EPS) {
      tooHeavy = true;
      left.push(s);
      return null;
    }
    return fitInto(hod, s, slots);
  };

  const sorted = items.filter((s) => s.count > 0).map((s) => ({ ...s }))
    .sort((a, b) => stackMass(b) - stackMass(a));

  // Heaviest first into low, then mid.
  const rest: ItemStack[] = [];
  for (const s of sorted) {
    const left1 = place(s, ['low', 'mid']);
    if (left1) rest.push(left1);
  }

  // The lightest remaining stack goes high.
  if (rest.length > 0 && !tooHeavy) {
    let li = 0;
    for (let i = 1; i < rest.length; i++) {
      if (stackMass(rest[i]) < stackMass(rest[li])) li = i;
    }
    const [light] = rest.splice(li, 1);
    const leftover = place(light, ['high']);
    if (leftover) rest.push(leftover);
  }

  // The rest hang on the hooks, each on the lighter hook. Fragile cargo never hangs.
  for (const s of rest) {
    if (tooHeavy || ITEMS[s.kind].fragility >= FRAGILE) {
      left.push(s);
      continue;
    }
    const hooks: HodSlotId[] = stackMass(hod.hookL) <= stackMass(hod.hookR) ? ['hookL', 'hookR'] : ['hookR', 'hookL'];
    const leftover = place(s, hooks);
    if (leftover) left.push(leftover);
  }

  const total = items.reduce((m, s) => m + stackMass(s), 0);
  return { hod, left, reason: tooHeavy || total > CAP_KG + EPS ? TOO_HEAVY : null };
}

/** Centre of mass in the gnome frame (+x left, +y up, +z back). */
export function centreOfMass(h: HodSlots, oilcloth = false): { side: number; height: number; fore: number } {
  const total = GNOME_MASS + hodMass(h, oilcloth);
  let sx = 0;
  let sy = GNOME_MASS * GNOME_COM;
  let sz = 0;
  for (const id of HOD_SLOT_IDS) {
    const m = stackMass(h[id]);
    if (!m) continue;
    const [x, y, z] = HOD_SLOTS[id].pos;
    sx += m * x;
    sy += m * (y + HIP_H);
    sz += m * z;
  }
  if (oilcloth) {
    const [x, y, z] = HOD_SLOTS.high.pos;
    sx += OILCLOTH_MASS * x;
    sy += OILCLOTH_MASS * (y + HIP_H);
    sz += OILCLOTH_MASS * z;
  }
  return { side: sx / total, height: sy / total, fore: sz / total };
}

/** Top of the low, mid and high stacks (from the hip) plus 0.15; 0 when none is filled. */
export function stackHeight(h: HodSlots): number {
  let top: number | null = null;
  for (const id of ['low', 'mid', 'high'] as const) {
    if (!h[id]) continue;
    const y = HOD_SLOTS[id].pos[1];
    if (top === null || y > top) top = y;
  }
  return top === null ? 0 : top + 0.15;
}

export function loadFactor(r: number): number {
  if (r <= 1) return 1;
  if (r <= 2) return 1 - OVERLOAD_SLOW * (r - 1);
  return 0;
}
