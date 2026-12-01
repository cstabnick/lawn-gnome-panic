import { describe, expect, it } from 'vitest';
import { cool, provoke, remarkFor, reactTo, temperFor } from './mood';
import { SOCIAL, freshMemory } from './types';
import type { SocialContext, SocialMemory, Temper } from './types';

const calm: SocialContext = { armed: false, heat: 0 };
const armed: SocialContext = { armed: true, heat: 0 };
const zero = () => 0;
const high = () => 0.99;

function mem(over: Partial<SocialMemory> = {}): SocialMemory {
  return { ...freshMemory(), ...over };
}

describe('temperFor', () => {
  it('grumpy swagger, sulk and pompous gnomes are hotheads without a roll', () => {
    expect(temperFor('grumpy', 'swagger', high)).toBe('hothead');
    expect(temperFor('grumpy', 'sulk', high)).toBe('hothead');
    expect(temperFor('grumpy', 'pompous', high)).toBe('hothead');
  });

  it('other grumpy gnomes are hotheads on a roll under 0.3', () => {
    expect(temperFor('grumpy', 'shuffle', zero)).toBe('hothead');
    expect(temperFor('grumpy', 'shuffle', high)).toBe('grumpy');
  });

  it('nervous and tiptoe gnomes are timid unless grumpy', () => {
    expect(temperFor('normal', 'nervous', high)).toBe('timid');
    expect(temperFor('normal', 'tiptoe', high)).toBe('timid');
    expect(temperFor('grumpy', 'tiptoe', high)).toBe('grumpy');
  });

  it('spectators are sweet on a roll under 0.6, else normal', () => {
    expect(temperFor('spectator', 'plain', zero)).toBe('sweet');
    expect(temperFor('spectator', 'plain', high)).toBe('normal');
  });

  it('other gnomes roll sweet under 0.15, timid under 0.25, else normal', () => {
    expect(temperFor('normal', 'plain', zero)).toBe('sweet');
    const seq = (vals: number[]) => { let i = 0; return () => vals[i++]; };
    expect(temperFor('normal', 'plain', seq([0.2, 0.1]))).toBe('timid');
    expect(temperFor('normal', 'plain', seq([0.2, 0.9]))).toBe('normal');
    expect(temperFor('normal', 'plain', high)).toBe('normal');
  });
});

describe('reactTo compliment', () => {
  it('a sweet gnome complimented says flattered', () => {
    expect(reactTo('sweet', 'compliment', mem(), calm, high)).toBe('flattered');
  });

  it('any compliment while armed is suspicious (timid: scared)', () => {
    for (const t of ['normal', 'grumpy', 'hothead', 'sweet'] as Temper[]) {
      expect(reactTo(t, 'compliment', mem(), armed, zero)).toBe('suspicious');
    }
    expect(reactTo('timid', 'compliment', mem(), armed, zero)).toBe('scared');
  });

  it('grumpy and hothead shrug or thank on the roll', () => {
    expect(reactTo('grumpy', 'compliment', mem(), calm, zero)).toBe('shrug');
    expect(reactTo('hothead', 'compliment', mem(), calm, high)).toBe('thanks');
  });

  it('normal and timid gnomes flatter on a roll under 0.35, else thank', () => {
    expect(reactTo('normal', 'compliment', mem(), calm, zero)).toBe('flattered');
    expect(reactTo('normal', 'compliment', mem(), calm, high)).toBe('thanks');
    expect(reactTo('timid', 'compliment', mem(), calm, zero)).toBe('flattered');
  });

  it('a fifth compliment is suspicious', () => {
    const m = mem({ compliments: 4 });
    expect(reactTo('sweet', 'compliment', m, calm, zero)).toBe('suspicious');
    expect(m.compliments).toBe(5);
  });

  it('compliments lower anger and never below 0', () => {
    const m = mem({ anger: 0.1 });
    reactTo('normal', 'compliment', m, calm, zero);
    expect(m.anger).toBe(0);
  });
});

