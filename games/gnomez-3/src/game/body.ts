// Body-part health, TS side: the same rules as assembly/body.ts, applied from the main thread (player blows on
// kernel agents, bites on the player, items) straight onto the shared views.body planes. Numbers: bodyParts.ts.
// The kernel alone ticks bleeding, healing and toothache; this module never ticks.
import {
  AIL_TOOTHACHE, BODY, BODY_PLANES, MAIN_PARTS, PART_ARM_L, PART_ARM_R, PART_EAR_L, PART_EAR_R, PART_EYE_L, PART_EYE_R,
  PART_FULL, PART_HAND_L, PART_HAND_R, PART_HEAD, PART_LEG_L, PART_LEG_R, PART_LOST, PART_MOUTH, PART_RANDOM,
  PLANE_AILMENT, PLANE_BLEED, PLANE_RESERVED, bodyIndex,
} from './bodyParts';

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

const noHit = (): BodyHitResult => ({ hpDamage: 0, part: -1, bleedAdded: 0, specials: [] });

function get(body: Uint8Array, slot: number, plane: number): number {
  return body[bodyIndex(plane, slot)]!;
}

function set(body: Uint8Array, slot: number, plane: number, v: number): void {
  body[bodyIndex(plane, slot)] = v;
}

/** Every part PART_FULL, bleed 0, ailments 0. */
export function bodyInit(body: Uint8Array, slot: number): void {
  for (let p = 0; p < PLANE_BLEED; p++) set(body, slot, p, PART_FULL);
  set(body, slot, PLANE_BLEED, 0);
  set(body, slot, PLANE_AILMENT, 0);
  set(body, slot, PLANE_RESERVED, 0);
}

/** Main part for a roll r in 0..99, walking the cumulative BODY.hitWeights. */
function pickPart(r: number): number {
  let sum = 0;
  for (let p = 0; p < BODY.hitWeights.length; p++) {
    sum += BODY.hitWeights[p]!;
    if (r < sum) return p;
  }
  return BODY.hitWeights.length - 1;
}

/** One special part hit: one noise draw, damage, may lose it for good. Null when the part is already lost (no draw). */
function special(body: Uint8Array, slot: number, p: number, base: number, canLose: boolean, rng: BodyRng): SpecialHit | null {
  const v = get(body, slot, p);
  if (v === PART_LOST) return null;
  const bound = Math.min(BODY.specialNoiseMax, base * BODY.specialNoiseFrac);
  const noise = (rng() * 2 - 1) * bound;
  const d = Math.max(0, Math.round(base * BODY.specialShare + noise));
  const nv = Math.max(0, v - d);
  const lost = nv === 0 && canLose && d >= BODY.loseAt;
  set(body, slot, p, lost ? PART_LOST : nv);
  return { part: p, damage: d, lost };
}

/** One blow of `dmg` on agent `slot` at `part` (PART_RANDOM rolls BODY.hitWeights). Does not touch agHp: subtract result.hpDamage yourself. */
export function bodyHit(body: Uint8Array, slot: number, dmg: number, part: number = PART_RANDOM, rng: BodyRng = Math.random): BodyHitResult {
  const d = Math.round(dmg);
  if (d <= 0) return noHit();
  const p = part === PART_RANDOM ? pickPart(Math.floor(rng() * 100)) : part;
  set(body, slot, p, Math.max(0, get(body, slot, p) - d));
  const add = Math.round(d * BODY.bleedMul[p]!);
  set(body, slot, PLANE_BLEED, Math.min(255, get(body, slot, PLANE_BLEED) + add));

  // Each candidate special draws its chance first, then (if it fires) its noise inside special().
  const candidates: number[] = p === PART_HEAD ? [PART_EYE_L, PART_EYE_R, PART_MOUTH, PART_EAR_L, PART_EAR_R]
    : p === PART_ARM_L ? [PART_HAND_L] : p === PART_ARM_R ? [PART_HAND_R] : [];
  const chance = p === PART_HEAD ? BODY.specialChanceHead : BODY.specialChanceHand;
  const specials: SpecialHit[] = [];
  for (const sp of candidates) {
    if (rng() < chance) {
      const h = special(body, slot, sp, d, true, rng);
      if (h) specials.push(h);
    }
  }
  return { hpDamage: Math.max(1, Math.round(d * BODY.hpMul[p]!)), part: p, bleedAdded: add, specials };
}

/** A blast of `strength` 0..100: ears and eyes (never lost by a blast) plus one random main-part hit of strength * BODY.blastHit. */
export function bodyBlast(body: Uint8Array, slot: number, strength: number, rng: BodyRng = Math.random): BodyHitResult {
  const s = Math.min(100, Math.max(0, Math.round(strength)));
  if (s === 0) return noHit();
  const specials: SpecialHit[] = [];
  const targets: [number, number][] = [
    [PART_EAR_L, BODY.blastEar], [PART_EAR_R, BODY.blastEar], [PART_EYE_L, BODY.blastEye], [PART_EYE_R, BODY.blastEye],
  ];
  for (const [p, mul] of targets) {
    const h = special(body, slot, p, s * mul, false, rng);
    if (h) specials.push(h);
  }
  const d = Math.round(s * BODY.blastHit);
  if (d > 0) {
    const hit = bodyHit(body, slot, d, PART_RANDOM, rng);
    return { hpDamage: hit.hpDamage, part: hit.part, bleedAdded: hit.bleedAdded, specials: [...specials, ...hit.specials] };
  }
  return { hpDamage: 0, part: -1, bleedAdded: 0, specials };
}

