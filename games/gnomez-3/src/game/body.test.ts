import { describe, expect, it } from 'vitest';
import kernelBody from '../../assembly/body.ts?raw';
import {
  AG_BODY, AIL_TOOTHACHE, BODY, BODY_MAX_AGENTS, PART_ARM_L, PART_ARM_R, PART_EAR_L, PART_EAR_R, PART_EYE_L,
  PART_EYE_R, PART_FULL, PART_HAND_L, PART_HAND_R, PART_HEAD, PART_LEG_L, PART_LEG_R, PART_LOST, PART_MOUTH,
  PART_RANDOM, PART_TORSO, PLANE_AILMENT, PLANE_BLEED, bodyIndex,
} from './bodyParts';
import {
  type BodyRng, bleedOf, bodyBandage, bodyBlast, bodyDentist, bodyHit, bodyInit, bodyMeds, canHear, canSpeak,
  hasToothache, hearOf, isLost, lostMask, moveMul, moveOf, partValue, readBody, sightMul, sightOf, speakOf,
  strikeMul, strikeOf,
} from './body';

const SLOT = 5;

function fresh(): Uint8Array {
  const body = new Uint8Array(16 * BODY_MAX_AGENTS);
  bodyInit(body, SLOT);
  return body;
}

function setPlane(body: Uint8Array, plane: number, v: number): void {
  body[bodyIndex(plane, SLOT)] = v;
}

/** Rng that returns the given values in turn; throws if the code draws more than it expects. */
function scripted(vals: number[]): BodyRng {
  let i = 0;
  return () => {
    if (i >= vals.length) throw new Error(`unexpected draw #${i + 1}`);
    return vals[i++]!;
  };
}

/** Rng that must never be called. */
const noDraw: BodyRng = () => {
  throw new Error('unexpected draw');
};

const constant = (v: number): BodyRng => () => v;

describe('bodyInit', () => {
  it('sets the main and special parts to 100 and the bleed, ailment and reserved planes to 0', () => {
    const body = fresh();
    expect(readBody(body, SLOT)).toEqual([...new Array(13).fill(PART_FULL), 0, 0, 0]);
    expect(bleedOf(body, SLOT)).toBe(0);
    expect(hasToothache(body, SLOT)).toBe(false);
  });
});

