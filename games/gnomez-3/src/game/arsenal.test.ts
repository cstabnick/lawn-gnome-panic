import { describe, it, expect } from 'vitest';
import type { AttachmentId, Cost } from '../combat/types';
import { WEAPONS } from '../combat/catalog';
import {
  ARSENAL_KEY, type Arsenal, type KeyValueStore, newArsenal, equippedWeapon, equip, cycleWeapon, craftWeapon,
  craftAttachment, fit, unfit, saveArsenal, loadArsenal,
} from './arsenal';

class MemStore implements KeyValueStore {
  data = new Map<string, string>();
  getItem(key: string): string | null { return this.data.get(key) ?? null; }
  setItem(key: string, value: string): void { this.data.set(key, value); }
}

/** A pay function that records every cost asked for and answers with a fixed result. */
function fakePay(result: boolean) {
  const costs: Cost[] = [];
  const pay = (c: Cost) => { costs.push(c); return result; };
  return { pay, costs };
}

describe('newArsenal', () => {
  it('starts with fist and trowel owned, trowel equipped, nothing fitted or spare', () => {
    const a = newArsenal();
    expect(a.owned).toEqual(['fist', 'trowel']);
    expect(a.equipped).toBe('trowel');
    expect(a.fitted).toEqual({});
    expect(a.spare).toEqual([]);
  });
});

describe('equippedWeapon', () => {
  it('resolves the equipped weapon with its fitted attachments', () => {
    const a = newArsenal();
    a.spare.push('grip-tape');
    expect(fit(a, 'trowel', 'grip-tape')).toBeNull();
    const w = equippedWeapon(a);
    expect(w.def.id).toBe('trowel');
    expect(w.attachments.map((x) => x.id)).toEqual(['grip-tape']);
  });

  it('falls back to fist when the equipped weapon is not owned', () => {
    const a: Arsenal = { owned: ['fist'], equipped: 'mallet', fitted: {}, spare: [] };
    expect(equippedWeapon(a).def.id).toBe('fist');
  });
});

describe('equip', () => {
  it('equips an owned weapon and refuses one that is not owned', () => {
    const a = newArsenal();
    expect(equip(a, 'fist')).toBe(true);
    expect(a.equipped).toBe('fist');
    expect(equip(a, 'pitchfork')).toBe(false);
    expect(a.equipped).toBe('fist');
  });
});

describe('cycleWeapon', () => {
  it('steps through owned weapons in WEAPON_IDS order and wraps both ways', () => {
    const a: Arsenal = { owned: ['fist', 'trowel', 'shears'], equipped: 'fist', fitted: {}, spare: [] };
    expect(cycleWeapon(a, 1)).toBe('trowel');
    expect(cycleWeapon(a, 1)).toBe('shears');
    expect(cycleWeapon(a, 1)).toBe('fist');
    expect(cycleWeapon(a, -1)).toBe('shears');
    expect(a.equipped).toBe('shears');
  });

  it('with only fist owned, cycling keeps fist', () => {
    const a: Arsenal = { owned: ['fist'], equipped: 'fist', fitted: {}, spare: [] };
    expect(cycleWeapon(a, 1)).toBe('fist');
    expect(cycleWeapon(a, -1)).toBe('fist');
  });
});

describe('craftWeapon', () => {
  it('refuses a weapon already owned without asking for payment', () => {
    const a = newArsenal();
    const { pay, costs } = fakePay(true);
    expect(craftWeapon(a, 'trowel', pay)).toBe('You already have one.');
    expect(costs).toHaveLength(0);
  });

  it('refuses a weapon with no recipe', () => {
    const saved = WEAPONS.mallet.recipe;
    delete WEAPONS.mallet.recipe;
    try {
      const a = newArsenal();
      const { pay, costs } = fakePay(true);
      expect(craftWeapon(a, 'mallet', pay)).toBe('Cannot be made.');
      expect(costs).toHaveLength(0);
      expect(a.owned).not.toContain('mallet');
    } finally {
      WEAPONS.mallet.recipe = saved;
    }
  });

  it('reports a failed payment and does not own the weapon', () => {
    const a = newArsenal();
    const { pay, costs } = fakePay(false);
    expect(craftWeapon(a, 'shears', pay)).toBe('Not enough scrap or gear.');
    expect(costs).toEqual([WEAPONS.shears.recipe]);
    expect(a.owned).toEqual(['fist', 'trowel']);
  });

  it('on success owns the weapon in WEAPON_IDS order, does not equip it, and returns null', () => {
    const a = newArsenal();
    const { pay, costs } = fakePay(true);
    expect(craftWeapon(a, 'shears', pay)).toBeNull();
    expect(costs).toEqual([WEAPONS.shears.recipe]);
    expect(a.owned).toEqual(['fist', 'trowel', 'shears']);
    expect(a.equipped).toBe('trowel');
  });
});

describe('craftAttachment', () => {
  it('reports a failed payment and adds nothing', () => {
    const a = newArsenal();
    const { pay } = fakePay(false);
    expect(craftAttachment(a, 'grip-tape', pay)).toBe('Not enough scrap or gear.');
    expect(a.spare).toEqual([]);
  });

  it('pushes to spare on success, several of one kind allowed', () => {
    const a = newArsenal();
    const { pay, costs } = fakePay(true);
    expect(craftAttachment(a, 'grip-tape', pay)).toBeNull();
    expect(craftAttachment(a, 'grip-tape', pay)).toBeNull();
    expect(a.spare).toEqual(['grip-tape', 'grip-tape']);
    expect(costs).toHaveLength(2);
  });
});