/** Bandage: bleed -> 0. */
export function bodyBandage(body: Uint8Array, slot: number): void {
  set(body, slot, PLANE_BLEED, 0);
}

/** Meds: bleed -= BODY.medsBleed (floor 0) and every main part +BODY.medsHeal (cap 100). */
export function bodyMeds(body: Uint8Array, slot: number): void {
  set(body, slot, PLANE_BLEED, Math.max(0, get(body, slot, PLANE_BLEED) - BODY.medsBleed));
  for (const p of MAIN_PARTS) set(body, slot, p, Math.min(PART_FULL, get(body, slot, p) + BODY.medsHeal));
}

/** Dentist: clears AIL_TOOTHACHE and sets the mouth to BODY.dentistMouth (unless lost). Returns true if there was a toothache. */
export function bodyDentist(body: Uint8Array, slot: number): boolean {
  const ail = get(body, slot, PLANE_AILMENT);
  const had = (ail & AIL_TOOTHACHE) !== 0;
  set(body, slot, PLANE_AILMENT, ail & ~AIL_TOOTHACHE);
  if (get(body, slot, PART_MOUTH) !== PART_LOST) set(body, slot, PART_MOUTH, BODY.dentistMouth);
  return had;
}

export function hasToothache(body: Uint8Array, slot: number): boolean {
  return (get(body, slot, PLANE_AILMENT) & AIL_TOOTHACHE) !== 0;
}

/** Raw plane value of `part` (0..100, or PART_LOST for a lost special). */
export function partValue(body: Uint8Array, slot: number, part: number): number {
  return get(body, slot, part);
}

export function isLost(body: Uint8Array, slot: number, part: number): boolean {
  return get(body, slot, part) === PART_LOST;
}

/** Bleed level 0..255. */
export function bleedOf(body: Uint8Array, slot: number): number {
  return get(body, slot, PLANE_BLEED);
}

/** Bit (part - PART_HAND_L) for each lost special part. */
export function lostMask(body: Uint8Array, slot: number): number {
  let m = 0;
  for (let p = PART_HAND_L; p <= PART_EAR_R; p++) {
    if (get(body, slot, p) === PART_LOST) m |= 1 << (p - PART_HAND_L);
  }
  return m;
}

// Reusable buffer for the (body, slot) penalty functions: no 16-array allocation per call.
const scratch: number[] = new Array<number>(BODY_PLANES).fill(0);

function load(body: Uint8Array, slot: number): number[] {
  for (let p = 0; p < BODY_PLANES; p++) scratch[p] = get(body, slot, p);
  return scratch;
}

/** The 16 plane values of one agent (for the online YouWire.body and the HUD). */
export function readBody(body: Uint8Array, slot: number): number[] {
  const out: number[] = [];
  for (let p = 0; p < BODY_PLANES; p++) out.push(get(body, slot, p));
  return out;
}

// Penalties from the 16 plane values of one agent (readBody output, or YouWire.body on a guest). A lost special counts as 0.
const eff = (v: number): number => (v === PART_LOST ? 0 : v);

export function hearOf(vals: ArrayLike<number>): boolean {
  return Math.max(eff(vals[PART_EAR_L]!), eff(vals[PART_EAR_R]!)) >= BODY.hearMin;
}

export function speakOf(vals: ArrayLike<number>): boolean {
  const mouth = vals[PART_MOUTH]!;
  return mouth !== PART_LOST && mouth >= BODY.speakMin && hearOf(vals);
}

export function sightOf(vals: ArrayLike<number>): number {
  const a = eff(vals[PART_EYE_L]!);
  const b = eff(vals[PART_EYE_R]!);
  return Math.max(BODY.sightFloor, (Math.max(a, b) * 0.75 + Math.min(a, b) * 0.25) / 100);
}

export function moveOf(vals: ArrayLike<number>): number {
  const l = vals[PART_LEG_L]!;
  const r = vals[PART_LEG_R]!;
  let m = 0.35 + (0.65 * (l + r)) / 200;
  if (Math.min(l, r) === 0) m *= 0.6;
  return Math.max(BODY.moveFloor, m);
}

export function strikeOf(vals: ArrayLike<number>): number {
  const side = (arm: number, hand: number): number => (arm / 100) * (hand === PART_LOST ? 0.3 : 0.5 + (0.5 * hand) / 100);
  const sL = side(vals[PART_ARM_L]!, vals[PART_HAND_L]!);
  const sR = side(vals[PART_ARM_R]!, vals[PART_HAND_R]!);
  return Math.max(BODY.strikeFloor, Math.max(sL, sR) * 0.85 + Math.min(sL, sR) * 0.15);
}

export function canHear(body: Uint8Array, slot: number): boolean {
  return hearOf(load(body, slot));
}

/** Mouth not lost and >= BODY.speakMin, and canHear. */
export function canSpeak(body: Uint8Array, slot: number): boolean {
  return speakOf(load(body, slot));
}

/** Eyes (lost = 0): (best * 0.75 + worst * 0.25) / 100, floor BODY.sightFloor. */
export function sightMul(body: Uint8Array, slot: number): number {
  return sightOf(load(body, slot));
}

/** Legs: 0.35 + 0.65 * (l + r) / 200, x0.6 if either leg is 0, floor BODY.moveFloor. */
export function moveMul(body: Uint8Array, slot: number): number {
  return moveOf(load(body, slot));
}

/** Per side s = arm / 100 * (hand lost ? 0.3 : 0.5 + 0.5 * hand / 100); max(s) * 0.85 + min(s) * 0.15, floor BODY.strikeFloor. */
export function strikeMul(body: Uint8Array, slot: number): number {
  return strikeOf(load(body, slot));
}