describe('bodyHit', () => {
  it('a head hit of 40 with no specials: hp 64, head 60, bleed 6', () => {
    const body = fresh();
    const r = bodyHit(body, SLOT, 40, PART_HEAD, scripted([0.9, 0.9, 0.9, 0.9, 0.9]));
    expect(r.hpDamage).toBe(64);
    expect(r.part).toBe(PART_HEAD);
    expect(r.bleedAdded).toBe(6);
    expect(r.specials).toEqual([]);
    expect(partValue(body, SLOT, PART_HEAD)).toBe(60);
    expect(bleedOf(body, SLOT)).toBe(6);
  });

  it('a torso hit of 40 bleeds 18, does 40 hp and draws no specials', () => {
    const body = fresh();
    const r = bodyHit(body, SLOT, 40, PART_TORSO, noDraw);
    expect(r.hpDamage).toBe(40);
    expect(r.bleedAdded).toBe(18);
    expect(r.specials).toEqual([]);
    expect(partValue(body, SLOT, PART_TORSO)).toBe(60);
    expect(bleedOf(body, SLOT)).toBe(18);
  });

  it('zero or negative damage changes nothing and draws nothing', () => {
    const body = fresh();
    const r = bodyHit(body, SLOT, 0, PART_RANDOM, noDraw);
    expect(r).toEqual({ hpDamage: 0, part: -1, bleedAdded: 0, specials: [] });
    expect(readBody(body, SLOT)).toEqual(readBody(fresh(), SLOT));
  });

  it('a random hit rolls the part from the cumulative hit weights', () => {
    expect(bodyHit(fresh(), SLOT, 10, PART_RANDOM, constant(0)).part).toBe(PART_HEAD); // r 0 -> head (weight 10)
    expect(bodyHit(fresh(), SLOT, 10, PART_RANDOM, constant(0.5)).part).toBe(PART_ARM_L); // r 50 -> armL (sum 58)
    expect(bodyHit(fresh(), SLOT, 10, PART_RANDOM, constant(0.9)).part).toBe(PART_LEG_R); // r 90 -> legR (sum 100)
  });

  it('a special noise draw lands within the bound: dmg 40 gives 20 at the low end and 44 at the high end', () => {
    const low = fresh();
    const rLow = bodyHit(low, SLOT, 40, PART_HEAD, scripted([0, 0, 0.9, 0.9, 0.9, 0.9]));
    expect(rLow.specials).toEqual([{ part: PART_EYE_L, damage: 20, lost: false }]);
    expect(partValue(low, SLOT, PART_EYE_L)).toBe(80);

    const high = fresh();
    const rHigh = bodyHit(high, SLOT, 40, PART_HEAD, scripted([0, 0.999999, 0.9, 0.9, 0.9, 0.9]));
    expect(rHigh.specials[0]!.damage).toBe(44);
    expect(rHigh.specials[0]!.damage).toBeGreaterThanOrEqual(20);
    expect(rHigh.specials[0]!.damage).toBeLessThanOrEqual(44);
  });

  it('an arm hit can take the hand (chance 0.6), with the same noise rule', () => {
    const body = fresh();
    const r = bodyHit(body, SLOT, 40, PART_ARM_L, scripted([0.1, 0.5]));
    expect(r.specials).toEqual([{ part: PART_HAND_L, damage: 32, lost: false }]);
    expect(partValue(body, SLOT, PART_HAND_L)).toBe(68);
  });

  it('a special that reaches 0 from a hit of at least 20 is lost for good', () => {
    const body = fresh();
    setPlane(body, PART_EYE_L, 15);
    const r = bodyHit(body, SLOT, 40, PART_HEAD, scripted([0, 0, 0.9, 0.9, 0.9, 0.9]));
    expect(r.specials).toEqual([{ part: PART_EYE_L, damage: 20, lost: true }]);
    expect(isLost(body, SLOT, PART_EYE_L)).toBe(true);
    expect(partValue(body, SLOT, PART_EYE_L)).toBe(PART_LOST);
  });

  it('a special that reaches 0 from a hit under 20 is not lost', () => {
    const body = fresh();
    setPlane(body, PART_EYE_L, 5);
    const r = bodyHit(body, SLOT, 20, PART_HEAD, scripted([0, 0, 0.9, 0.9, 0.9, 0.9]));
    expect(r.specials[0]).toEqual({ part: PART_EYE_L, damage: 6, lost: false });
    expect(partValue(body, SLOT, PART_EYE_L)).toBe(0);
    expect(isLost(body, SLOT, PART_EYE_L)).toBe(false);
  });

  it('a damage of at least 20 that does not reach 0 is not lost', () => {
    const body = fresh();
    const r = bodyHit(body, SLOT, 40, PART_HEAD, scripted([0, 0, 0.9, 0.9, 0.9, 0.9]));
    expect(r.specials[0]!.damage).toBe(20);
    expect(partValue(body, SLOT, PART_EYE_L)).toBe(80);
    expect(isLost(body, SLOT, PART_EYE_L)).toBe(false);
  });
});

describe('bodyBlast', () => {
  it('strength 0 does nothing and draws nothing', () => {
    const body = fresh();
    expect(bodyBlast(body, SLOT, 0, noDraw)).toEqual({ hpDamage: 0, part: -1, bleedAdded: 0, specials: [] });
  });

  it('never loses an ear or eye, and hits one random main part', () => {
    const body = fresh();
    setPlane(body, PART_EAR_L, 5);
    // rng always 0.9: every ear/eye noise is positive, and the random roll lands on the right leg.
    const r = bodyBlast(body, SLOT, 100, constant(0.9));
    expect(r.part).toBe(PART_LEG_R);
    expect(r.hpDamage).toBe(28);
    expect(r.specials.map((s) => s.part)).toEqual([PART_EAR_L, PART_EAR_R, PART_EYE_L, PART_EYE_R]);
    expect(r.specials.some((s) => s.lost)).toBe(false);
    expect(partValue(body, SLOT, PART_EAR_L)).toBe(0);
    expect(isLost(body, SLOT, PART_EAR_L)).toBe(false);
    expect(partValue(body, SLOT, PART_LEG_R)).toBe(60);
  });
});

