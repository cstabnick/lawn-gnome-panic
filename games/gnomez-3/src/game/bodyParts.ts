// Body-part health: the shared contract (part ids, plane layout, tuning). Every agent (Hatless, gnome, goblin,
// animal, the player) has it, always on. The kernel (assembly/body.ts) and the TS port (src/game/body.ts) both
// follow these numbers; src/game/body.test.ts checks assembly/body.ts copies them.
//
// Memory: 16 planes of MAX_AGENTS u8 at AG_BODY (kernel 0x5B00000). Plane p of agent slot s is at
// AG_BODY + p * MAX_AGENTS + s; in TS: views.body[p * MAX_AGENTS + s] (see bodyIndex).

export const AG_BODY = 0x5B00000;
export const BODY_PLANES = 16;
export const BODY_MAX_AGENTS = 262144;

// Main parts: health 0..100 (0 = broken / useless until it heals).
export const PART_HEAD = 0;
export const PART_TORSO = 1;
export const PART_ARM_L = 2;
export const PART_ARM_R = 3;
export const PART_LEG_L = 4;
export const PART_LEG_R = 5;
// Special parts: condition 0..100 (0 = out for now, heals back), or PART_LOST (gone for good).
export const PART_HAND_L = 6;
export const PART_HAND_R = 7;
export const PART_EYE_L = 8;
export const PART_EYE_R = 9;
export const PART_MOUTH = 10;
export const PART_EAR_L = 11;
export const PART_EAR_R = 12;
/** Plane 13: bleed level 0..255 (drains hp in the kernel tick, clots slowly). */
export const PLANE_BLEED = 13;
/** Plane 14: ailment bits (AIL_TOOTHACHE). */
export const PLANE_AILMENT = 14;
/** Plane 15: reserved, always 0. */
export const PLANE_RESERVED = 15;

export const MAIN_PARTS = [PART_HEAD, PART_TORSO, PART_ARM_L, PART_ARM_R, PART_LEG_L, PART_LEG_R] as const;
export const SPECIAL_PARTS = [PART_HAND_L, PART_HAND_R, PART_EYE_L, PART_EYE_R, PART_MOUTH, PART_EAR_L, PART_EAR_R] as const;
export const PART_NAMES = ['Head', 'Torso', 'Left arm', 'Right arm', 'Left leg', 'Right leg',
  'Left hand', 'Right hand', 'Left eye', 'Right eye', 'Mouth', 'Left ear', 'Right ear'] as const;

export const PART_FULL = 100;
export const PART_LOST = 255;
export const AIL_TOOTHACHE = 1;

/** Pass as `part` to bodyHit to roll the part from HIT_WEIGHTS. */
export const PART_RANDOM = -1;

export const BODY = {
  /** Chance weights (sum 100) of a random hit landing on head, torso, armL, armR, legL, legR. */
  hitWeights: [10, 34, 14, 14, 14, 14],
  /** hp damage = blow damage * this, per main part (head takes the bonus, limbs absorb some). */
  hpMul: [1.6, 1.0, 0.7, 0.7, 0.7, 0.7],
  /** bleed added = blow damage * this, per main part (arms, legs and torso bleed most). */
  bleedMul: [0.15, 0.45, 0.4, 0.4, 0.4, 0.4],
  /** Chance each special part under the hit part is caught (head: eyes, mouth, ears; arm: its hand). */
  specialChanceHead: 0.35,
  specialChanceHand: 0.6,
  /** Special damage = round(dmg * specialShare + noise), noise uniform in +-min(specialNoiseMax, dmg * specialNoiseFrac); floor 0. */
  specialShare: 0.8,
  specialNoiseMax: 12,
  specialNoiseFrac: 0.5,
  /** A special part that reaches 0 from a single special hit of at least this much is lost for good. */
  loseAt: 20,
  /** Blast (strength 0..100): ears take strength * blastEar, eyes strength * blastEye (same +-noise), never lost by a blast; plus one random main-part hit of strength * blastHit. */
  blastEar: 1.25,
  blastEye: 0.3,
  blastHit: 0.4,
  /** Kernel tick (humans and animals; the Hatless do not bleed): every 8 ticks hp -= bleed >> bleedShift, then bleed -= 1 + (bleed >> clotShift) (floor 0). Small cracks close without harm; big ones cost a lot. */
  bleedShift: 3,
  clotShift: 3,
  /** Kernel tick (1 Hz): every healEvery ticks every main part and every special that is not lost heals +1 (the mouth not while AIL_TOOTHACHE). */
  healEvery: 8,
  /** Kernel tick (humans; the kernel runs at 1 Hz, a check every healEvery = 8 s, so 0.0025 is about one bad tooth per hour of play): toothache onset chance per check (x3 when hunger < 30); while set, mouth -1 per check down to toothacheFloor (below speakMin: an untreated tooth ends up stopping speech). */
  toothacheChance: 0.0025,
  toothacheFloor: 30,
  /** Dentist (pliers, or a kernel gnome spending meds on it): clears AIL_TOOTHACHE and sets the mouth to this (cannot speak until it heals back to speakMin). */
  dentistMouth: 5,
  /** Bandage: bleed -> 0. Meds: bleed -= medsBleed (floor 0) and every main part +medsHeal (cap 100). */
  medsBleed: 128,
  medsHeal: 20,
  /** Talking needs mouth >= speakMin (not lost) and hearing. Hearing needs the better ear >= hearMin (not lost). */
  speakMin: 40,
  hearMin: 30,
  /** Floors of the penalty multipliers. */
  sightFloor: 0.15,
  moveFloor: 0.25,
  strikeFloor: 0.25,
} as const;

/** Index into views.body for plane p of agent slot s. */
export function bodyIndex(plane: number, slot: number): number {
  return plane * BODY_MAX_AGENTS + slot;
}
