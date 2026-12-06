import { describe, expect, it } from 'vitest';
import type { ItemStack } from '../types';
import {
  allStacks, autoPack, canPut, centreOfMass, emptyHod, hodMass, loadFactor, loadRatio, putItem, stackHeight, takeItem,
} from './load';

const st = (kind: ItemStack['kind'], count = 1, extra: Partial<ItemStack> = {}): ItemStack =>
  ({ kind, count, condition: 1, soak: 0, ...extra });

describe('load', () => {
  it('autoPack of three seed sacks puts all in low at r 0.6', () => {
    const r = autoPack([st('seedSack'), st('seedSack'), st('seedSack')]);
    expect(r.reason).toBeNull();
    expect(r.left).toEqual([]);
    expect(r.hod.low?.count).toBe(3);
    expect(r.hod.mid).toBeNull();
    expect(loadRatio(r.hod)).toBeCloseTo(0.6, 9);
  });

  it('autoPack over 30 kg returns a reason and the items left out', () => {
    const r = autoPack([st('vaneCasting'), st('vaneCasting'), st('vaneCasting')]);
    expect(r.reason).toBe('Too heavy to stand up with');
    expect(r.left.length).toBeGreaterThan(0);
    expect(hodMass(r.hod)).toBeLessThanOrEqual(30);
  });

  it('autoPack never puts a clay jar on a hook', () => {
    const r = autoPack([st('clayJar', 4), st('clayJar', 4), st('clayJar', 4)]);
    expect(r.hod.hookL).toBeNull();
    expect(r.hod.hookR).toBeNull();
    expect(r.left.some((s) => s.kind === 'clayJar')).toBe(true);
  });

  it('one rope on the left hook leans the centre of mass to the left', () => {
    const h = emptyHod();
    putItem(h, 'hookL', st('rope'));
    expect(centreOfMass(h).side).toBeGreaterThan(0.01);
  });

  it('ropes on both hooks balance the centre of mass', () => {
    const h = emptyHod();
    putItem(h, 'hookL', st('rope'));
    putItem(h, 'hookR', st('rope'));
    expect(Math.abs(centreOfMass(h).side)).toBeLessThan(1e-6);
  });

  it('canPut gives the exact reasons', () => {
    const h = emptyHod();
    putItem(h, 'low', st('plank'));
    expect(canPut(h, 'low', st('seedSack'))).toBe('Slot holds something else');

    const s = emptyHod();
    putItem(s, 'low', st('seedSack', 3));
    expect(canPut(s, 'low', st('seedSack', 2))).toBe('Too many for one slot');

    const w = emptyHod();
    expect(canPut(w, 'hookL', st('plank', 3))).toBe('Too heavy for this slot');
    expect(canPut(w, 'hookL', st('clayJar'))).toBe("Fragile cargo can't hang on a hook");
    expect(canPut(w, 'low', st('plank', 2))).toBeNull();

    const f = emptyHod();
    putItem(f, 'low', st('vaneCasting'));
    putItem(f, 'mid', st('seedSack', 3));
    putItem(f, 'hookL', st('rope', 3));
    putItem(f, 'hookR', st('rope', 3));
    expect(hodMass(f)).toBeCloseTo(27, 9);
    expect(canPut(f, 'hands', st('seedSack', 2))).toBe('Too heavy to stand up with');
    expect(canPut(f, 'hands', st('seedSack', 1))).toBeNull();
  });

  it('loadFactor follows the overload slope', () => {
    expect(loadFactor(0.5)).toBe(1);
    expect(loadFactor(1.5)).toBe(0.75);
    expect(loadFactor(2)).toBe(0.5);
    expect(loadFactor(2.5)).toBe(0);
  });

  it('putItem then takeItem round-trips counts', () => {
    const h = emptyHod();
    expect(putItem(h, 'low', st('plank', 3))).toBe(true);
    expect(takeItem(h, 'low', 1)?.count).toBe(1);
    expect(h.low?.count).toBe(2);
    expect(takeItem(h, 'low')?.count).toBe(2);
    expect(h.low).toBeNull();
    expect(takeItem(h, 'low')).toBeNull();
  });

  it('allStacks and stackHeight read the filled slots', () => {
    const h = emptyHod();
    expect(stackHeight(h)).toBe(0);
    putItem(h, 'hookL', st('rope'));
    expect(allStacks(h)).toHaveLength(1);
    expect(stackHeight(h)).toBe(0);
    putItem(h, 'mid', st('seedSack'));
    expect(stackHeight(h)).toBeCloseTo(0.30 + 0.15, 9);
  });
});
