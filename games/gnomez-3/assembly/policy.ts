// Faction policy and orders (GnomeZ 3 E2). With every Auto bit set these behave exactly like Dead Grid:
// recruits are gated only by the caller's own rules, work is neutral (128), war is allowed as before, and
// no order exists (ORDERS all zero, AG_ORDER all zero).
// Offsets and STATE_* values are copied from sim.ts (kernelLayout.test.ts checks the offsets agree).
const MAX_AGENTS: i32 = 262144;
const MAX_FACTIONS: i32 = 32;
const MAX_ORDERS: i32 = 64;
const AG_KIND: usize = 0x2210000;     // 262144 * u8 (256 KB)
const AG_SUBKIND: usize = 0x2250000;  // 262144 * u8
const AG_X: usize = 0x2890000;        // 262144 * f32 (1 MB)
const AG_Y: usize = 0x2990000;        // 262144 * f32 (1 MB)
const FAC_POP: usize = 0x00086E0;     // 32 * u16 (64 B)
const FAC_WAR_TARGET: usize = 0x000B7E0; // 32 * u8 (32 B, 255 = at peace)
const AG_UID: usize = 0x52E0000;      // 262144 * u32 (1 MB); stable agent id, 0 = none
const AG_SKILL: usize = 0x5420000;    // 262144 * u8: bit 1 = handler, bit 2 = trader (reserved)
const AG_FOLK: usize = 0x54A0000;     // 262144 * u8: 0 gnome, 1 goblin
const AG_ORDER: usize = 0x55A0000;    // 262144 * u8: 0 none, else order slot + 1
const FAC_POLICY: usize = 0x5AE0000;  // 32 * 32 B policy records
const ORDERS: usize = 0x5AE0500;      // 64 * 16 B order records

const STATE_SCAVENGE: u8 = 1;
const STATE_GUARD: u8    = 5;
const STATE_TRADE: u8    = 11;

// Policy record fields (byte offsets within the 32 B record).
const P_AUTO: usize = 0;      // 1 size, 2 who, 4 recruiting, 8 work, 16 rationing, 32 stance, 64 expansion, 128 build
const P_POP_CAP: usize = 1;   // cap = value * 4, 0 = none
const P_RECRUIT: usize = 2;   // 0 recruit, 1 pause, 2 closed
const P_ARCH: usize = 3;      // bit per ARCH 0..5, 0 = any
const P_SKILL: usize = 4;     // 1 handler, 4 chemist, 8 engineer; 0 = any
const P_FOLK: usize = 5;      // 1 gnome, 2 goblin; 0 = any
const P_STANCE: usize = 9;    // 0 never, 1 defend, 2 opportunist
const P_WEIGHT: usize = 12;   // 12..18 work weights: scavenge, farm, guard, build, research, haul, trade

// Order record fields (byte offsets within the 16 B record).
const O_KIND: usize = 0;
const O_STATUS: usize = 2;    // 0 free, 1 active, 2 done, 3 failed
const O_MEMBERS: usize = 3;
const O_TX: usize = 4;        // u16
const O_TY: usize = 6;        // u16
const O_UID: usize = 8;       // u32
const O_EXPIRES: usize = 12;  // u32

const ORDER_TAKE_SITE: u8 = 1;
const ORDER_ESCORT: u8 = 2;
const ORDER_CLEAR: u8 = 3;
const ORDER_SCOUT: u8 = 4;
const ORDER_GUARD: u8 = 5;
const ORDER_RAID: u8 = 6;

const ORDER_DWELL_TICKS: u32 = 64;
const ORDER_RADIUS2: f32 = 64.0; // 8 tiles

// Per order slot: members within the radius of the target this step; and the dwell clock.
// DWELL_PTR record per slot: u32 expiresTick the clock belongs to, u32 start tick + 1 (0 = not dwelling).
// Fixed scratch (the kernel allows no heap): 0x5AE0C00 inside (64 * i32), 0x5AE0D00 dwell (128 * u32).
const INSIDE_PTR = <usize>0x5AE0C00;
const DWELL_PTR = <usize>0x5AE0D00;

