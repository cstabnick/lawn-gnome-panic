// The weapons and attachments of GnomeZ 3 (data only). See types.ts for what each field means.
import type { AttachmentDef, AttachmentId, MoveDef, WeaponDef, WeaponId } from './types';

const PI = Math.PI;

// dm/rm/arc/km/stag/cd/mt = damageMul/rangeMul/arcRad/knockMul/staggerS/cooldownMul/maxTargets.
interface MoveOpts {
  dm?: number; rm?: number; arc: number; km: number; stag: number; cd?: number; mt?: number;
  fx: MoveDef['fx']; heavy?: boolean; hitStopS?: number;
}
const move = (id: string, name: string, clip: MoveDef['clip'], o: MoveOpts): MoveDef => ({
  id, name, clip,
  damageMul: o.dm ?? 1,
  rangeMul: o.rm ?? 1,
  arcRad: o.arc,
  knockMul: o.km,
  staggerS: o.stag,
  cooldownMul: o.cd ?? 1,
  maxTargets: o.mt ?? 1,
  fx: o.fx,
  ...(o.heavy ? { heavy: true } : {}),
  ...(o.hitStopS !== undefined ? { hitStopS: o.hitStopS } : {}),
});

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  fist: {
    id: 'fist', name: 'Bare Fists', prefab: null,
    about: 'Knuckles and spite. Quiet, quick, and not much use past the second Hatless.',
    damage: 8, rangeM: 1.2, cooldownS: 0.45, noiseTiles: 3, hitChance: 0.85, knockMps: 2.5, sockets: [],
    moves: [
      move('jab', 'Jab', 'jab', { dm: 1, arc: 0.8, km: 0.6, stag: 0.15, fx: 'none' }),
      move('hook', 'Hook', 'hook', { dm: 1.2, arc: 0.9, km: 1, stag: 0.25, cd: 1.1, fx: 'none' }),
      move('uppercut', 'Uppercut', 'uppercut', { dm: 1.6, arc: 0.8, km: 1.8, stag: 0.5, cd: 1.6, fx: 'thump', heavy: true }),
      move('haymaker', 'Haymaker', 'haymaker', { dm: 2.4, arc: 0.9, km: 3, stag: 0.9, cd: 2, fx: 'shockwave', heavy: true, hitStopS: 0.09 }),
    ],
    picker: {
      kind: 'combo',
      steps: [
        [{ move: 'jab', weight: 1 }],
        [{ move: 'hook', weight: 1 }],
        [{ move: 'uppercut', weight: 10 }, { move: 'haymaker', weight: 1 }],
      ],
      resetS: 0.9,
    },
  },

  trowel: {
    id: 'trowel', name: 'Old Trowel', prefab: 'old-trowel',
    about: 'Every gnome inside the Long Fence owns one. Most have stopped using it on soil.',
    damage: 16, rangeM: 1.5, cooldownS: 0.7, noiseTiles: 5, hitChance: 0.85, knockMps: 3.5,
    sockets: ['head', 'grip', 'charm'], recipe: { gear: 1 },
    moves: [
      move('chop', 'Chop', 'chop', { dm: 1, arc: 0.9, km: 1, stag: 0.25, fx: 'slash' }),
      move('backhand', 'Backhand', 'backhand', { dm: 0.9, arc: 1.1, km: 1.2, stag: 0.25, fx: 'slash' }),
      move('overhead', 'Overhead', 'overhead', { dm: 1.4, arc: 0.8, km: 1.5, stag: 0.45, cd: 1.3, fx: 'thump' }),
      move('spin', 'Garden Spin', 'spin-slash', { dm: 1.3, arc: PI, km: 1.8, stag: 0.5, cd: 1.6, mt: 4, fx: 'slash', heavy: true }),
    ],
    picker: {
      kind: 'random', noRepeat: true,
      pool: [
        { move: 'chop', weight: 10 },
        { move: 'backhand', weight: 10 },
        { move: 'overhead', weight: 6 },
        { move: 'spin', weight: 1 },
      ],
    },
  },

  mallet: {
    id: 'mallet', name: 'Garden Mallet', prefab: 'garden-mallet',
    about: 'Made for tent pegs. Works on anything that stands still for a moment.',
    damage: 24, rangeM: 1.5, cooldownS: 1.1, noiseTiles: 7, hitChance: 0.8, knockMps: 6,
    sockets: ['head', 'grip', 'charm'], recipe: { mats: 3, gear: 1 },
    moves: [
      move('overhead', 'Overhead', 'overhead', { dm: 1, arc: 0.8, km: 1, stag: 0.5, fx: 'thump' }),
      move('slam', 'Ground Slam', 'slam', { dm: 1.5, rm: 1.2, arc: PI, km: 1.6, stag: 0.9, cd: 1.4, mt: 5, fx: 'shockwave', heavy: true, hitStopS: 0.1 }),
      move('leap', 'Leaping Slam', 'leap-slam', { dm: 2.2, rm: 1.4, arc: PI, km: 2.2, stag: 1.2, cd: 1.8, mt: 6, fx: 'shockwave', heavy: true, hitStopS: 0.12 }),
    ],
    picker: {
      kind: 'combo',
      steps: [
        [{ move: 'overhead', weight: 1 }],
        [{ move: 'slam', weight: 12 }, { move: 'leap', weight: 1 }],
      ],
      resetS: 1.4,
    },
  },

  shears: {
    id: 'shears', name: 'Hedge Shears', prefab: 'hedge-shears',
    about: 'Fast and fussy. The Hatless never trimmed a hedge in their lives and it shows.',
    damage: 11, rangeM: 1.6, cooldownS: 0.4, noiseTiles: 4, hitChance: 0.9, knockMps: 2,
    sockets: ['head', 'grip'], recipe: { mats: 2, gear: 1 },
    moves: [
      move('snip', 'Snip', 'thrust', { dm: 1, arc: 0.6, km: 0.6, stag: 0.15, fx: 'slash' }),
      move('snip-snip', 'Snip-Snip', 'double-thrust', { dm: 1.6, arc: 0.6, km: 0.8, stag: 0.2, cd: 1.4, fx: 'slash' }),
      move('clip', 'Hedge Clip', 'backhand', { dm: 1.1, arc: 1, km: 1, stag: 0.25, fx: 'slash' }),
    ],
    picker: { kind: 'shuffle', pool: ['snip', 'snip-snip', 'clip'] },
  },

  pitchfork: {
    id: 'pitchfork', name: 'Pitchfork', prefab: 'pitchfork',
    about: 'Keeps the Hatless a long arm away, which is the best place for them.',
    damage: 18, rangeM: 2.3, cooldownS: 0.85, noiseTiles: 5, hitChance: 0.85, knockMps: 5,
    sockets: ['head', 'grip', 'charm'], recipe: { mats: 3, gear: 2 },
    moves: [
      move('poke', 'Poke', 'thrust', { dm: 1, arc: 0.45, km: 1, stag: 0.3, fx: 'spark' }),
      move('poke-again', 'Twin Poke', 'double-thrust', { dm: 1.1, arc: 0.45, km: 1.1, stag: 0.3, fx: 'spark' }),
      move('sweep', 'Haystack Sweep', 'sweep', { dm: 1.3, rm: 0.9, arc: 1.6, km: 2, stag: 0.6, cd: 1.5, mt: 4, fx: 'slash', heavy: true }),
    ],
    picker: {
      kind: 'combo',
      steps: [
        [{ move: 'poke', weight: 1 }],
        [{ move: 'poke-again', weight: 1 }],
        [{ move: 'sweep', weight: 1 }],
      ],
      resetS: 1.1,
    },
  },

  'acorn-club': {
    id: 'acorn-club', name: 'Acorn Club', prefab: 'acorn-club',
    about: 'An oak branch with an acorn cap jammed on the end. Old as the Fence, and just as stubborn.',
    damage: 20, rangeM: 1.5, cooldownS: 0.9, noiseTiles: 6, hitChance: 0.85, knockMps: 4.5,
    sockets: ['head', 'grip', 'charm'], recipe: { mats: 4, gear: 2 },
    moves: [
      move('bonk', 'Bonk', 'overhead', { dm: 1, arc: 0.8, km: 1, stag: 0.4, fx: 'thump' }),
      move('clout', 'Clout', 'chop', { dm: 1, arc: 1, km: 1.2, stag: 0.35, fx: 'thump' }),
      move('flurry', 'Acorn Flurry', 'flurry', { dm: 1.6, arc: 1.2, km: 1.5, stag: 0.6, cd: 1.5, mt: 3, fx: 'thump' }),
      move('big-bonk', 'The Big Bonk', 'leap-slam', { dm: 2.6, rm: 1.3, arc: PI, km: 2.5, stag: 1.4, cd: 2, mt: 6, fx: 'shockwave', heavy: true, hitStopS: 0.14 }),
    ],
    picker: {
      kind: 'random', noRepeat: true,
      pool: [
        { move: 'bonk', weight: 8 },
        { move: 'clout', weight: 8 },
        { move: 'flurry', weight: 3 },
        { move: 'big-bonk', weight: 1 },
      ],
    },
  },
};

