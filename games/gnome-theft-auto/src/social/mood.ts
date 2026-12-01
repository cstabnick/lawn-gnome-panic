// Social: pure rules for how a townsgnome answers the player (no three.js, no DOM).
import type { Persona } from '../anim/persona';
import { SOCIAL } from './types';
import type { Provocation, ReactionKind, SocialAction, SocialContext, SocialMemory, Temper } from './types';

type Rand = () => number;

/** Anger multiplier per temper: hotheads rile fast, sweet gnomes shrug it off. */
function angerMul(temper: Temper): number {
  switch (temper) {
    case 'hothead': return 1.6;
    case 'grumpy': return 1.25;
    case 'sweet': return 0.6;
    default: return 1;
  }
}

/** A townsgnome's temper from its npcs.ts trait ('normal' | 'grumpy' | 'spectator') and its persona. */
export function temperFor(trait: string, persona: Persona, r: Rand = Math.random): Temper {
  if (trait === 'grumpy') {
    if (persona === 'swagger' || persona === 'sulk' || persona === 'pompous') return 'hothead';
    return r() < 0.3 ? 'hothead' : 'grumpy';
  }
  if (persona === 'nervous' || persona === 'tiptoe') return 'timid';
  if (trait === 'spectator') return r() < 0.6 ? 'sweet' : 'normal';
  return r() < 0.15 ? 'sweet' : r() < 0.25 ? 'timid' : 'normal';
}

/** The answer to a compliment or a taunt. Mutates `mem` (counts, anger). */
export function reactTo(temper: Temper, action: SocialAction, mem: SocialMemory, ctx: SocialContext, r: Rand = Math.random): ReactionKind {
  if (action === 'compliment') {
    mem.compliments++;
    mem.anger = Math.max(0, mem.anger - SOCIAL.angerCompliment);
    if (ctx.armed) return temper === 'timid' ? 'scared' : 'suspicious';
    if (mem.compliments > 4) return 'suspicious';
    if (temper === 'grumpy' || temper === 'hothead') return r() < 0.5 ? 'shrug' : 'thanks';
    if (temper === 'sweet') return 'flattered';
    return r() < 0.35 ? 'flattered' : 'thanks';
  }

  mem.taunts++;
  mem.anger = Math.min(1, mem.anger + SOCIAL.angerTaunt * angerMul(temper));
  if (temper === 'timid') return mem.anger >= 0.5 ? 'scared' : 'shrug';
  if (ctx.armed) {
    if (temper === 'hothead') return mem.anger >= SOCIAL.angerAttack ? 'attack' : 'insult-back';
    return 'scared';
  }
  if (mem.anger >= SOCIAL.angerAttack) return 'attack';
  if (temper === 'hothead' && mem.anger >= 0.6 && r() < 0.5) return 'attack';
  if (temper === 'sweet' && mem.taunts <= 1) return 'shrug';
  return 'insult-back';
}

/** The answer to a provocation, or null when the townsgnome lets it go. Mutates `mem.anger`. */
export function provoke(temper: Temper, kind: Provocation, mem: SocialMemory, ctx: SocialContext, r: Rand = Math.random): ReactionKind | null {
  void ctx;
  mem.anger = Math.min(1, mem.anger + SOCIAL.angerProvoke * angerMul(temper));
  switch (kind) {
    case 'aimed-at':
      return temper === 'hothead' && mem.anger >= 0.6 && r() < 0.25 ? 'attack' : 'scared';
    case 'shot-near':
      if (temper === 'timid') return 'scared';
      return temper === 'hothead' && r() < 0.2 ? 'attack' : 'scared';
    case 'bump':
      if (mem.anger >= SOCIAL.angerAttack && temper !== 'timid' && temper !== 'sweet') return 'attack';
      if (temper === 'timid') return null;
      return r() < 0.6 ? 'insult-back' : null;
  }
}

/** An unprompted remark as the player walks past: 'greet', 'wary' or null (says nothing). */
export function remarkFor(temper: Temper, mem: SocialMemory, ctx: SocialContext, r: Rand = Math.random): 'greet' | 'wary' | null {
  if (mem.taunts > 0 || mem.anger > 0.3 || ctx.heat >= 2) return 'wary';
  if (ctx.armed) return temper === 'timid' ? null : 'wary';
  if (temper === 'sweet') return 'greet';
  if (temper === 'grumpy' || temper === 'hothead') return r() < 0.5 ? 'wary' : null;
  return r() < 0.6 ? 'greet' : null;
}

/** Let anger cool for dt seconds (SOCIAL.angerCoolPerSecond), never below 0. */
export function cool(mem: SocialMemory, dt: number): void {
  mem.anger = Math.max(0, mem.anger - SOCIAL.angerCoolPerSecond * dt);
}
