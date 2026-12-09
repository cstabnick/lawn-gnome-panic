// Body-part health for every agent (kernel side). Contract and numbers: src/game/bodyParts.ts (the TS twin is
// src/game/body.ts; src/game/body.test.ts checks the constants below match bodyParts.ts).
// 16 u8 planes of MAX_AGENTS at AG_BODY: plane p of agent i is at AG_BODY + p * MAX_AGENTS + i.
import { randF, randInt } from './rng';

const AG_BODY: usize = 0x5B00000;     // 16 * 262144 * u8 (4 MB), ends 0x5F00000 < 0x6000000
const MAX_AG: usize = 262144;

export const PART_HEAD: i32 = 0;
export const PART_TORSO: i32 = 1;
export const PART_ARM_L: i32 = 2;
export const PART_ARM_R: i32 = 3;
export const PART_LEG_L: i32 = 4;
export const PART_LEG_R: i32 = 5;
export const PART_HAND_L: i32 = 6;
export const PART_HAND_R: i32 = 7;
export const PART_EYE_L: i32 = 8;
export const PART_EYE_R: i32 = 9;
export const PART_MOUTH: i32 = 10;
export const PART_EAR_L: i32 = 11;
export const PART_EAR_R: i32 = 12;
export const PLANE_BLEED: i32 = 13;
export const PLANE_AILMENT: i32 = 14;
export const PART_RANDOM: i32 = -1;
export const PART_FULL: i32 = 100;
export const PART_LOST: i32 = 255;
export const AIL_TOOTHACHE: i32 = 1;

// Tuning (same names and values as BODY in src/game/bodyParts.ts).
const HIT_W_HEAD: i32 = 10;
const HIT_W_TORSO: i32 = 34;
const HIT_W_LIMB: i32 = 14;
const HP_MUL_HEAD: f32 = 1.6;
const HP_MUL_TORSO: f32 = 1.0;
const HP_MUL_LIMB: f32 = 0.7;
const BLEED_MUL_HEAD: f32 = 0.15;
const BLEED_MUL_TORSO: f32 = 0.45;
const BLEED_MUL_LIMB: f32 = 0.4;
const SPECIAL_CHANCE_HEAD: f32 = 0.35;
const SPECIAL_CHANCE_HAND: f32 = 0.6;
const SPECIAL_SHARE: f32 = 0.8;
const SPECIAL_NOISE_MAX: f32 = 12.0;
const SPECIAL_NOISE_FRAC: f32 = 0.5;
const LOSE_AT: i32 = 20;
const BLAST_EAR: f32 = 1.25;
const BLAST_EYE: f32 = 0.3;
const BLAST_HIT: f32 = 0.4;
const BLEED_SHIFT: i32 = 3;
const CLOT_SHIFT: i32 = 3;
const HEAL_EVERY: i32 = 8; // power of two (the tick gate masks with HEAL_EVERY - 1)
const TOOTHACHE_CHANCE: f32 = 0.0025;
const TOOTHACHE_FLOOR: i32 = 30;
const DENTIST_MOUTH: i32 = 5;
const MEDS_BLEED: i32 = 128;
const MEDS_HEAL: i32 = 20;
const SPEAK_MIN: i32 = 40;
const HEAR_MIN: i32 = 30;
const SIGHT_FLOOR: f32 = 0.15;
const MOVE_FLOOR: f32 = 0.25;
const STRIKE_FLOOR: f32 = 0.25;

@inline
function at(plane: i32, i: i32): usize {
  return AG_BODY + <usize>plane * MAX_AG + <usize>i;
}

@inline
function getP(plane: i32, i: i32): i32 {
  return <i32>load<u8>(at(plane, i));
}

@inline
function setP(plane: i32, i: i32, v: i32): void {
  store<u8>(at(plane, i), <u8>v);
}

/** Penalty view of a special: a lost part counts as 0. */
@inline
function eff(v: i32): i32 {
  return v == PART_LOST ? 0 : v;
}

