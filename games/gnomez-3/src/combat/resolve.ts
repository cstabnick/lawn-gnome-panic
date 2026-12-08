// Folds attachments into a weapon and turns a picked move into final numbers. Pure: no DOM, no three.js.
import { ATTACHMENTS, WEAPONS } from './catalog';
import type { AttachmentDef, AttachmentId, MoveDef, MovePicker, Pick, PoolEntry, ResolvedMove, ResolvedWeapon, WeaponDef, WeaponId } from './types';

function copyPicker(picker: MovePicker): MovePicker {
  if (picker.kind === 'random') return { ...picker, pool: picker.pool.map((e) => ({ ...e })) };
  if (picker.kind === 'shuffle') return { ...picker, pool: [...picker.pool] };
  return { ...picker, steps: picker.steps.map((step) => step.map((e) => ({ ...e }))) };
}

/** Attachments fold into the weapon's numbers and move list. Never mutates the def or the attachments. */
export function resolveWeapon(def: WeaponDef, attachments: AttachmentDef[]): ResolvedWeapon {
  let damage = def.damage;
  let rangeM = def.rangeM;
  let cooldownS = def.cooldownS;
  let noise = def.noiseTiles;
  let hitChance = def.hitChance;
  let knockMps = def.knockMps;
  let staggerAdd = 0;

  for (const a of attachments) {
    const m = a.mods;
    damage *= m.damageMul ?? 1;
    rangeM += m.rangeAdd ?? 0;
    cooldownS *= m.cooldownMul ?? 1;
    knockMps *= m.knockMul ?? 1;
    noise *= m.noiseMul ?? 1;
    hitChance = Math.min(1, Math.max(0.05, hitChance + (m.hitChanceAdd ?? 0)));
    staggerAdd += m.staggerAdd ?? 0;
  }
  const noiseTiles = Math.max(1, Math.round(noise));

  // Moves: the def's own, then each attachment's addMoves (an id already present is skipped).
  const moveList: MoveDef[] = [];
  const seen = new Set<string>();
  for (const m of def.moves) {
    if (seen.has(m.id)) continue;
    seen.add(m.id);
    moveList.push({ ...m });
  }
  for (const a of attachments) {
    for (const m of a.addMoves ?? []) {
      if (seen.has(m.id)) continue;
      seen.add(m.id);
      moveList.push({ ...m });
    }
  }

  // heavyFx: the last attachment that sets one wins; it replaces the fx of every heavy move.
  let heavyFx: MoveDef['fx'] | undefined;
  for (const a of attachments) if (a.heavyFx) heavyFx = a.heavyFx;
  const moves: ResolvedWeapon['moves'] = {};
  for (const m of moveList) {
    const copy: MoveDef = { ...m };
    if (heavyFx && copy.heavy) copy.fx = heavyFx;
    moves[copy.id] = copy;
  }

  // picker: a deep copy with each attachment's addPool entry merged in.
  const picker = copyPicker(def.picker);
  for (const a of attachments) {
    for (const add of a.addPool ?? []) {
      const entry: PoolEntry = { ...add.entry };
      if (!(entry.move in moves)) continue;
      if (picker.kind === 'random') {
        picker.pool.push(entry);
      } else if (picker.kind === 'shuffle') {
        picker.pool.push(entry.move);
      } else if (picker.steps.length > 0) {
        const last = picker.steps.length - 1;
        const idx = add.step === -1 || add.step > last || add.step < 0 ? last : add.step;
        picker.steps[idx].push(entry);
      }
    }
  }

  return {
    def, attachments: [...attachments], damage, rangeM, cooldownS, noiseTiles, hitChance, knockMps, staggerAdd, moves, picker,
  };
}

/** resolveWeapon from catalog ids (unknown attachment ids are skipped). */
export function resolveById(id: WeaponId, attachments: readonly AttachmentId[]): ResolvedWeapon {
  return resolveWeapon(WEAPONS[id], attachments.map((a) => ATTACHMENTS[a]).filter(Boolean));
}

export function resolveMove(w: ResolvedWeapon, pick: Pick): ResolvedMove {
  const move = w.moves[pick.move] ?? w.moves[w.def.moves[0].id];
  const heavy = !!move.heavy;
  return {
    move,
    damage: Math.round(w.damage * move.damageMul),
    rangeM: w.rangeM * move.rangeMul,
    arcRad: move.arcRad,
    knockMps: w.knockMps * move.knockMul,
    staggerS: move.staggerS + w.staggerAdd,
    cooldownS: w.cooldownS * move.cooldownMul,
    noiseTiles: heavy ? Math.round(w.noiseTiles * 1.5) : w.noiseTiles,
    hitChance: pick.finisher ? Math.min(1, w.hitChance + 0.1) : w.hitChance,
    maxTargets: move.maxTargets,
    step: pick.step,
    rare: pick.rare,
    finisher: pick.finisher,
  };
}

/** Why `add` cannot go on weapon `id` that already carries `current`, or null when it can. */
export function attachProblem(id: WeaponId, current: readonly AttachmentId[], add: AttachmentId): string | null {
  const weapon = WEAPONS[id];
  const att = ATTACHMENTS[add];
  if (weapon.sockets.length === 0) return 'Fists take no attachments.';
  if (current.includes(add)) return 'Already fitted.';
  if (att.fits && !att.fits.includes(id)) return `Does not fit the ${weapon.name}.`;
  if (!weapon.sockets.includes(att.slot)) return `No ${att.slot} socket.`;
  const taken = current.some((c) => ATTACHMENTS[c]?.slot === att.slot);
  if (taken) return `The ${att.slot} socket is taken.`;
  return null;
}
