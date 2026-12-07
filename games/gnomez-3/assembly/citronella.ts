// Citronella repel field and Sourdraught serum (GnomeZ 3 E1 stub; E2 fills).
const AG_SERUM: usize = 0x5560000; // 262144 * u8: freeze left, in 8-tick units
const REPEL: usize = 0x56E0000;    // 4194304 * u8: repel strength per tile (window plane)

/** Repel strength at tile index idx (y * gridW + x). */
export function repelAt(idx: i32): i32 {
  return 0;
}

/** Burns the field down; self-gated (every 8 ticks). n = gridW * gridH. */
export function stepRepel(tick: i32, n: i32): void {}

/** True while agent i's infection is frozen by the serum. */
export function serumFrozen(i: i32): bool {
  return false;
}

/** Counts down agent i's serum; self-gated. */
export function stepSerum(i: i32, tick: i32): void {}

/** Host: stamps strength in a disc of radius r tiles round (x, y). */
export function placeRepel(x: i32, y: i32, r: i32, strength: i32, gridW: i32, gridH: i32): void {}

/** Host: gives agent i a dose of `units` (8-tick units) of serum. */
export function setSerum(i: i32, units: i32): void {}
