// GnomeZ 3 weapon system: the shared contract. Weapons are data (catalog.ts); each weapon has a pool of moves, a
// picker that chooses the next move (weighted random, shuffle bag, or a combo whose steps get stronger), and sockets
// for hand-made attachments that change its numbers and add moves. Moves name an animation clip (anims.ts).
// Pure types only: no three.js, no DOM.

/** Every weapon in the catalog. 'fist' is always owned. */
export type WeaponId = 'fist' | 'trowel' | 'mallet' | 'shears' | 'pitchfork' | 'acorn-club';
export const WEAPON_IDS: readonly WeaponId[] = ['fist', 'trowel', 'mallet', 'shears', 'pitchfork', 'acorn-club'];

/** Every attachment in the catalog. */
export type AttachmentId = 'nail-studs' | 'grip-tape' | 'iron-weight' | 'sourgrass-charm' | 'whetted-edge';
export const ATTACHMENT_IDS: readonly AttachmentId[] = ['nail-studs', 'grip-tape', 'iron-weight', 'sourgrass-charm', 'whetted-edge'];

/** Where an attachment sits on a weapon: the striking end, the handle, or hanging from the handle. */
export type AttachSlot = 'head' | 'grip' | 'charm';

/** Animation clips (anims.ts CLIPS has exactly these keys). Attack clips first, then reactions. */
export type ClipId =
  // fists
  | 'jab' | 'hook' | 'uppercut' | 'haymaker'
  // one-handed tools
  | 'chop' | 'backhand' | 'overhead' | 'spin-slash'
  // long tools
  | 'thrust' | 'double-thrust' | 'sweep'
  // heavy tools
  | 'slam' | 'flurry' | 'leap-slam'
  // reactions (agents and the player)
  | 'react-flinch' | 'react-stagger' | 'react-knockdown'
  // the Hatless attacking
  | 'zombie-lunge' | 'zombie-swipe';
export const CLIP_IDS: readonly ClipId[] = [
  'jab', 'hook', 'uppercut', 'haymaker', 'chop', 'backhand', 'overhead', 'spin-slash', 'thrust', 'double-thrust', 'sweep',
  'slam', 'flurry', 'leap-slam', 'react-flinch', 'react-stagger', 'react-knockdown', 'zombie-lunge', 'zombie-swipe',
];

/** Hit reactions an agent or the player can play (a subset of ClipId). */
export type ReactionId = 'react-flinch' | 'react-stagger' | 'react-knockdown' | 'zombie-lunge' | 'zombie-swipe';

/** Visual effect at the moment a move lands (view/combatFx.ts draws them). */
export type FxKind = 'none' | 'slash' | 'thump' | 'spark' | 'shockwave' | 'sour-flare';

/** Inventory cost (kernel items 'mats' = Scrap and 'gear' = Gear). */
export interface Cost { mats?: number; gear?: number }

/** One attack a weapon can make. Multipliers apply to the resolved weapon's numbers. */
export interface MoveDef {
  /** Unique within its weapon (and across attachments' addMoves). */
  id: string;
  /** Shown in the HUD toast when the move is rare or a finisher, e.g. "Spinning Snip". */
  name: string;
  clip: ClipId;
  damageMul: number;
  rangeMul: number;
  /** Half-angle of the hit cone in radians (0.9 is a normal swing; Math.PI hits all round). */
  arcRad: number;
  knockMul: number;
  /** Seconds the target is staggered (cannot move or bite). */
  staggerS: number;
  /** Time before the next move may start = weapon cooldownS * cooldownMul (measured from the move's start). */
  cooldownMul: number;
  /** Most targets one move can hit (1 = single target, more = sweep). */
  maxTargets: number;
  fx: FxKind;
  /** Heavy moves shake the camera, use the heavy hit sound and pause the hit (hitstop). */
  heavy?: boolean;
  /** Hitstop length in seconds for heavy moves (default 0.06). */
  hitStopS?: number;
}

/** A weighted choice of move. weight is relative inside its pool (weights 10, 10, 10, 1 = the last is rare). */
export interface PoolEntry { move: string; weight: number }

/**
 * How a weapon picks its next move.
 * - random: a weighted draw from the pool each swing; noRepeat avoids the same move twice in a row when the pool has 2+.
 * - shuffle: a bag of every pool move in a random order; when empty it refills (never the same move twice across the refill).
 * - combo: swing n uses steps[n] (a weighted draw from that step's pool). The chain resets to step 0 after the last
 *   step, or when more than resetS seconds pass between swings.
 */
export type MovePicker =
  | { kind: 'random'; pool: PoolEntry[]; noRepeat?: boolean }
  | { kind: 'shuffle'; pool: string[] }
  | { kind: 'combo'; steps: PoolEntry[][]; resetS: number };

