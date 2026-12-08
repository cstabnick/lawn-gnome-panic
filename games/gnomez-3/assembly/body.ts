// Body-part health for every agent (kernel side). Contract and numbers: src/game/bodyParts.ts (the TS twin is
// src/game/body.ts; src/game/body.test.ts checks the constants below match bodyParts.ts).
// 16 u8 planes of MAX_AGENTS at AG_BODY: plane p of agent i is at AG_BODY + p * MAX_AGENTS + i.
// FOUNDATION STUBS: the bodies below are placeholders with the final signatures; the kernel body issue fills them in.
import { randF } from './rng';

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
const BLAST_EAR: f32 = 1.0;
const BLAST_EYE: f32 = 0.3;
const BLAST_HIT: f32 = 0.4;
const BLEED_SHIFT: i32 = 5;
const CLOT_SHIFT: i32 = 6;
const HEAL_EVERY: i32 = 32;
const TOOTHACHE_CHANCE: f32 = 0.0005;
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

/** Host: pointer of plane 0 (the JS view spans 16 * MAX_AGENTS bytes from here). */
export function getBodyPtr(): usize { return AG_BODY; }

/** Every part PART_FULL, bleed 0, ailments 0, reserved 0. Call on spawn and before bodyRestore. */
export function bodyInit(i: i32): void {
  void i;
}

/** One blow of `dmg` on agent i at `part` (PART_RANDOM rolls HIT_W_*). Wears the part, adds bleed, may catch specials. Returns the hp damage to apply (the caller subtracts it from AG_HP and handles death). */
export function bodyHit(i: i32, dmg: i32, part: i32): i32 {
  void i; void part;
  return dmg;
}

/** A blast of `strength` 0..100 near agent i: ears and eyes take damage (never lost by a blast) plus one random main-part hit. Returns the hp damage to apply. */
export function bodyBlast(i: i32, strength: i32): i32 {
  void i; void strength;
  return 0;
}

/** Kernel tick for a living human or animal (never call it for the Hatless). Self-gated: bleeding every 8 ticks, healing and toothache every HEAL_EVERY ticks (toothache for humans only, x3 when hunger < 30). Returns the hp lost to bleeding this tick. */
export function bodyTick(i: i32, tick: i32, human: bool, hunger: i32): i32 {
  void i; void tick; void human; void hunger;
  return 0;
}

/** Bleed level 0..255 of agent i. */
export function bodyBleed(i: i32): i32 { void i; return 0; }

/** Meds: bleed -= MEDS_BLEED (floor 0), every main part +MEDS_HEAL (cap 100). */
export function bodyMeds(i: i32): void { void i; }

/** Bandage: bleed -> 0. */
export function bodyBandage(i: i32): void { void i; }

/** Dentist: clears AIL_TOOTHACHE, mouth -> DENTIST_MOUTH (unless lost). Returns true if there was a toothache. */
export function bodyDentist(i: i32): bool { void i; return false; }

export function hasToothache(i: i32): bool { void i; return false; }

/** Better ear (not lost) >= HEAR_MIN. */
export function canHear(i: i32): bool { void i; return true; }

/** Mouth not lost and >= SPEAK_MIN, and canHear. */
export function canSpeak(i: i32): bool { void i; return true; }

/** Eyes (lost = 0): (best * 0.75 + worst * 0.25) / 100, floor SIGHT_FLOOR. */
export function sightMul(i: i32): f32 { void i; return 1.0; }

/** Legs: 0.35 + 0.65 * (l + r) / 200, x0.6 if either leg is 0, floor MOVE_FLOOR. */
export function moveMul(i: i32): f32 { void i; return 1.0; }

/** Per side s = arm / 100 * (hand lost ? 0.3 : 0.5 + 0.5 * hand / 100); max(s) * 0.85 + min(s) * 0.15, floor STRIKE_FLOOR. */
export function strikeMul(i: i32): f32 { void i; return 1.0; }

/** Bit (part - PART_HAND_L) set for each special part that is PART_LOST (7 bits). */
export function bodyLostMask(i: i32): i32 { void i; return 0; }

/** bodyInit, then every special part whose bit is set in mask becomes PART_LOST. */
export function bodyRestore(i: i32, mask: i32): void { void i; void mask; }
