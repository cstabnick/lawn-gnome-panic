// Standing and loyalty (GnomeZ 3 E2).
// Deeds move a society member's standing in its own faction. Members in an order drift loyal to the order's
// leader; idle members slowly drop loyalty to the faction unless it points at the faction leader.
import { randF } from './rng';

const AG_KIND: usize = 0x2210000;     // 262144 * u8 (0 = dead)
const AG_SOCIAL: usize = 0x2510000;   // 262144 * u8 (0=solo, 1=group/pack, 2=society)
const AG_GROUP: usize = 0x2610000;    // 262144 * u16 (society: faction slot)
const AG_UID: usize = 0x52E0000;      // 262144 * u32 (1 MB); stable agent id, 0 = none
const AG_STANDING: usize = 0x54E0000; // 262144 * u8
const AG_RANK: usize = 0x5520000;     // 262144 * u8
const AG_ORDER: usize = 0x55A0000;    // 262144 * u8: 0 none, else order slot + 1
const AG_LOYAL: usize = 0x55E0000;    // 262144 * u32 (uid; 0 = faction)
const FAC_LEADER: usize = 0x5AE0400;  // 32 * u32 (leader uid)
const ORDERS: usize = 0x5AE0500;      // 64 * 16 B order records (unused here; slot = AG_ORDER - 1)

const KIND_DEAD: u8 = 0;
const SOC_SOCIETY: u8 = 2;
const MAX_FAC: i32 = 32;
const MAX_ORDER_SLOTS: i32 = 64;
const LOYALTY_RESET_P: f32 = 0.02;
const GIFT_SAVE_P: f32 = 0.6;

// Deed kinds (DEED_* in the contract).
export const DEED_GIVE: i32 = 1;
export const DEED_TAKE: i32 = 2;
export const DEED_PUT_DOWN: i32 = 3;
export const DEED_ORDER_DONE: i32 = 4;
export const DEED_ORDER_FAILED: i32 = 5;
export const DEED_RECRUIT: i32 = 6;
export const DEED_DESERTED: i32 = 7;
export const DEED_DEFEND: i32 = 8;
export const DEED_SAVE: i32 = 9;
export const DEED_DEFECT_MEMBER: i32 = 10;
export const DEED_ATTACK_MEMBER: i32 = 11;

@inline
function deedDelta(kind: i32): i32 {
  if (kind == DEED_GIVE) return 2;
  if (kind == DEED_TAKE) return -3;
  if (kind == DEED_PUT_DOWN) return 1;
  if (kind == DEED_ORDER_DONE) return 12;
  if (kind == DEED_ORDER_FAILED) return -8;
  if (kind == DEED_RECRUIT) return 6;
  if (kind == DEED_DESERTED) return -10;
  if (kind == DEED_DEFEND) return 4;
  if (kind == DEED_SAVE) return 8;
  if (kind == DEED_DEFECT_MEMBER) return -15;
  if (kind == DEED_ATTACK_MEMBER) return -25;
  return 0;
}

@inline
function isFactionMember(i: i32): bool {
  const u = <usize>i;
  return load<u8>(AG_KIND + u) != KIND_DEAD && load<u8>(AG_SOCIAL + u) == SOC_SOCIETY;
}

/** Agent i did a deed; changes its standing if it is in a faction. */
export function deed(i: i32, kind: i32): void {
  if (i < 0 || i >= 262144) return;
  const u = <usize>i;
  if (load<u8>(AG_SOCIAL + u) != SOC_SOCIETY) return;
  const delta = deedDelta(kind);
  if (delta == 0) return;
  let v = <i32>load<u8>(AG_STANDING + u) + delta;
  if (v < 0) v = 0;
  if (v > 255) v = 255;
  store<u8>(AG_STANDING + u, <u8>v);
}

/** True if agent a outranks agent b in an order: higher rank, ties by higher standing. */
@inline
function outranks(a: usize, b: usize): bool {
  const ra = load<u8>(AG_RANK + a);
  const rb = load<u8>(AG_RANK + b);
  if (ra != rb) return ra > rb;
  return load<u8>(AG_STANDING + a) > load<u8>(AG_STANDING + b);
}

/** Drifts loyalty; self-gated (every 64 ticks). */
export function stepLoyalty(tick: i32, activeLimit: i32): void {
  if ((tick & 63) != 0) return;

  // Leader of each order slot: the member with the highest rank, ties by standing.
  const LEADERS_PTR = <usize>0x5AE0F00; // fixed scratch, (MAX_ORDER_SLOTS + 1) * i32; the kernel allows no heap
  for (let s = 0; s <= MAX_ORDER_SLOTS; s++) store<i32>(LEADERS_PTR + (<usize>s << 2), -1);
  for (let i = 0; i < activeLimit; i++) {
    if (!isFactionMember(i)) continue;
    const ord = <i32>load<u8>(AG_ORDER + <usize>i);
    if (ord == 0 || ord > MAX_ORDER_SLOTS) continue;
    const cur = load<i32>(LEADERS_PTR + (<usize>ord << 2));
    if (cur < 0 || outranks(<usize>i, <usize>cur)) store<i32>(LEADERS_PTR + (<usize>ord << 2), i);
  }

  for (let i = 0; i < activeLimit; i++) {
    if (!isFactionMember(i)) continue;
    const u = <usize>i;
    const ord = <i32>load<u8>(AG_ORDER + u);
    if (ord != 0 && ord <= MAX_ORDER_SLOTS) {
      const ld = load<i32>(LEADERS_PTR + (<usize>ord << 2));
      if (ld >= 0) store<u32>(AG_LOYAL + (u << 2), load<u32>(AG_UID + (<usize>ld << 2)));
      continue;
    }
    const loyal = load<u32>(AG_LOYAL + (u << 2));
    if (loyal == 0) continue;
    const grp = <i32>load<u16>(AG_GROUP + (u << 1));
    const facLeader = grp >= 0 && grp < MAX_FAC ? load<u32>(FAC_LEADER + (<usize>grp << 2)) : 0;
    if (loyal == facLeader) continue;
    if (randF() < LOYALTY_RESET_P) store<u32>(AG_LOYAL + (u << 2), 0);
  }
}

/** A gift from fromUid lands on agent toIdx: it may become loyal to the giver. */
export function noteGift(fromUid: u32, toIdx: i32): void {
  if (toIdx < 0 || toIdx >= 262144) return;
  if (randF() < GIFT_SAVE_P) store<u32>(AG_LOYAL + (<usize>toIdx << 2), fromUid);
}

/** A save by fromUid of agent toIdx: it may become loyal to the saver. */
export function noteSave(fromUid: u32, toIdx: i32): void {
  if (toIdx < 0 || toIdx >= 262144) return;
  if (randF() < GIFT_SAVE_P) store<u32>(AG_LOYAL + (<usize>toIdx << 2), fromUid);
}
