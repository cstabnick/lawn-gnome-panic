// The weapons and attachments of GnomeZ 3 (data only). See types.ts for what each field means.
import type { AttachmentDef, AttachmentId, MoveDef, WeaponDef, WeaponId } from './types';

// STUB (foundation): replaced by the catalog issue. One plain move per weapon.
const plain = (clip: MoveDef['clip']): MoveDef => ({
  id: clip, name: clip, clip, damageMul: 1, rangeMul: 1, arcRad: 0.9, knockMul: 1, staggerS: 0.2, cooldownMul: 1, maxTargets: 1, fx: 'none',
});
const weapon = (id: WeaponId, prefab: string | null, clip: MoveDef['clip']): WeaponDef => ({
  id, name: id, about: '', prefab, damage: 10, rangeM: 1.4, cooldownS: 0.7, noiseTiles: 4, hitChance: 0.85, knockMps: 3,
  sockets: prefab ? ['head', 'grip', 'charm'] : [], moves: [plain(clip)], picker: { kind: 'random', pool: [{ move: clip, weight: 1 }] },
});

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  fist: weapon('fist', null, 'jab'),
  trowel: weapon('trowel', 'old-trowel', 'chop'),
  mallet: weapon('mallet', 'garden-mallet', 'slam'),
  shears: weapon('shears', 'hedge-shears', 'thrust'),
  pitchfork: weapon('pitchfork', 'pitchfork', 'thrust'),
  'acorn-club': weapon('acorn-club', 'acorn-club', 'overhead'),
};

const att = (id: AttachmentId, slot: AttachmentDef['slot']): AttachmentDef => ({ id, name: id, about: '', slot, prefab: 'nails', mods: {}, recipe: { mats: 1 } });

export const ATTACHMENTS: Record<AttachmentId, AttachmentDef> = {
  'nail-studs': att('nail-studs', 'head'),
  'grip-tape': att('grip-tape', 'grip'),
  'iron-weight': att('iron-weight', 'head'),
  'sourgrass-charm': att('sourgrass-charm', 'charm'),
  'whetted-edge': att('whetted-edge', 'head'),
};
