// Folds attachments into a weapon and turns a picked move into final numbers. Pure: no DOM, no three.js.
import { ATTACHMENTS, WEAPONS } from './catalog';
import type { AttachmentDef, AttachmentId, Pick, ResolvedMove, ResolvedWeapon, WeaponDef, WeaponId } from './types';

// STUB (foundation): replaced by the resolve issue. Ignores attachments.
export function resolveWeapon(def: WeaponDef, attachments: AttachmentDef[]): ResolvedWeapon {
  const moves: ResolvedWeapon['moves'] = {};
  for (const m of def.moves) moves[m.id] = m;
  return {
    def, attachments, damage: def.damage, rangeM: def.rangeM, cooldownS: def.cooldownS, noiseTiles: def.noiseTiles,
    hitChance: def.hitChance, knockMps: def.knockMps, staggerAdd: 0, moves, picker: def.picker,
  };
}

/** resolveWeapon from catalog ids (unknown attachment ids are skipped). */
export function resolveById(id: WeaponId, attachments: readonly AttachmentId[]): ResolvedWeapon {
  return resolveWeapon(WEAPONS[id], attachments.map((a) => ATTACHMENTS[a]).filter(Boolean));
}

export function resolveMove(w: ResolvedWeapon, pick: Pick): ResolvedMove {
  const move = w.moves[pick.move] ?? Object.values(w.moves)[0];
  return {
    move, damage: w.damage, rangeM: w.rangeM, arcRad: move.arcRad, knockMps: w.knockMps, staggerS: move.staggerS,
    cooldownS: w.cooldownS, noiseTiles: w.noiseTiles, hitChance: w.hitChance, maxTargets: move.maxTargets,
    step: pick.step, rare: pick.rare, finisher: pick.finisher,
  };
}

/** Why `add` cannot go on weapon `id` that already carries `current`, or null when it can. */
export function attachProblem(id: WeaponId, current: readonly AttachmentId[], add: AttachmentId): string | null {
  void id; void current; void add;
  return null;
}
