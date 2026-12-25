import { describe, expect, it } from 'vitest';
import { attachProblem, resolveMove, resolveWeapon } from './resolve';
import type { AttachmentDef, MoveDef, WeaponDef } from './types';

function move(id: string, over: Partial<MoveDef> = {}): MoveDef {
  return {
    id, name: id, clip: 'chop', damageMul: 1, rangeMul: 1, arcRad: 0.9, knockMul: 1, staggerS: 0.2,
    cooldownMul: 1, maxTargets: 1, fx: 'slash', ...over,
  };
}

function weapon(over: Partial<WeaponDef> = {}): WeaponDef {
  return {
    id: 'trowel', name: 'Test Trowel', about: '', prefab: null, damage: 10, rangeM: 2, cooldownS: 1, noiseTiles: 4,
    hitChance: 0.8, knockMps: 3, sockets: ['head', 'grip'],
    moves: [move('jab'), move('smash', { heavy: true, fx: 'thump', damageMul: 2 })],
    picker: { kind: 'random', pool: [{ move: 'jab', weight: 10 }, { move: 'smash', weight: 1 }] },
    ...over,
  };
}

function att(over: Partial<AttachmentDef> = {}): AttachmentDef {
  return { id: 'grip-tape', name: 'Grip', about: '', slot: 'grip', prefab: 'x', mods: {}, recipe: {}, ...over };
}

describe('resolveWeapon numbers', () => {
  it('returns the def numbers with no attachments', () => {
    const w = resolveWeapon(weapon(), []);
    expect(w.damage).toBe(10);
    expect(w.rangeM).toBe(2);
    expect(w.cooldownS).toBe(1);
    expect(w.noiseTiles).toBe(4);
    expect(w.hitChance).toBe(0.8);
    expect(w.knockMps).toBe(3);
    expect(w.staggerAdd).toBe(0);
  });

  it('folds multipliers and additions from every attachment', () => {
    const a = att({ mods: { damageMul: 1.5, rangeAdd: 0.5, cooldownMul: 0.5, knockMul: 2, noiseMul: 0.5, hitChanceAdd: -0.1, staggerAdd: 0.3 } });
    const b = att({ id: 'iron-weight', slot: 'head', mods: { damageMul: 2, rangeAdd: 1, staggerAdd: 0.1 } });
    const w = resolveWeapon(weapon(), [a, b]);
    expect(w.damage).toBeCloseTo(30);
    expect(w.rangeM).toBeCloseTo(3.5);
    expect(w.cooldownS).toBeCloseTo(0.5);
    expect(w.knockMps).toBeCloseTo(6);
    expect(w.noiseTiles).toBe(2); // 4 * 0.5 = 2
    expect(w.hitChance).toBeCloseTo(0.7);
    expect(w.staggerAdd).toBeCloseTo(0.4);
  });

  it('uses 1 for a missing multiplier and 0 for a missing addition', () => {
    const w = resolveWeapon(weapon(), [att({ mods: {} })]);
    expect(w.damage).toBe(10);
    expect(w.rangeM).toBe(2);
    expect(w.staggerAdd).toBe(0);
  });

  it('rounds noise to at least 1 tile', () => {
    expect(resolveWeapon(weapon({ noiseTiles: 1 }), [att({ mods: { noiseMul: 0.1 } })]).noiseTiles).toBe(1);
  });

  it('clamps hit chance to 0.05..1', () => {
    expect(resolveWeapon(weapon(), [att({ mods: { hitChanceAdd: 5 } })]).hitChance).toBe(1);
    expect(resolveWeapon(weapon(), [att({ mods: { hitChanceAdd: -5 } })]).hitChance).toBe(0.05);
  });

  it('does not mutate the def or the attachments', () => {
    const d = weapon();
    const a = att({ addMoves: [move('extra')], addPool: [{ step: 0, entry: { move: 'extra', weight: 1 } }], mods: { damageMul: 3 } });
    const snapshot = JSON.stringify([d, a]);
    const w = resolveWeapon(d, [a]);
    expect(JSON.stringify([d, a])).toBe(snapshot);
    w.damage = 999;
    w.moves.jab.damageMul = 42;
    expect(d.moves[0].damageMul).toBe(1);
  });
});

