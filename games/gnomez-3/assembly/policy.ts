// Faction policy and orders (GnomeZ 3 E1 stub; E2 fills). With every Auto bit set these must
// behave exactly like Dead Grid.
const AG_ORDER: usize = 0x55A0000;    // 262144 * u8: 0 none, else order slot + 1
const FAC_POLICY: usize = 0x5AE0000;  // 32 * 32 B policy records
const ORDERS: usize = 0x5AE0500;      // 64 * 16 B order records

/** May agent i be recruited into faction f? */
export function policyAllowsRecruit(f: i32, i: i32): bool {
  return true;
}

/** Work weight 0..255 for a state (128 = neutral / Auto). */
export function policyWorkWeight(f: i32, state: u8): i32 {
  return 128;
}

/** May faction f go to war with `target`? */
export function policyWarAllowed(f: i32, target: i32): bool {
  return true;
}

/** Order target tile of agent i (window tiles), or -1 when it has no order. */
export function orderTargetX(i: i32): i32 {
  return -1;
}

export function orderTargetY(i: i32): i32 {
  return -1;
}

/** Expires and completes orders; self-gated (every 8 ticks). */
export function stepOrders(tick: i32, activeLimit: i32): void {}
