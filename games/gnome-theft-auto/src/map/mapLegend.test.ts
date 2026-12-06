// Big-map legend filter: key derivation, hiding blips by key, and toggling a hidden key.
import { describe, expect, it } from 'vitest';
import type { Blip } from '../types';
import { PLAYER_KEY, VEHICLE_KEY, filterBlips, legendKeyOf, toggleHidden } from './mapLegend';

const blip = (over: Partial<Blip>): Blip => ({ x: 0, z: 0, color: '#fff', ...over });

describe('legendKeyOf', () => {
  it('uses the blip kind when set', () => {
    expect(legendKeyOf(blip({ kind: 'shop' }))).toBe('shop');
    expect(legendKeyOf(blip({ kind: 'taxi', player: true }))).toBe('taxi');
  });

  it('falls back to the player key for other-player dots', () => {
    expect(legendKeyOf(blip({ player: true }))).toBe(PLAYER_KEY);
  });

  it('falls back to the vehicle key for plain dots', () => {
    expect(legendKeyOf(blip({}))).toBe(VEHICLE_KEY);
    expect(legendKeyOf(blip({ player: false }))).toBe(VEHICLE_KEY);
  });
});

describe('filterBlips', () => {
  const shop = blip({ kind: 'shop', x: 1 });
  const vehicle = blip({ x: 2 });
  const player = blip({ player: true, x: 3 });
  const main = blip({ kind: 'main', x: 4 });
  const all = [shop, vehicle, player, main];

  it('returns the same array when nothing is hidden', () => {
    expect(filterBlips(all, new Set())).toBe(all);
  });

  it('hides one kind and keeps the rest', () => {
    expect(filterBlips(all, new Set(['shop']))).toEqual([vehicle, player, main]);
  });

  it('keeps the original order', () => {
    const out = filterBlips(all, new Set(['main']));
    expect(out.map((b) => b.x)).toEqual([1, 2, 3]);
  });

  it('hides plain vehicle dots and other-player dots', () => {
    expect(filterBlips(all, new Set([VEHICLE_KEY]))).toEqual([shop, player, main]);
    expect(filterBlips(all, new Set([PLAYER_KEY]))).toEqual([shop, vehicle, main]);
  });
});

describe('toggleHidden', () => {
  it('adds a key that is absent', () => {
    const out = toggleHidden(new Set(['shop']), 'main');
    expect([...out].sort()).toEqual(['main', 'shop']);
  });

  it('removes a key that is present', () => {
    const out = toggleHidden(new Set(['shop', 'main']), 'shop');
    expect([...out]).toEqual(['main']);
  });

  it('does not mutate the input set', () => {
    const input = new Set(['shop']);
    const out = toggleHidden(input, 'shop');
    expect(out).not.toBe(input);
    expect([...input]).toEqual(['shop']);
    const out2 = toggleHidden(input, 'main');
    expect(out2).not.toBe(input);
    expect([...input]).toEqual(['shop']);
  });
});