/** Host: pointer of plane 0 (the JS view spans 16 * MAX_AGENTS bytes from here). */
export function getBodyPtr(): usize { return AG_BODY; }

/** Every part PART_FULL, bleed 0, ailments 0, reserved 0. Call on spawn and before bodyRestore. */
export function bodyInit(i: i32): void {
  for (let p: i32 = 0; p <= PART_EAR_R; p++) setP(p, i, PART_FULL);
  setP(PLANE_BLEED, i, 0);
  setP(PLANE_AILMENT, i, 0);
  setP(15, i, 0);
}

/** A special part takes a hit of `base` (SPECIAL in the Shared rules). Lost parts draw nothing. */
function special(i: i32, p: i32, base: f32, canLose: bool): void {
  const v = getP(p, i);
  if (v == PART_LOST) return;
  let bound = base * SPECIAL_NOISE_FRAC;
  if (bound > SPECIAL_NOISE_MAX) bound = SPECIAL_NOISE_MAX;
  const noise = (randF() * 2.0 - 1.0) * bound;
  let d = <i32>Mathf.round(base * SPECIAL_SHARE + noise);
  if (d < 0) d = 0;
  let nv = v - d;
  if (nv < 0) nv = 0;
  if (nv == 0 && canLose && d >= LOSE_AT) {
    setP(p, i, PART_LOST);
  } else {
    setP(p, i, nv);
  }
}

/** One blow of `dmg` on agent i at `part` (PART_RANDOM rolls HIT_W_*). Wears the part, adds bleed, may catch specials. Returns the hp damage to apply (the caller subtracts it from AG_HP and handles death). */
export function bodyHit(i: i32, dmg: i32, part: i32): i32 {
  if (dmg <= 0) return 0;
  let p = part;
  if (p == PART_RANDOM) {
    const r = randInt(100);
    if (r < HIT_W_HEAD) {
      p = PART_HEAD;
    } else if (r < HIT_W_HEAD + HIT_W_TORSO) {
      p = PART_TORSO;
    } else if (r < HIT_W_HEAD + HIT_W_TORSO + HIT_W_LIMB) {
      p = PART_ARM_L;
    } else if (r < HIT_W_HEAD + HIT_W_TORSO + 2 * HIT_W_LIMB) {
      p = PART_ARM_R;
    } else if (r < HIT_W_HEAD + HIT_W_TORSO + 3 * HIT_W_LIMB) {
      p = PART_LEG_L;
    } else {
      p = PART_LEG_R;
    }
  }

  let v = getP(p, i) - dmg;
  if (v < 0) v = 0;
  setP(p, i, v);

  let bleedMul: f32 = BLEED_MUL_LIMB;
  let hpMul: f32 = HP_MUL_LIMB;
  if (p == PART_HEAD) {
    bleedMul = BLEED_MUL_HEAD;
    hpMul = HP_MUL_HEAD;
  } else if (p == PART_TORSO) {
    bleedMul = BLEED_MUL_TORSO;
    hpMul = HP_MUL_TORSO;
  }
  const add = <i32>Mathf.round(<f32>dmg * bleedMul);
  let bleed = getP(PLANE_BLEED, i) + add;
  if (bleed > 255) bleed = 255;
  setP(PLANE_BLEED, i, bleed);

  const fd = <f32>dmg;
  if (p == PART_HEAD) {
    if (randF() < SPECIAL_CHANCE_HEAD) special(i, PART_EYE_L, fd, true);
    if (randF() < SPECIAL_CHANCE_HEAD) special(i, PART_EYE_R, fd, true);
    if (randF() < SPECIAL_CHANCE_HEAD) special(i, PART_MOUTH, fd, true);
    if (randF() < SPECIAL_CHANCE_HEAD) special(i, PART_EAR_L, fd, true);
    if (randF() < SPECIAL_CHANCE_HEAD) special(i, PART_EAR_R, fd, true);
  } else if (p == PART_ARM_L) {
    if (randF() < SPECIAL_CHANCE_HAND) special(i, PART_HAND_L, fd, true);
  } else if (p == PART_ARM_R) {
    if (randF() < SPECIAL_CHANCE_HAND) special(i, PART_HAND_R, fd, true);
  }

  let hp = <i32>Mathf.round(fd * hpMul);
  if (hp < 1) hp = 1;
  return hp;
}