export const ATTACHMENTS: Record<AttachmentId, AttachmentDef> = {
  'nail-studs': {
    id: 'nail-studs', name: 'Nail Studs', slot: 'head', prefab: 'gz3-nail-studs',
    about: 'A fistful of bent nails hammered through the business end.',
    mods: { damageMul: 1.2, noiseMul: 1.1 },
    addMoves: [
      move('nail-rake', 'Nail Rake', 'backhand', { dm: 1.3, arc: 1.2, km: 1, stag: 0.4, cd: 1.1, mt: 2, fx: 'spark' }),
    ],
    addPool: [{ step: -1, entry: { move: 'nail-rake', weight: 3 } }],
    recipe: { mats: 2 },
  },

  'grip-tape': {
    id: 'grip-tape', name: 'Grip Tape', slot: 'grip', prefab: 'gz3-grip-tape',
    about: 'Wrapped tight. Your swing comes round sooner and lands truer.',
    mods: { cooldownMul: 0.85, hitChanceAdd: 0.08 },
    recipe: { mats: 1 },
  },

  'iron-weight': {
    id: 'iron-weight', name: 'Iron Weight', slot: 'head', prefab: 'gz3-iron-weight',
    about: 'A scrap-iron collar. Slower, but whatever you hit goes over.',
    mods: { damageMul: 1.15, knockMul: 1.6, cooldownMul: 1.15, staggerAdd: 0.25 },
    recipe: { mats: 2, gear: 1 },
    fits: ['trowel', 'mallet', 'pitchfork', 'acorn-club'],
  },

  'sourgrass-charm': {
    id: 'sourgrass-charm', name: 'Sourgrass Charm', slot: 'charm', prefab: 'gz3-sour-charm',
    about: 'A sourgrass knot tied to the handle. The Hatless hate the smell, and your big swings flare with it.',
    mods: { noiseMul: 0.8 },
    heavyFx: 'sour-flare',
    addMoves: [
      move('sour-burst', 'Sour Burst', 'spin-slash', { dm: 1.5, rm: 1.2, arc: PI, km: 2, stag: 1, cd: 1.8, mt: 6, fx: 'sour-flare', heavy: true, hitStopS: 0.1 }),
    ],
    addPool: [{ step: -1, entry: { move: 'sour-burst', weight: 1 } }],
    recipe: { mats: 1, gear: 1 },
  },

  'whetted-edge': {
    id: 'whetted-edge', name: 'Whetted Edge', slot: 'head', prefab: 'gz3-whetstone-edge',
    about: 'Ground sharp on a garden step. Cuts first, asks never.',
    mods: { damageMul: 1.25, rangeAdd: 0.1 },
    recipe: { mats: 1, gear: 1 },
    fits: ['trowel', 'shears', 'pitchfork'],
  },
};
