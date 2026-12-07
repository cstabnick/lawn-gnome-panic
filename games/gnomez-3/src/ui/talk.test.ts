import { describe, it, expect } from 'vitest';
import { greeting, reply, trustLabel, offerLabel, bagSummary } from './talk';
import type { TalkView } from './societyHost';
import { ARCHETYPES } from '../game/society';

function view(archetype: string, folk: 0 | 1, trust: number): TalkView {
  return {
    uid: 1, name: 'Pip', archetype, folk, factionName: null, sameFaction: false, trust, rank: 0, rankName: 'Hand', mood: 'calm',
    values: 'food', hp: 10, hunger: 0, thirst: 0, bag: { mats: 0, food: 1, water: 2, meds: 3 }, canRecruit: true, recruitNote: '',
    followerCount: 0, goblinRelation: null,
  };
}

const EVENTS = ['cooperate', 'betray', 'gift', 'offer-yes', 'offer-no'] as const;
const TRUSTS = [0, 30, 80];
const BANNED = /zombie|kill/i;

describe('talk lines', () => {
  it('every bucket returns a short clean line, deterministic per salt', () => {
    for (const folk of [0, 1] as const) {
      for (const a of ARCHETYPES) {
        for (const t of TRUSTS) {
          const v = view(a, folk, t);
          for (let salt = 0; salt < 12; salt++) {
            const g = greeting(v, salt);
            expect(g.length).toBeGreaterThan(0);
            expect(g.length).toBeLessThan(90);
            expect(g).not.toMatch(BANNED);
            expect(greeting(v, salt)).toBe(g);
            for (const e of EVENTS) {
              const r = reply(v, e, salt);
              expect(r.length).toBeGreaterThan(0);
              expect(r.length).toBeLessThan(90);
              expect(r).not.toMatch(BANNED);
              expect(reply(v, e, salt)).toBe(r);
            }
          }
        }
      }
    }
  });

  it('salt varies the line', () => {
    const seen = new Set<string>();
    for (let s = 0; s < 40; s++) seen.add(greeting(view('guard', 0, 0), s));
    expect(seen.size).toBeGreaterThan(1);
  });

  it('trustLabel boundaries', () => {
    expect(trustLabel(0)).toBe('Wary');
    expect(trustLabel(19.9)).toBe('Wary');
    expect(trustLabel(20)).toBe('Civil');
    expect(trustLabel(39)).toBe('Civil');
    expect(trustLabel(40)).toBe('Warm');
    expect(trustLabel(59)).toBe('Warm');
    expect(trustLabel(60)).toBe('Devoted');
    expect(trustLabel(100)).toBe('Devoted');
  });

  it('offer and bag labels', () => {
    expect(offerLabel('role')).toBe('Offer a role');
    expect(bagSummary({ mats: 4, food: 1, water: 2, meds: 3 })).toBe('Food 1, Water 2, Mats 4, Meds 3');
  });
});