/** A blast of `strength` 0..100 near agent i: ears and eyes take damage (never lost by a blast) plus one random main-part hit. Returns the hp damage to apply. */
export function bodyBlast(i: i32, strength: i32): i32 {
  let s = strength;
  if (s < 0) s = 0;
  if (s > 100) s = 100;
  if (s == 0) return 0;
  const fs = <f32>s;
  special(i, PART_EAR_L, fs * BLAST_EAR, false);
  special(i, PART_EAR_R, fs * BLAST_EAR, false);
  special(i, PART_EYE_L, fs * BLAST_EYE, false);
  special(i, PART_EYE_R, fs * BLAST_EYE, false);
  const d = <i32>Mathf.round(fs * BLAST_HIT);
  return d > 0 ? bodyHit(i, d, PART_RANDOM) : 0;
}

/** Kernel tick for a living human or animal (never call it for the Hatless). Self-gated: bleeding every 8 ticks, healing and toothache every HEAL_EVERY ticks (toothache for humans only, x3 when hunger < 30). Returns the hp lost to bleeding this tick. */
export function bodyTick(i: i32, tick: i32, human: bool, hunger: i32): i32 {
  let loss: i32 = 0;
  const t = tick + i;
  if ((t & 7) == 0) {
    const bleed = getP(PLANE_BLEED, i);
    if (bleed > 0) {
      loss = bleed >> BLEED_SHIFT;
      let nb = bleed - (1 + (bleed >> CLOT_SHIFT));
      if (nb < 0) nb = 0;
      setP(PLANE_BLEED, i, nb);
    }
  }

  if ((t & (HEAL_EVERY - 1)) == 0) {
    for (let p: i32 = 0; p <= PART_LEG_R; p++) {
      const v = getP(p, i);
      if (v < PART_FULL) setP(p, i, v + 1);
    }
    const toothache = (getP(PLANE_AILMENT, i) & AIL_TOOTHACHE) != 0;
    for (let p: i32 = PART_HAND_L; p <= PART_EAR_R; p++) {
      if (p == PART_MOUTH && toothache) continue;
      const v = getP(p, i);
      if (v != PART_LOST && v < PART_FULL) setP(p, i, v + 1);
    }
    if (human) {
      if (!toothache) {
        const chance: f32 = hunger < 30 ? TOOTHACHE_CHANCE * 3.0 : TOOTHACHE_CHANCE;
        if (randF() < chance) {
          setP(PLANE_AILMENT, i, getP(PLANE_AILMENT, i) | AIL_TOOTHACHE);
        }
      }
      const mouth = getP(PART_MOUTH, i);
      if ((getP(PLANE_AILMENT, i) & AIL_TOOTHACHE) != 0 && mouth != PART_LOST && mouth > TOOTHACHE_FLOOR) {
        setP(PART_MOUTH, i, mouth - 1);
      }
    }
  }
  return loss;
}

/** Bleed level 0..255 of agent i. */
export function bodyBleed(i: i32): i32 { return getP(PLANE_BLEED, i); }

/** Meds: bleed -= MEDS_BLEED (floor 0), every main part +MEDS_HEAL (cap 100). */
export function bodyMeds(i: i32): void {
  let b = getP(PLANE_BLEED, i) - MEDS_BLEED;
  if (b < 0) b = 0;
  setP(PLANE_BLEED, i, b);
  for (let p: i32 = 0; p <= PART_LEG_R; p++) {
    let v = getP(p, i) + MEDS_HEAL;
    if (v > PART_FULL) v = PART_FULL;
    setP(p, i, v);
  }
}

/** Bandage: bleed -> 0. */
export function bodyBandage(i: i32): void { setP(PLANE_BLEED, i, 0); }