describe('resolveWeapon moves and picker', () => {
  it('adds addMoves and skips an id already present', () => {
    const a = att({ addMoves: [move('extra'), move('jab', { damageMul: 9 })] });
    const w = resolveWeapon(weapon(), [a]);
    expect(Object.keys(w.moves).sort()).toEqual(['extra', 'jab', 'smash']);
    expect(w.moves.jab.damageMul).toBe(1);
  });

  it('merges addPool into a random pool', () => {
    const a = att({ addMoves: [move('extra')], addPool: [{ step: 0, entry: { move: 'extra', weight: 2 } }] });
    const w = resolveWeapon(weapon(), [a]);
    expect(w.picker.kind).toBe('random');
    if (w.picker.kind === 'random') expect(w.picker.pool).toContainEqual({ move: 'extra', weight: 2 });
  });

  it('merges addPool into a shuffle bag as a move id', () => {
    const d = weapon({ picker: { kind: 'shuffle', pool: ['jab'] } });
    const a = att({ addMoves: [move('extra')], addPool: [{ step: 0, entry: { move: 'extra', weight: 1 } }] });
    const w = resolveWeapon(d, [a]);
    expect(w.picker).toEqual({ kind: 'shuffle', pool: ['jab', 'extra'] });
  });

  it('merges addPool into a combo step, with -1 and out-of-range meaning the last step', () => {
    const d = weapon({
      picker: { kind: 'combo', resetS: 1, steps: [[{ move: 'jab', weight: 1 }], [{ move: 'smash', weight: 1 }]] },
    });
    const a = att({
      addMoves: [move('x'), move('y'), move('z')],
      addPool: [
        { step: 0, entry: { move: 'x', weight: 1 } },
        { step: -1, entry: { move: 'y', weight: 1 } },
        { step: 9, entry: { move: 'z', weight: 1 } },
      ],
    });
    const w = resolveWeapon(d, [a]);
    if (w.picker.kind !== 'combo') throw new Error('expected combo');
    expect(w.picker.steps[0].map((e) => e.move)).toEqual(['jab', 'x']);
    expect(w.picker.steps[1].map((e) => e.move)).toEqual(['smash', 'y', 'z']);
  });

  it('skips addPool entries whose move is not in the move list', () => {
    const a = att({ addPool: [{ step: 0, entry: { move: 'ghost', weight: 1 } }] });
    const w = resolveWeapon(weapon(), [a]);
    if (w.picker.kind === 'random') expect(w.picker.pool.map((e) => e.move)).toEqual(['jab', 'smash']);
  });

  it('does not mutate the def picker when merging', () => {
    const d = weapon();
    const before = JSON.stringify(d.picker);
    resolveWeapon(d, [att({ addMoves: [move('extra')], addPool: [{ step: 0, entry: { move: 'extra', weight: 1 } }] })]);
    expect(JSON.stringify(d.picker)).toBe(before);
  });

  it('applies the last heavyFx to heavy moves only', () => {
    const a1 = att({ id: 'nail-studs', slot: 'head', heavyFx: 'spark' });
    const a2 = att({ id: 'sourgrass-charm', slot: 'charm', heavyFx: 'sour-flare' });
    const w = resolveWeapon(weapon(), [a1, a2]);
    expect(w.moves.smash.fx).toBe('sour-flare');
    expect(w.moves.smash.heavy).toBe(true);
    expect(w.moves.jab.fx).toBe('slash');
  });
});

describe('resolveMove', () => {
  const pickOf = (m: string, over: { step?: number; rare?: boolean; finisher?: boolean } = {}) => ({
    move: m, step: over.step ?? 0, rare: over.rare ?? false, finisher: over.finisher ?? false,
  });

  it('computes final numbers for a normal move', () => {
    const w = resolveWeapon(weapon(), []);
    const r = resolveMove(w, pickOf('jab'));
    expect(r.damage).toBe(10);
    expect(r.rangeM).toBe(2);
    expect(r.arcRad).toBe(0.9);
    expect(r.knockMps).toBe(3);
    expect(r.staggerS).toBeCloseTo(0.2);
    expect(r.cooldownS).toBe(1);
    expect(r.noiseTiles).toBe(4);
    expect(r.hitChance).toBe(0.8);
    expect(r.maxTargets).toBe(1);
    expect(r.step).toBe(0);
    expect(r.rare).toBe(false);
    expect(r.finisher).toBe(false);
  });

  it('applies move multipliers and adds attachment stagger', () => {
    const w = resolveWeapon(weapon(), [att({ mods: { staggerAdd: 0.3 } })]);
    const r = resolveMove(w, pickOf('smash', { rare: true }));
    expect(r.damage).toBe(20);
    expect(r.staggerS).toBeCloseTo(0.5);
    expect(r.rare).toBe(true);
  });

  it('gives heavy moves 1.5x noise (rounded)', () => {
    const w = resolveWeapon(weapon(), []);
    expect(resolveMove(w, pickOf('smash')).noiseTiles).toBe(6);
    expect(resolveMove(w, pickOf('jab')).noiseTiles).toBe(4);
  });

  it('a finisher adds 0.1 to hit chance, clamped to 1', () => {
    const w = resolveWeapon(weapon(), []);
    expect(resolveMove(w, pickOf('jab', { finisher: true })).hitChance).toBeCloseTo(0.9);
    const high = resolveWeapon(weapon({ hitChance: 0.97 }), []);
    expect(resolveMove(high, pickOf('jab', { finisher: true })).hitChance).toBe(1);
    expect(resolveMove(w, pickOf('jab', { finisher: true, step: 2 })).step).toBe(2);
  });

  it('falls back to the first def move for an unknown id', () => {
    const w = resolveWeapon(weapon(), []);
    expect(resolveMove(w, pickOf('nope')).move.id).toBe('jab');
  });
});

describe('attachProblem', () => {
  it('reports no sockets for fists', () => {
    expect(attachProblem('fist', [], 'grip-tape')).toBe('Fists take no attachments.');
  });

});
