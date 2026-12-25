// Citronella repel field and Sourdraught serum.
const AG_HUNGER: usize = 0x22D0000; // 262144 * u8
const AG_THIRST: usize = 0x2310000; // 262144 * u8
const AG_SERUM: usize = 0x5560000; // 262144 * u8: freeze left, in 8-tick units
const REPEL: usize = 0x56E0000;    // 4194304 * u8: repel strength per tile (window plane)

const SERUM_REPEAT_FACTOR: f64 = 0.6;
const SERUM_MAX: i32 = 255;
const SERUM_HUNGER_COST: i32 = 25; // SERUM.hungerCost in src/config.ts
const SERUM_THIRST_COST: i32 = 25; // SERUM.thirstCost in src/config.ts

/** Repel strength at tile index idx (y * gridW + x). */
export function repelAt(idx: i32): i32 {
  if (idx < 0) return 0;
  return <i32>load<u8>(REPEL + <usize>idx);
}

/** Burns the field down; self-gated (every 8 ticks). n = gridW * gridH. */
export function stepRepel(tick: i32, n: i32): void {
  if ((tick & 7) != 0) return;
  const end = <usize>n;
  for (let t: usize = 0; t < end; t++) {
    const v = load<u8>(REPEL + t);
    if (v > 0) store<u8>(REPEL + t, v - 1);
  }
}

/** True while agent i's infection is frozen by the serum. */
export function serumFrozen(i: i32): bool {
  return load<u8>(AG_SERUM + <usize>i) > 0;
}

/** Counts down agent i's serum; self-gated. */
export function stepSerum(i: i32, tick: i32): void {
  if ((tick & 7) != 0) return;
  const a = AG_SERUM + <usize>i;
  const v = load<u8>(a);
  if (v > 0) store<u8>(a, v - 1);
}

/** Host: stamps strength in a disc of radius r tiles round (x, y). */
export function placeRepel(x: i32, y: i32, r: i32, strength: i32, gridW: i32, gridH: i32): void {
  const s = <u8>(strength > 255 ? 255 : (strength < 0 ? 0 : strength));
  const rr = r * r;
  for (let dy: i32 = -r; dy <= r; dy++) {
    const ty = y + dy;
    if (ty < 0 || ty >= gridH) continue;
    for (let dx: i32 = -r; dx <= r; dx++) {
      const tx = x + dx;
      if (tx < 0 || tx >= gridW) continue;
      if (dx * dx + dy * dy > rr) continue;
      const a = REPEL + <usize>(ty * gridW + tx);
      if (load<u8>(a) < s) store<u8>(a, s);
    }
  }
}

/** Host: gives agent i a dose of `units` (8-tick units) of serum. */
export function setSerum(i: i32, units: i32): void {
  const a = AG_SERUM + <usize>i;
  const cur = <i32>load<u8>(a);
  let add = units < 0 ? 0 : units;
  if (cur > 0) add = <i32>(<f64>add * SERUM_REPEAT_FACTOR);
  let next = cur + add;
  if (next > SERUM_MAX) next = SERUM_MAX;
  store<u8>(a, <u8>next);

  const h = <i32>load<u8>(AG_HUNGER + <usize>i) - SERUM_HUNGER_COST;
  store<u8>(AG_HUNGER + <usize>i, <u8>(h < 0 ? 0 : h));
  const t = <i32>load<u8>(AG_THIRST + <usize>i) - SERUM_THIRST_COST;
  store<u8>(AG_THIRST + <usize>i, <u8>(t < 0 ? 0 : t));
}