/** Dentist: clears AIL_TOOTHACHE, mouth -> DENTIST_MOUTH (unless lost). Returns true if there was a toothache. */
export function bodyDentist(i: i32): bool {
  const ail = getP(PLANE_AILMENT, i);
  const had = (ail & AIL_TOOTHACHE) != 0;
  setP(PLANE_AILMENT, i, ail & ~AIL_TOOTHACHE);
  if (getP(PART_MOUTH, i) != PART_LOST) setP(PART_MOUTH, i, DENTIST_MOUTH);
  return had;
}

export function hasToothache(i: i32): bool {
  return (getP(PLANE_AILMENT, i) & AIL_TOOTHACHE) != 0;
}

/** Better ear (not lost) >= HEAR_MIN. */
export function canHear(i: i32): bool {
  const l = eff(getP(PART_EAR_L, i));
  const r = eff(getP(PART_EAR_R, i));
  const best = l > r ? l : r;
  return best >= HEAR_MIN;
}

/** Mouth not lost and >= SPEAK_MIN, and canHear. */
export function canSpeak(i: i32): bool {
  const m = getP(PART_MOUTH, i);
  return m != PART_LOST && m >= SPEAK_MIN && canHear(i);
}

/** Eyes (lost = 0): (best * 0.75 + worst * 0.25) / 100, floor SIGHT_FLOOR. */
export function sightMul(i: i32): f32 {
  const l = eff(getP(PART_EYE_L, i));
  const r = eff(getP(PART_EYE_R, i));
  const best = <f32>(l > r ? l : r);
  const worst = <f32>(l > r ? r : l);
  const s = (best * 0.75 + worst * 0.25) / 100.0;
  return s < SIGHT_FLOOR ? SIGHT_FLOOR : s;
}

/** Legs: 0.35 + 0.65 * (l + r) / 200, x0.6 if either leg is 0, floor MOVE_FLOOR. */
export function moveMul(i: i32): f32 {
  const l = getP(PART_LEG_L, i);
  const r = getP(PART_LEG_R, i);
  let m: f32 = 0.35 + 0.65 * <f32>(l + r) / 200.0;
  if (l == 0 || r == 0) m *= 0.6;
  return m < MOVE_FLOOR ? MOVE_FLOOR : m;
}

/** Per side s = arm / 100 * (hand lost ? 0.3 : 0.5 + 0.5 * hand / 100); max(s) * 0.85 + min(s) * 0.15, floor STRIKE_FLOOR. */
export function strikeMul(i: i32): f32 {
  const hl = getP(PART_HAND_L, i);
  const hr = getP(PART_HAND_R, i);
  const sL: f32 = <f32>getP(PART_ARM_L, i) / 100.0 * (hl == PART_LOST ? 0.3 : 0.5 + 0.5 * <f32>hl / 100.0);
  const sR: f32 = <f32>getP(PART_ARM_R, i) / 100.0 * (hr == PART_LOST ? 0.3 : 0.5 + 0.5 * <f32>hr / 100.0);
  const hi = sL > sR ? sL : sR;
  const lo = sL > sR ? sR : sL;
  const m = hi * 0.85 + lo * 0.15;
  return m < STRIKE_FLOOR ? STRIKE_FLOOR : m;
}

/** Bit (part - PART_HAND_L) set for each special part that is PART_LOST (7 bits). */
export function bodyLostMask(i: i32): i32 {
  let mask: i32 = 0;
  for (let p: i32 = PART_HAND_L; p <= PART_EAR_R; p++) {
    if (getP(p, i) == PART_LOST) mask |= 1 << (p - PART_HAND_L);
  }
  return mask;
}

/** bodyInit, then every special part whose bit is set in mask becomes PART_LOST. */
export function bodyRestore(i: i32, mask: i32): void {
  bodyInit(i);
  for (let p: i32 = PART_HAND_L; p <= PART_EAR_R; p++) {
    if ((mask & (1 << (p - PART_HAND_L))) != 0) setP(p, i, PART_LOST);
  }
}
