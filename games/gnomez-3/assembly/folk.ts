// Folk: gnome (0) or goblin (1) (GnomeZ 3 E1 stub; E2 fills).
const AG_FOLK: usize = 0x54A0000;     // 262144 * u8
const FAC_POLICY: usize = 0x5AE0000;  // 32 * 32 B policy records (byte 19 = faction folk)

/** Called when a human is spawned: picks and writes AG_FOLK. */
export function assignFolk(i: i32, x: i32, y: i32): void {}

/** Multiplier on the infection chance when agent i is the bite victim. */
export function folkInfectionMul(i: i32): f32 {
  return 1.0;
}

/** Added to the Prisoner's Dilemma trust term of agent a when it meets b. */
export function folkPdTrustBias(a: i32, b: i32): i32 {
  return 0;
}

/** Called once a faction f is founded by agent `leader`. */
export function onFactionFounded(f: i32, leader: i32): void {}