describe('care items', () => {
  it('bandage stops the bleeding', () => {
    const body = fresh();
    setPlane(body, PLANE_BLEED, 200);
    bodyBandage(body, SLOT);
    expect(bleedOf(body, SLOT)).toBe(0);
  });

  it('meds take 128 off the bleed (floor 0) and heal every main part 20 (cap 100)', () => {
    const body = fresh();
    setPlane(body, PLANE_BLEED, 200);
    setPlane(body, PART_HEAD, 50);
    setPlane(body, PART_TORSO, 95);
    bodyMeds(body, SLOT);
    expect(bleedOf(body, SLOT)).toBe(72);
    expect(partValue(body, SLOT, PART_HEAD)).toBe(70);
    expect(partValue(body, SLOT, PART_TORSO)).toBe(100);
    setPlane(body, PLANE_BLEED, 10);
    bodyMeds(body, SLOT);
    expect(bleedOf(body, SLOT)).toBe(0);
  });

  it('the dentist clears the toothache, sets the mouth to 5 and reports whether there was one', () => {
    const body = fresh();
    setPlane(body, PLANE_AILMENT, AIL_TOOTHACHE);
    setPlane(body, PART_MOUTH, 20);
    expect(hasToothache(body, SLOT)).toBe(true);
    expect(bodyDentist(body, SLOT)).toBe(true);
    expect(hasToothache(body, SLOT)).toBe(false);
    expect(partValue(body, SLOT, PART_MOUTH)).toBe(BODY.dentistMouth);
    expect(bodyDentist(body, SLOT)).toBe(false);
  });

  it('the dentist leaves a lost mouth lost', () => {
    const body = fresh();
    setPlane(body, PART_MOUTH, PART_LOST);
    expect(bodyDentist(body, SLOT)).toBe(false);
    expect(partValue(body, SLOT, PART_MOUTH)).toBe(PART_LOST);
  });
});

describe('penalties', () => {
  const vals = (over: Partial<Record<number, number>> = {}): number[] => {
    const v = [...new Array(13).fill(PART_FULL), 0, 0, 0];
    for (const [k, x] of Object.entries(over)) v[Number(k)] = x!;
    return v;
  };

  it('hearing needs the better ear at 30 (a lost ear does not count)', () => {
    expect(hearOf(vals({ [PART_EAR_L]: 0, [PART_EAR_R]: 29 }))).toBe(false);
    expect(hearOf(vals({ [PART_EAR_L]: 0, [PART_EAR_R]: 30 }))).toBe(true);
    expect(hearOf(vals({ [PART_EAR_L]: PART_LOST, [PART_EAR_R]: PART_LOST }))).toBe(false);
    expect(hearOf(vals({ [PART_EAR_L]: PART_LOST, [PART_EAR_R]: 40 }))).toBe(true);
  });

  it('speaking needs a mouth that is not lost, at least 40, and hearing', () => {
    expect(speakOf(vals({ [PART_MOUTH]: PART_LOST }))).toBe(false);
    expect(speakOf(vals({ [PART_MOUTH]: 39 }))).toBe(false);
    expect(speakOf(vals({ [PART_MOUTH]: 40 }))).toBe(true);
    expect(speakOf(vals({ [PART_MOUTH]: 100, [PART_EAR_L]: 0, [PART_EAR_R]: 0 }))).toBe(false);
  });

  it('sight: two good eyes give 1, the worse eye weighs a quarter, lost eyes count 0, floor 0.15', () => {
    expect(sightOf(vals({ [PART_EYE_L]: 100, [PART_EYE_R]: 100 }))).toBeCloseTo(1);
    expect(sightOf(vals({ [PART_EYE_L]: 100, [PART_EYE_R]: 0 }))).toBeCloseTo(0.75);
    expect(sightOf(vals({ [PART_EYE_L]: PART_LOST, [PART_EYE_R]: 100 }))).toBeCloseTo(0.75);
    expect(sightOf(vals({ [PART_EYE_L]: 0, [PART_EYE_R]: 0 }))).toBeCloseTo(0.15);
    expect(sightOf(vals({ [PART_EYE_L]: PART_LOST, [PART_EYE_R]: PART_LOST }))).toBeCloseTo(0.15);
  });

  it('movement: full legs 1, one leg at 0 x0.6, both at 0 floors at 0.25', () => {
    expect(moveOf(vals({ [PART_LEG_L]: 100, [PART_LEG_R]: 100 }))).toBeCloseTo(1);
    expect(moveOf(vals({ [PART_LEG_L]: 0, [PART_LEG_R]: 100 }))).toBeCloseTo(0.405);
    expect(moveOf(vals({ [PART_LEG_L]: 0, [PART_LEG_R]: 0 }))).toBeCloseTo(0.25);
  });

  it('strike: healthy arms and hands 1; a lost hand counts 0.3 of the arm; floor 0.25', () => {
    expect(strikeOf(vals({ [PART_ARM_L]: 100, [PART_ARM_R]: 100, [PART_HAND_L]: 100, [PART_HAND_R]: 100 }))).toBeCloseTo(1);
    expect(strikeOf(vals({ [PART_ARM_L]: 100, [PART_ARM_R]: 100, [PART_HAND_L]: PART_LOST, [PART_HAND_R]: PART_LOST })))
      .toBeCloseTo(0.3);
    expect(strikeOf(vals({ [PART_ARM_L]: 0, [PART_ARM_R]: 100, [PART_HAND_L]: 100, [PART_HAND_R]: 100 }))).toBeCloseTo(0.85);
    expect(strikeOf(vals({ [PART_ARM_L]: 0, [PART_ARM_R]: 0 }))).toBeCloseTo(0.25);
  });

  it('the (body, slot) versions agree with the values versions', () => {
    const body = fresh();
    setPlane(body, PART_EYE_R, 40);
    setPlane(body, PART_LEG_L, 0);
    setPlane(body, PART_MOUTH, 30);
    const v = readBody(body, SLOT);
    expect(canHear(body, SLOT)).toBe(hearOf(v));
    expect(canSpeak(body, SLOT)).toBe(speakOf(v));
    expect(sightMul(body, SLOT)).toBeCloseTo(sightOf(v));
    expect(moveMul(body, SLOT)).toBeCloseTo(moveOf(v));
    expect(strikeMul(body, SLOT)).toBeCloseTo(strikeOf(v));
  });
});

