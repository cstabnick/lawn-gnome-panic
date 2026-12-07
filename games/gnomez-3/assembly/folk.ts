// Folk: gnome (0) or goblin (1). Goblins turn less often when bitten, meet gnomes with low trust,
// and factions of different folk start in distrust (GnomeZ 3 E2).
import { randF } from './rng';

const AG_FOLK: usize = 0x54A0000;     // 262144 * u8
const FAC_ACTIVE: usize = 0x0008600;  // 32 * u8
const FAC_REL: usize = 0x0008A20;     // 32 x 32 i8, row = f * 32
const FAC_POLICY: usize = 0x5AE0000;  // 32 * 32 B policy records (byte 19 = faction folk)
const MAX_FACTIONS: i32 = 32;
const FOLK_GOBLIN: u8 = 1;
const CLUSTER_RADIUS2: i32 = 6 * 6;
const CLUSTER_MUL: f32 = 1.8; // a new human within 6 tiles of the last goblin is 1.8x as likely a goblin
const DISTRUST: i8 = -50;
const FOLK_PD_BIAS: i32 = -40;

let goblinShare: f32 = 0.18;
// Position of the most recently spawned goblin: a new human within 6 tiles of it is likelier a goblin.
let lastGoblinX: i32 = -100000;
let lastGoblinY: i32 = -100000;

export function setGoblinShare(v: f32): void {
  goblinShare = v;
}

/** Called when a human is spawned: picks and writes AG_FOLK. */
export function assignFolk(i: i32, x: i32, y: i32): void {
  const dx = x - lastGoblinX;
  const dy = y - lastGoblinY;
  const near = dx * dx + dy * dy <= CLUSTER_RADIUS2;
  const p: f32 = near ? goblinShare * CLUSTER_MUL : goblinShare;
  if (randF() < p) {
    store<u8>(AG_FOLK + <usize>i, FOLK_GOBLIN);
    lastGoblinX = x;
    lastGoblinY = y;
  } else {
    store<u8>(AG_FOLK + <usize>i, 0);
  }
}

/** Multiplier on the infection chance when agent i is the bite victim. */
export function folkInfectionMul(i: i32): f32 {
  return load<u8>(AG_FOLK + <usize>i) == FOLK_GOBLIN ? 0.45 : 1.0;
}

/** Added to the Prisoner's Dilemma trust term of agent a when it meets b. */
export function folkPdTrustBias(a: i32, b: i32): i32 {
  return load<u8>(AG_FOLK + <usize>a) != load<u8>(AG_FOLK + <usize>b) ? FOLK_PD_BIAS : 0;
}

/** Called once a faction f is founded by agent `leader`. */
export function onFactionFounded(f: i32, leader: i32): void {
  const folk = load<u8>(AG_FOLK + <usize>leader);
  store<u8>(FAC_POLICY + (<usize>f << 5) + 19, folk);
  for (let g = 0; g < MAX_FACTIONS; g++) {
    if (g == f || load<u8>(FAC_ACTIVE + <usize>g) == 0) continue;
    if (load<u8>(FAC_POLICY + (<usize>g << 5) + 19) == folk) continue;
    store<i8>(FAC_REL + <usize>(f * MAX_FACTIONS + g), DISTRUST);
    store<i8>(FAC_REL + <usize>(g * MAX_FACTIONS + f), DISTRUST);
  }
}

export function factionFolk(f: i32): u8 {
  return load<u8>(FAC_POLICY + (<usize>f << 5) + 19);
}
