// Social: lock onto a townsgnome and compliment or taunt it (GTA-style "positive" / "negative" lines); townsgnomes answer,
// remember, and sometimes come at the player with their fists. The shared contract for every file in src/social/ and npcs.ts.
import type { AnimId } from '../anim/types';

/** A townsgnome's temper, fixed for its life (mood.ts temperFor). */
export type Temper = 'sweet' | 'normal' | 'grumpy' | 'hothead' | 'timid';
/** What the player can say to a locked-on townsgnome. */
export type SocialAction = 'compliment' | 'taunt';
/** Things the player does that can rile a townsgnome without talking (runtime.ts detects them). */
export type Provocation = 'bump' | 'shot-near' | 'aimed-at';
/**
 * How a townsgnome answers. thanks / flattered: pleased. suspicious: a compliment from a gnome with a gun out, or one too
 * many. shrug: ignores it. insult-back: a taunt back, fist shaken. scared: runs. attack: turns 'hostile'.
 * greet / wary: an unprompted remark as the player walks past.
 */
export type ReactionKind = 'thanks' | 'flattered' | 'suspicious' | 'shrug' | 'insult-back' | 'scared' | 'attack' | 'greet' | 'wary';

/** What a townsgnome remembers of the player. Owned and stored by npcs.ts, changed by mood.ts. */
export interface SocialMemory {
  compliments: number;
  taunts: number;
  /** 0 calm .. 1 ready to swing. Taunts and provocations raise it, compliments lower it, it cools over time. */
  anger: number;
}

/** What the townsgnome can see of the player when it decides. */
export interface SocialContext {
  /** A gun is out and raised (aiming or firing). */
  armed: boolean;
  /** Hat Watch heat, 0..5. */
  heat: number;
}

export function freshMemory(): SocialMemory {
  return { compliments: 0, taunts: 0, anger: 0 };
}

/** Tuning. */
export const SOCIAL = {
  /** Lock-on while aiming: range (m) and half-angle of the cone about the aim direction (rad). */
  lockRangeAim: 15,
  lockConeAim: 0.35,
  /** Lock-on without aiming: the nearest townsgnome within this range (m) and half-angle of the player's facing (rad). */
  lockRangeNear: 4.5,
  lockConeNear: 1.1,
  /** A locked target stays locked while within range * stickRange and cone * stickCone. */
  stickRange: 1.3,
  stickCone: 1.6,
  /** Seconds between two lines from the player (no spamming). */
  talkCooldown: 1.2,
  /** Speech bubbles stay up this long (s). */
  bubbleSeconds: 3.2,
  /** Anger: added per taunt / per provocation, removed per compliment, cooled per second. */
  angerTaunt: 0.34,
  angerProvoke: 0.25,
  angerCompliment: 0.15,
  angerCoolPerSecond: 0.02,
  /** At or above this anger a townsgnome that is not timid attacks. */
  angerAttack: 0.9,
  /** A hostile townsgnome chases for this long (s), at fleeSpeed * chaseSpeedMul, and gives up farther than giveUpDistance (m). */
  hostileSeconds: 14,
  chaseSpeedMul: 0.85,
  giveUpDistance: 30,
  /** It swings when within swingReach (m) of the player, once every swingEvery s; each landed swing does punchDamage (0..1). */
  swingReach: 1.1,
  swingEvery: 1.1,
  punchDamage: 0.06,
  /** Walking into a townsgnome on foot faster than this (m/s) within bumpReach (m) is a bump; once per gnome per bumpCooldown s. */
  bumpSpeed: 2.5,
  bumpReach: 0.85,
  bumpCooldown: 4,
  /** Gunfire within this range (m) of a townsgnome provokes it. */
  shotRange: 12,
  /** Unprompted remarks: a townsgnome within remarkRange (m) may speak; at most one every remarkCooldown s, each gnome once. */
  remarkRange: 5,
  remarkCooldown: 12,
  remarkChance: 0.35,
} as const;

/** The clips a reaction plays (npcs.ts picks one at random). All exist in src/anim/. */
export const SOCIAL_ANIMS: Readonly<Record<ReactionKind, readonly AnimId[]>> = {
  thanks: ['thumbs-up', 'bow', 'wave'],
  flattered: ['blow-kiss', 'laugh', 'flex'],
  suspicious: ['nope', 'facepalm', 'shrug'],
  shrug: ['shrug', 'nope'],
  'insult-back': ['shake-fist', 'fist-wave-both', 'taunt', 'chicken'],
  scared: ['cower', 'gasp'],
  attack: ['shake-fist', 'fist-wave-both'],
  greet: ['wave', 'salute', 'peace'],
  wary: ['nope', 'shake-fist', 'facepalm'],
};

/** The clips the player's own gnome plays when it speaks (runtime.ts, through PlayerEmote.playQuiet). */
export const PLAYER_ANIMS: Readonly<Record<SocialAction, readonly AnimId[]>> = {
  compliment: ['thumbs-up', 'wave', 'blow-kiss', 'bow'],
  taunt: ['taunt', 'chicken', 'shake-fist', 'laugh'],
};
