// Standing and loyalty (GnomeZ 3 E1 stub; E2 fills).
const AG_STANDING: usize = 0x54E0000; // 262144 * u8
const AG_RANK: usize = 0x5520000;     // 262144 * u8
const AG_LOYAL: usize = 0x55E0000;    // 262144 * u32 (uid; 0 = faction)
const FAC_LEADER: usize = 0x5AE0400;  // 32 * u32 (leader uid)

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

/** Agent i did a deed; changes its standing if it is in a faction. */
export function deed(i: i32, kind: i32): void {}

/** Drifts loyalty; self-gated (every 64 ticks). */
export function stepLoyalty(tick: i32, activeLimit: i32): void {}