@inline function pol(f: i32, off: usize): u8 {
  return load<u8>(FAC_POLICY + ((<usize>f) << 5) + off);
}

@inline function orderRec(o: i32): usize {
  return ORDERS + ((<usize>o) << 4);
}

/** Slot of the active order agent i belongs to, or -1. */
function activeOrderOf(i: i32): i32 {
  if (i < 0 || i >= MAX_AGENTS) return -1;
  if (load<u8>(AG_KIND + <usize>i) == 0) return -1;
  const s = <i32>load<u8>(AG_ORDER + <usize>i);
  if (s == 0 || s > MAX_ORDERS) return -1;
  if (load<u8>(orderRec(s - 1) + O_STATUS) != 1) return -1;
  return s - 1;
}

/** May agent i be recruited into faction f? */
export function policyAllowsRecruit(f: i32, i: i32): bool {
  if (f < 0 || f >= MAX_FACTIONS) return true;
  if ((pol(f, P_AUTO) & 3) == 3) return true;
  const cap = <i32>pol(f, P_POP_CAP);
  if (cap != 0 && <i32>load<u16>(FAC_POP + ((<usize>f) << 1)) >= cap * 4) return false;
  if (pol(f, P_RECRUIT) != 0) return false;
  const arch = <i32>load<u8>(AG_SUBKIND + <usize>i);
  const am = <i32>pol(f, P_ARCH);
  if (am != 0 && (arch > 7 || ((am >> arch) & 1) == 0)) return false;
  const sm = <i32>pol(f, P_SKILL);
  if (sm != 0 && (<i32>load<u8>(AG_SKILL + <usize>i) & sm) == 0) return false;
  const folk = <i32>load<u8>(AG_FOLK + <usize>i);
  const fm = <i32>pol(f, P_FOLK);
  if (fm != 0 && (folk > 7 || ((fm >> folk) & 1) == 0)) return false;
  return true;
}

/** Work weight 0..255 for a state (128 = neutral / Auto). */
export function policyWorkWeight(f: i32, state: u8): i32 {
  if (f < 0 || f >= MAX_FACTIONS) return 128;
  if ((pol(f, P_AUTO) & 8) != 0) return 128;
  let field: usize = 0;
  if (state == STATE_SCAVENGE) field = P_WEIGHT + 0;
  else if (state == STATE_GUARD) field = P_WEIGHT + 2;
  else if (state == STATE_TRADE) field = P_WEIGHT + 6;
  else return 128;
  const w = <i32>pol(f, field);
  return w == 0 ? 128 : w;
}

/** May faction f go to war with `target`? */
export function policyWarAllowed(f: i32, target: i32): bool {
  if (f < 0 || f >= MAX_FACTIONS || target < 0 || target >= MAX_FACTIONS) return true;
  if ((pol(f, P_AUTO) & 32) != 0) return true;
  const stance = pol(f, P_STANCE);
  if (stance == 0) return false;
  if (stance == 1) return <i32>load<u8>(FAC_WAR_TARGET + <usize>target) == f;
  return true;
}

/** Order target tile of agent i (window tiles), or -1 when it has no order. */
export function orderTargetX(i: i32): i32 {
  const o = activeOrderOf(i);
  if (o < 0) return -1;
  return <i32>load<u16>(orderRec(o) + O_TX);
}

export function orderTargetY(i: i32): i32 {
  const o = activeOrderOf(i);
  if (o < 0) return -1;
  return <i32>load<u16>(orderRec(o) + O_TY);
}

/** Ends order slot o with status (2 done, 3 failed) and frees its members. */
function finishOrder(o: i32, status: u8, n: i32): void {
  store<u8>(orderRec(o) + O_STATUS, status);
  store<u32>(DWELL_PTR + (<usize>o << 3), 0);
  store<u32>(DWELL_PTR + (<usize>o << 3) + 4, 0);
  const tag = <u8>(o + 1);
  for (let i = 0; i < n; i++) {
    if (load<u8>(AG_ORDER + <usize>i) == tag) store<u8>(AG_ORDER + <usize>i, 0);
  }
}