describe('lostMask', () => {
  it('sets bit (part - PART_HAND_L) for each lost special part', () => {
    const body = fresh();
    expect(lostMask(body, SLOT)).toBe(0);
    setPlane(body, PART_HAND_L, PART_LOST);
    setPlane(body, PART_EYE_R, PART_LOST);
    expect(lostMask(body, SLOT)).toBe((1 << 0) | (1 << 3));
    for (const p of [PART_HAND_L, PART_HAND_R, PART_EYE_L, PART_EYE_R, PART_MOUTH, PART_EAR_L, PART_EAR_R]) {
      setPlane(body, p, PART_LOST);
    }
    expect(lostMask(body, SLOT)).toBe(127);
  });
});

describe('parity with assembly/body.ts', () => {
  const constOf = (name: string): number => {
    const m = new RegExp(`const ${name}: \\w+ = ([^;]+);`).exec(kernelBody);
    if (!m) throw new Error(`assembly/body.ts has no const ${name}`);
    return Number(m[1]);
  };

  it('every kernel const equals its BODY value or bodyParts.ts constant', () => {
    const limbsEqual = (a: readonly number[]): number => {
      expect(new Set(a.slice(2)).size).toBe(1);
      return a[2]!;
    };
    const expected: [string, number][] = [
      ['HIT_W_HEAD', BODY.hitWeights[0]], ['HIT_W_TORSO', BODY.hitWeights[1]], ['HIT_W_LIMB', limbsEqual(BODY.hitWeights)],
      ['HP_MUL_HEAD', BODY.hpMul[0]], ['HP_MUL_TORSO', BODY.hpMul[1]], ['HP_MUL_LIMB', limbsEqual(BODY.hpMul)],
      ['BLEED_MUL_HEAD', BODY.bleedMul[0]], ['BLEED_MUL_TORSO', BODY.bleedMul[1]], ['BLEED_MUL_LIMB', limbsEqual(BODY.bleedMul)],
      ['SPECIAL_CHANCE_HEAD', BODY.specialChanceHead], ['SPECIAL_CHANCE_HAND', BODY.specialChanceHand],
      ['SPECIAL_SHARE', BODY.specialShare], ['SPECIAL_NOISE_MAX', BODY.specialNoiseMax],
      ['SPECIAL_NOISE_FRAC', BODY.specialNoiseFrac], ['LOSE_AT', BODY.loseAt],
      ['BLAST_EAR', BODY.blastEar], ['BLAST_EYE', BODY.blastEye], ['BLAST_HIT', BODY.blastHit],
      ['BLEED_SHIFT', BODY.bleedShift], ['CLOT_SHIFT', BODY.clotShift], ['HEAL_EVERY', BODY.healEvery],
      ['TOOTHACHE_CHANCE', BODY.toothacheChance], ['TOOTHACHE_FLOOR', BODY.toothacheFloor],
      ['DENTIST_MOUTH', BODY.dentistMouth], ['MEDS_BLEED', BODY.medsBleed], ['MEDS_HEAL', BODY.medsHeal],
      ['SPEAK_MIN', BODY.speakMin], ['HEAR_MIN', BODY.hearMin],
      ['SIGHT_FLOOR', BODY.sightFloor], ['MOVE_FLOOR', BODY.moveFloor], ['STRIKE_FLOOR', BODY.strikeFloor],
      ['AG_BODY', AG_BODY], ['PART_RANDOM', PART_RANDOM], ['PART_FULL', PART_FULL], ['PART_LOST', PART_LOST],
      ['AIL_TOOTHACHE', AIL_TOOTHACHE],
    ];
    for (const [name, value] of expected) {
      expect(constOf(name), name).toBeCloseTo(value, 10);
    }
  });
});