describe('fit and unfit', () => {
  it('reports a weapon the player does not own', () => {
    const a = newArsenal();
    a.spare.push('grip-tape');
    expect(fit(a, 'pitchfork', 'grip-tape')).toBe('You do not have that.');
    expect(a.spare).toEqual(['grip-tape']);
  });

  it('reports an attachment not in spare', () => {
    const a = newArsenal();
    expect(fit(a, 'trowel', 'grip-tape')).toBe('Make one first.');
  });

  it('moves one spare attachment onto the weapon, then back with unfit', () => {
    const a = newArsenal();
    a.spare.push('grip-tape', 'grip-tape');
    expect(fit(a, 'trowel', 'grip-tape')).toBeNull();
    expect(a.fitted.trowel).toEqual(['grip-tape']);
    expect(a.spare).toEqual(['grip-tape']);

    expect(unfit(a, 'trowel', 'grip-tape')).toBe(true);
    expect(a.fitted.trowel).toEqual([]);
    expect(a.spare).toEqual(['grip-tape', 'grip-tape']);
  });

  it('unfit returns false when the attachment is not fitted there', () => {
    const a = newArsenal();
    a.spare.push('grip-tape');
    expect(unfit(a, 'trowel', 'grip-tape')).toBe(false);
    expect(unfit(a, 'fist', 'grip-tape')).toBe(false);
    expect(a.spare).toEqual(['grip-tape']);
  });
});

describe('saveArsenal and loadArsenal', () => {
  it('round-trips an arsenal through the store under ARSENAL_KEY', () => {
    const store = new MemStore();
    const a = newArsenal();
    a.owned = ['fist', 'trowel', 'mallet'];
    a.spare = ['grip-tape'];
    a.fitted = { trowel: ['nail-studs'] };
    saveArsenal(a, store);
    expect(store.data.has(ARSENAL_KEY)).toBe(true);
    expect(loadArsenal(store)).toEqual(a);
  });

  it('save swallows store errors', () => {
    const store: KeyValueStore = {
      getItem: () => null,
      setItem: () => { throw new Error('quota'); },
    };
    expect(() => saveArsenal(newArsenal(), store)).not.toThrow();
  });

  it('load returns null when the store is missing, empty or has no store at all', () => {
    expect(loadArsenal(new MemStore())).toBeNull();
    expect(loadArsenal(null)).toBeNull();
  });

  it('load returns null for unparsable or non-object junk', () => {
    const junk = ['{not json', 'null', '42', '"text"', '[1,2,3]'];
    for (const raw of junk) {
      const store = new MemStore();
      store.data.set(ARSENAL_KEY, raw);
      expect(loadArsenal(store)).toBeNull();
    }
  });

  it('load filters unknown ids and repairs bad fields', () => {
    const store = new MemStore();
    store.data.set(ARSENAL_KEY, JSON.stringify({
      owned: ['trowel', 'laser-sword', 'mallet', 'trowel'],
      equipped: 'pitchfork',
      fitted: {
        trowel: ['grip-tape', 'bogus', 'nail-studs', 'iron-weight', 'whetted-edge'],
        bogusWeapon: ['grip-tape'],
      },
      spare: ['grip-tape', 'nope', 42],
    }));
    const a = loadArsenal(store) as Arsenal;
    expect(a).not.toBeNull();
    // fist is always owned; duplicates and unknown ids gone; WEAPON_IDS order.
    expect(a.owned).toEqual(['fist', 'trowel', 'mallet']);
    // equipped was not owned, so it falls back to fist.
    expect(a.equipped).toBe('fist');
    // at most 3 fitted per weapon, unknown ids dropped.
    expect(a.fitted.trowel).toEqual(['grip-tape', 'nail-studs', 'iron-weight']);
    expect(a.fitted).not.toHaveProperty('bogusWeapon');
    expect(a.spare).toEqual(['grip-tape']);
  });

  it('load repairs missing fields to a playable default', () => {
    const store = new MemStore();
    store.data.set(ARSENAL_KEY, JSON.stringify({}));
    const a = loadArsenal(store) as Arsenal;
    expect(a).toEqual({ owned: ['fist'], equipped: 'fist', fitted: {}, spare: [] });
  });

  it('load keeps a valid equipped weapon that is owned', () => {
    const store = new MemStore();
    store.data.set(ARSENAL_KEY, JSON.stringify({ owned: ['fist', 'trowel'], equipped: 'trowel', fitted: {}, spare: [] }));
    expect((loadArsenal(store) as Arsenal).equipped).toBe('trowel');
  });

  it('load caps spare at 50 entries', () => {
    const store = new MemStore();
    const spare: AttachmentId[] = Array.from({ length: 60 }, () => 'grip-tape');
    store.data.set(ARSENAL_KEY, JSON.stringify({ owned: ['fist'], equipped: 'fist', fitted: {}, spare }));
    expect((loadArsenal(store) as Arsenal).spare).toHaveLength(50);
  });

  it('load ignores an owned list with a non-weapon id type', () => {
    const store = new MemStore();
    store.data.set(ARSENAL_KEY, JSON.stringify({ owned: 'trowel', equipped: 'trowel', fitted: [], spare: {} }));
    const a = loadArsenal(store) as Arsenal;
    expect(a.owned).toEqual(['fist']);
    expect(a.equipped).toBe('fist');
    expect(a.fitted).toEqual({});
    expect(a.spare).toEqual([]);
  });
});