export interface WeaponDef {
  id: WeaponId;
  name: string;
  about: string;
  /** @lawn/prefabs id held in the right hand, or null for bare fists. */
  prefab: string | null;
  damage: number;
  rangeM: number;
  cooldownS: number;
  /** Scent-plane noise radius in tiles stamped round the target when a move lands or misses. */
  noiseTiles: number;
  /** 0..1 chance a move connects with each target in its cone. */
  hitChance: number;
  /** Knockback speed in m/s given to a hit target before knockMul. */
  knockMps: number;
  /** Attachment slots this weapon has (fists have none). */
  sockets: AttachSlot[];
  moves: MoveDef[];
  picker: MovePicker;
  /** Crafting cost at the arsenal panel; absent = cannot be crafted (fists, starting trowel is free). */
  recipe?: Cost;
}

/** Number changes an attachment makes. Multipliers default to 1, additions to 0. */
export interface StatMods {
  damageMul?: number;
  rangeAdd?: number;
  cooldownMul?: number;
  knockMul?: number;
  noiseMul?: number;
  hitChanceAdd?: number;
  staggerAdd?: number;
}

export interface AttachmentDef {
  id: AttachmentId;
  name: string;
  about: string;
  slot: AttachSlot;
  /** @lawn/prefabs id of the piece shown on the weapon. */
  prefab: string;
  mods: StatMods;
  /** Extra moves this attachment teaches the weapon (ids must not clash with the weapon's). */
  addMoves?: MoveDef[];
  /**
   * Where those moves join the picker: for 'random' and 'shuffle' pickers the entry is added to the pool; for 'combo'
   * it is added to steps[step] (step -1 = the last step).
   */
  addPool?: Array<{ step: number; entry: PoolEntry }>;
  /** Replaces the fx of the weapon's heavy moves (e.g. the sourgrass charm makes finishers flare). */
  heavyFx?: FxKind;
  recipe: Cost;
  /** Weapons it fits; absent = any weapon with a free socket of its slot. */
  fits?: WeaponId[];
}

/** A weapon with its attachments folded in (resolve.ts resolveWeapon). */
export interface ResolvedWeapon {
  def: WeaponDef;
  attachments: AttachmentDef[];
  damage: number;
  rangeM: number;
  cooldownS: number;
  noiseTiles: number;
  hitChance: number;
  knockMps: number;
  staggerAdd: number;
  /** Every move by id: the weapon's own plus the attachments' addMoves (heavyFx applied). */
  moves: Record<string, MoveDef>;
  /** The weapon's picker with the attachments' addPool entries merged in. */
  picker: MovePicker;
}

/** One move of a resolved weapon with every number final (resolve.ts resolveMove). */
export interface ResolvedMove {
  move: MoveDef;
  damage: number;
  rangeM: number;
  arcRad: number;
  knockMps: number;
  staggerS: number;
  cooldownS: number;
  noiseTiles: number;
  hitChance: number;
  maxTargets: number;
  /** Combo step this move was picked for (0 for random and shuffle pickers). */
  step: number;
  /** True when the pick had under 10% chance in its pool. */
  rare: boolean;
  /** True when it is the last step of a combo picker with 2+ steps. */
  finisher: boolean;
}

/** What a picker returns each swing. */
export interface Pick { move: string; step: number; rare: boolean; finisher: boolean }

/** Animation keyframe. Channels absent from a key are interpolated from the keys around it (or 0). */
export interface AnimKey {
  /** 0..1 along the clip. */
  t: number;
  /** Right arm pivot rotation.x (negative swings the arm forward/up; 0 hangs down) and rotation.z (sideways). */
  rArmX?: number; rArmZ?: number;
  /** Left arm pivot rotation.x and rotation.z. */
  lArmX?: number; lArmZ?: number;
  /** Rig rotation.y: torso twist (positive turns toward the gnome's left). */
  twist?: number;
  /** Rig rotation.x: lean forward (positive) or back (negative). */
  lean?: number;
  /** Rig rotation.z: roll sideways. */
  roll?: number;
  /** Rig forward offset in metres (a step into the blow or a shove back). */
  lunge?: number;
  /** Rig vertical offset in metres (negative = crouch into it, positive = hop). */
  dip?: number;
}

/** Every channel of AnimKey as a number (sampleClip fills one). */
export interface AnimPose {
  rArmX: number; rArmZ: number; lArmX: number; lArmZ: number;
  twist: number; lean: number; roll: number; lunge: number; dip: number;
}

export interface AnimClip {
  id: ClipId;
  durationS: number;
  /** 0..1: the moment the blow lands (damage, fx, sound). Reactions use 0. */
  hitAt: number;
  /** Keyframes sorted by t; the first should be t 0 and the last t 1 (both usually all-zero so the clip blends in and out). */
  keys: AnimKey[];
  /** 0..1 window in which the weapon trail is drawn (attack clips). */
  trail?: [number, number];
}