/** Expires and completes orders; self-gated (every 8 ticks). */
export function stepOrders(tick: i32, activeLimit: i32): void {
  if ((tick & 7) != 0) return;
  const n = activeLimit < MAX_AGENTS ? activeLimit : MAX_AGENTS;

  // Expire active orders; reset member counts for the rest.
  for (let o = 0; o < MAX_ORDERS; o++) {
    const rec = orderRec(o);
    if (load<u8>(rec + O_STATUS) != 1) continue;
    if (<u32>tick >= load<u32>(rec + O_EXPIRES)) {
      finishOrder(o, 3, n);
      continue;
    }
    store<u8>(rec + O_MEMBERS, 0);
    store<i32>(INSIDE_PTR + (<usize>o << 2), 0);
  }

  // Count members and how many stand within the radius of their target.
  for (let i = 0; i < n; i++) {
    const s = <i32>load<u8>(AG_ORDER + <usize>i);
    if (s == 0) continue;
    if (s > MAX_ORDERS) { store<u8>(AG_ORDER + <usize>i, 0); continue; }
    const o = s - 1;
    const rec = orderRec(o);
    if (load<u8>(rec + O_STATUS) != 1) continue;
    if (load<u8>(AG_KIND + <usize>i) == 0) { store<u8>(AG_ORDER + <usize>i, 0); continue; }
    const m = load<u8>(rec + O_MEMBERS);
    if (m < 255) store<u8>(rec + O_MEMBERS, m + 1);
    if (load<u8>(rec + O_KIND) == ORDER_ESCORT) continue;
    const dx = load<f32>(AG_X + ((<usize>i) << 2)) - <f32>load<u16>(rec + O_TX);
    const dy = load<f32>(AG_Y + ((<usize>i) << 2)) - <f32>load<u16>(rec + O_TY);
    if (dx * dx + dy * dy <= ORDER_RADIUS2) store<i32>(INSIDE_PTR + (<usize>o << 2), load<i32>(INSIDE_PTR + (<usize>o << 2)) + 1);
  }

  for (let o = 0; o < MAX_ORDERS; o++) {
    const rec = orderRec(o);
    if (load<u8>(rec + O_STATUS) != 1) continue;
    const kind = load<u8>(rec + O_KIND);

    if (kind == ORDER_ESCORT) {
      // Follow the escorted agent; keep the last known position if it is gone.
      const uid = load<u32>(rec + O_UID);
      if (uid == 0) continue;
      for (let j = 0; j < n; j++) {
        if (load<u32>(AG_UID + ((<usize>j) << 2)) != uid) continue;
        if (load<u8>(AG_KIND + <usize>j) == 0) break;
        const tx = <i32>Mathf.floor(load<f32>(AG_X + ((<usize>j) << 2)));
        const ty = <i32>Mathf.floor(load<f32>(AG_Y + ((<usize>j) << 2)));
        store<u16>(rec + O_TX, <u16>(tx < 0 ? 0 : tx));
        store<u16>(rec + O_TY, <u16>(ty < 0 ? 0 : ty));
        break;
      }
      continue;
    }

    if (kind != ORDER_TAKE_SITE && kind != ORDER_CLEAR && kind != ORDER_GUARD && kind != ORDER_RAID && kind != ORDER_SCOUT) continue;

    const members = <i32>load<u8>(rec + O_MEMBERS);
    const key = load<u32>(rec + O_EXPIRES);
    if (load<u32>(DWELL_PTR + (<usize>o << 3)) != key) {
      store<u32>(DWELL_PTR + (<usize>o << 3), key);
      store<u32>(DWELL_PTR + (<usize>o << 3) + 4, 0);
    }
    if (members == 0 || load<i32>(INSIDE_PTR + (<usize>o << 2)) * 2 < members) {
      store<u32>(DWELL_PTR + (<usize>o << 3) + 4, 0);
      continue;
    }
    if (load<u32>(DWELL_PTR + (<usize>o << 3) + 4) == 0) {
      store<u32>(DWELL_PTR + (<usize>o << 3) + 4, <u32>(tick + 1));
      continue;
    }
    const start = load<u32>(DWELL_PTR + (<usize>o << 3) + 4) - 1;
    if (<u32>tick - start >= ORDER_DWELL_TICKS) finishOrder(o, 2, n);
  }
}