describe('reactTo taunt', () => {
  it('raises anger by angerTaunt scaled by temper, capped at 1', () => {
    const m = mem();
    reactTo('hothead', 'taunt', m, calm, zero);
    expect(m.anger).toBeCloseTo(SOCIAL.angerTaunt * 1.6);
    const sweet = mem();
    reactTo('sweet', 'taunt', sweet, calm, zero);
    expect(sweet.anger).toBeCloseTo(SOCIAL.angerTaunt * 0.6);
    const capped = mem({ anger: 0.99 });
    reactTo('hothead', 'taunt', capped, calm, high);
    expect(capped.anger).toBe(1);
    expect(capped.taunts).toBe(1);
  });

  it('a timid gnome is scared at anger 0.5 and shrugs below it', () => {
    // A taunt adds angerTaunt (0.34) first: 0.34 is below 0.5, 0.2 + 0.34 = 0.54 is at or above it.
    expect(reactTo('timid', 'taunt', mem(), calm, zero)).toBe('shrug');
    expect(reactTo('timid', 'taunt', mem({ anger: 0.2 }), calm, zero)).toBe('scared');
  });

  it('a taunted armed gnome is scared, unless hothead', () => {
    expect(reactTo('normal', 'taunt', mem(), armed, zero)).toBe('scared');
    expect(reactTo('hothead', 'taunt', mem(), armed, zero)).toBe('insult-back');
    expect(reactTo('hothead', 'taunt', mem({ anger: 0.6 }), armed, zero)).toBe('attack');
  });

  it('anger at angerAttack attacks', () => {
    expect(reactTo('normal', 'taunt', mem({ anger: 0.7 }), calm, zero)).toBe('attack');
  });

  it('a hothead taunted three times attacks', () => {
    const m = mem();
    const answers = [1, 2, 3].map(() => reactTo('hothead', 'taunt', m, calm, high));
    expect(answers[2]).toBe('attack');
    expect(m.taunts).toBe(3);
  });

  it('a sweet gnome taunted once shrugs, then fights back', () => {
    const m = mem();
    expect(reactTo('sweet', 'taunt', m, calm, zero)).toBe('shrug');
    expect(reactTo('sweet', 'taunt', m, calm, zero)).toBe('insult-back');
  });

  it('otherwise insults back', () => {
    expect(reactTo('normal', 'taunt', mem(), calm, zero)).toBe('insult-back');
  });
});

describe('provoke', () => {
  it('raises anger by angerProvoke scaled by temper, capped at 1', () => {
    const m = mem();
    provoke('grumpy', 'shot-near', m, calm, high);
    expect(m.anger).toBeCloseTo(SOCIAL.angerProvoke * 1.25);
    const capped = mem({ anger: 0.99 });
    provoke('hothead', 'bump', capped, calm, high);
    expect(capped.anger).toBe(1);
  });

  it('aimed-at: hothead with anger >= 0.6 may attack on the roll, else scared', () => {
    expect(provoke('hothead', 'aimed-at', mem({ anger: 0.4 }), calm, zero)).toBe('attack');
    expect(provoke('hothead', 'aimed-at', mem({ anger: 0.4 }), calm, high)).toBe('scared');
    expect(provoke('normal', 'aimed-at', mem({ anger: 0.9 }), calm, zero)).toBe('scared');
  });

  it('shot-near: hothead may attack on a roll under 0.2, timid always scared', () => {
    expect(provoke('hothead', 'shot-near', mem(), calm, zero)).toBe('attack');
    expect(provoke('hothead', 'shot-near', mem(), calm, high)).toBe('scared');
    expect(provoke('timid', 'shot-near', mem(), calm, zero)).toBe('scared');
  });

  it('bump: high anger attacks unless timid or sweet', () => {
    expect(provoke('normal', 'bump', mem({ anger: 0.9 }), calm, high)).toBe('attack');
    expect(provoke('sweet', 'bump', mem({ anger: 0.95 }), calm, zero)).toBe('insult-back');
    expect(provoke('timid', 'bump', mem({ anger: 0.95 }), calm, zero)).toBe(null);
  });

  it('bump at low anger: timid lets it go, others insult back on a roll under 0.6', () => {
    expect(provoke('timid', 'bump', mem(), calm, zero)).toBe(null);
    expect(provoke('normal', 'bump', mem(), calm, zero)).toBe('insult-back');
    expect(provoke('normal', 'bump', mem(), calm, high)).toBe(null);
  });
});

describe('remarkFor', () => {
  it('a gnome with taunts, anger or heat says wary', () => {
    expect(remarkFor('sweet', mem({ taunts: 1 }), calm, zero)).toBe('wary');
    expect(remarkFor('sweet', mem({ anger: 0.31 }), calm, zero)).toBe('wary');
    expect(remarkFor('sweet', mem(), { armed: false, heat: 2 }, zero)).toBe('wary');
  });

  it('an armed player: timid says nothing, others wary', () => {
    expect(remarkFor('timid', mem(), armed, zero)).toBe(null);
    expect(remarkFor('normal', mem(), armed, zero)).toBe('wary');
  });

  it('sweet gnomes greet', () => {
    expect(remarkFor('sweet', mem(), calm, high)).toBe('greet');
  });

  it('grumpy and hothead gnomes say wary on a roll under 0.5', () => {
    expect(remarkFor('grumpy', mem(), calm, zero)).toBe('wary');
    expect(remarkFor('hothead', mem(), calm, high)).toBe(null);
  });

  it('others greet on a roll under 0.6', () => {
    expect(remarkFor('normal', mem(), calm, zero)).toBe('greet');
    expect(remarkFor('timid', mem(), calm, high)).toBe(null);
  });
});

describe('cool', () => {
  it('lowers anger by angerCoolPerSecond * dt and never below 0', () => {
    const m = mem({ anger: 0.5 });
    cool(m, 5);
    expect(m.anger).toBeCloseTo(0.5 - SOCIAL.angerCoolPerSecond * 5);
    cool(m, 1000);
    expect(m.anger).toBe(0);
  });
});
