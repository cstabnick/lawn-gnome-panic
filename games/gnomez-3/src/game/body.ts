// Body-part health, TS side: the same rules as assembly/body.ts, applied from the main thread (player blows on
// kernel agents, bites on the player, items) straight onto the shared views.body planes. Numbers: bodyParts.ts.
// The kernel alone ticks bleeding, healing and toothache; this module never ticks.
// FOUNDATION STUBS: the bodies below are placeholders with the final signatures; the TS body issue fills them in.
import { PART_RANDOM, PART_TORSO } from './bodyParts';

export type BodyRng = () => number;

export interface SpecialHit { part: number; damage: number; lost: boolean }

export interface BodyHitResult {
  /** hp damage to subtract from agHp (already rounded, >= 0). */
  hpDamage: number;
  /** Main part that took the blow (PART_HEAD..PART_LEG_R), or -1 for a blast with no main-part hit. */
  part: number;
  /** Bleed added this blow. */
  bleedAdded: number;
  /** Special parts caught by the blow (empty if none). */
  specials: SpecialHit[];
}

/** Every part PART_FULL, bleed 0, ailments 0. */
export function bodyInit(body: Uint8Array, slot: number): void {
  void body; void slot;
}

/** One blow of `dmg` on agent `slot` at `part` (PART_RANDOM rolls BODY.hitWeights). Does not touch agHp: subtract result.hpDamage yourself. */
export function bodyHit(body: Uint8Array, slot: number, dmg: number, part: number = PART_RANDOM, rng: BodyRng = Math.random): BodyHitResult {
  void body; void slot; void part; void rng;
  return { hpDamage: dmg, part: PART_TORSO, bleedAdded: 0, specials: [] };
}

/** A blast of `strength` 0..100: ears and eyes (never lost by a blast) plus one random main-part hit of strength * BODY.blastHit. */
export function bodyBlast(body: Uint8Array, slot: number, strength: number, rng: BodyRng = Math.random): BodyHitResult {
  void body; void slot; void strength; void rng;
  return { hpDamage: 0, part: -1, bleedAdded: 0, specials: [] };
}

/** Bandage: bleed -> 0. */
export function bodyBandage(body: Uint8Array, slot: number): void { void body; void slot; }

/** Meds: bleed -= BODY.medsBleed (floor 0), every main part +BODY.medsHeal (cap 100). */
export function bodyMeds(body: Uint8Array, slot: number): void { void body; void slot; }

/** Dentist: clears AIL_TOOTHACHE, mouth -> BODY.dentistMouth (unless lost). Returns true if there was a toothache. */
export function bodyDentist(body: Uint8Array, slot: number): boolean { void body; void slot; return false; }

export function hasToothache(body: Uint8Array, slot: number): boolean { void body; void slot; return false; }

/** Raw plane value of `part` (0..100, or PART_LOST for a lost special). */
export function partValue(body: Uint8Array, slot: number, part: number): number { void body; void slot; void part; return 100; }

export function isLost(body: Uint8Array, slot: number, part: number): boolean { void body; void slot; void part; return false; }

/** Bleed level 0..255. */
export function bleedOf(body: Uint8Array, slot: number): number { void body; void slot; return 0; }

/** Bit (part - PART_HAND_L) for each lost special part. */
export function lostMask(body: Uint8Array, slot: number): number { void body; void slot; return 0; }

/** Better ear (not lost) >= BODY.hearMin. */
export function canHear(body: Uint8Array, slot: number): boolean { void body; void slot; return true; }

/** Mouth not lost and >= BODY.speakMin, and canHear. */
export function canSpeak(body: Uint8Array, slot: number): boolean { void body; void slot; return true; }

/** Eyes (lost = 0): (best * 0.75 + worst * 0.25) / 100, floor BODY.sightFloor. */
export function sightMul(body: Uint8Array, slot: number): number { void body; void slot; return 1; }

/** Legs: 0.35 + 0.65 * (l + r) / 200, x0.6 if either leg is 0, floor BODY.moveFloor. */
export function moveMul(body: Uint8Array, slot: number): number { void body; void slot; return 1; }

/** Per side s = arm / 100 * (hand lost ? 0.3 : 0.5 + 0.5 * hand / 100); max(s) * 0.85 + min(s) * 0.15, floor BODY.strikeFloor. */
export function strikeMul(body: Uint8Array, slot: number): number { void body; void slot; return 1; }

/** The 16 plane values of one agent (for the online YouWire.body and the HUD). */
export function readBody(body: Uint8Array, slot: number): number[] { void body; void slot; return new Array(16).fill(100); }

// Penalties from the 16 plane values of one agent (readBody output, or YouWire.body on a guest). The (body, slot)
// versions above give the same answers as these on readBody(body, slot).
export function hearOf(vals: ArrayLike<number>): boolean { void vals; return true; }
export function speakOf(vals: ArrayLike<number>): boolean { void vals; return true; }
export function sightOf(vals: ArrayLike<number>): number { void vals; return 1; }
export function moveOf(vals: ArrayLike<number>): number { void vals; return 1; }
export function strikeOf(vals: ArrayLike<number>): number { void vals; return 1; }
