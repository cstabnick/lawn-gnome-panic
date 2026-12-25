# GnomeZ 3: combat feel and the weapon system

Goal: melee in `games/gnomez-3` stops being an instant, invisible dice roll. Every swing plays a real animation and
lands at the clip's hit moment; hit agents flinch, stagger or go down and are knocked back; heavy blows shake the
camera, pause for a hitstop and throw sparks, dust or a shockwave ring. Weapons become data: each has a pool of moves
and a picker (weighted random with rare moves, a shuffle bag, or a combo whose last step is a finisher), and sockets
for hand-made attachments (head, grip, charm) that change its numbers and teach it new moves. A workbench panel
crafts weapons and attachments from Scrap and Gear.

## Shape

| Epic | Done when | Issues |
|---|---|---|
| 0. Foundation (planner) | `src/combat/types.ts` contract + stubs for every new module; typecheck passes | planner commit |
| 1. Modules | each module + its tests; `npm run build -w games/gnomez-3`, `npm test -w games/gnomez-3`, prefabs/achievements tests pass | 15 in parallel (1a-1o) |
| 2. Wiring | `play/main3d.ts` uses it all (host and guest), smoke check clean, phone viewport checked | 1 |

## The system (contract summary)

- `src/combat/types.ts`: WeaponDef, MoveDef, MovePicker (`random` | `shuffle` | `combo`), AttachmentDef + StatMods,
  ResolvedWeapon/ResolvedMove, AnimClip/AnimKey/AnimPose, ClipId, FxKind, ReactionId.
- `src/combat/catalog.ts` (data), `picker.ts` (choose the next move), `resolve.ts` (fold attachments in, final move numbers), `anims.ts` (keyframe clips + sampler).
- `src/game/combat.ts`: `strike` (multi-target cone, knock direction, stagger), `createMoveFighter` (times blows to the clip).
- `src/near/near.ts` `knock()`, `src/game/move.ts` `knockPlayer()`: knockback and stagger in the simulation.
- `src/view/animPlayer.ts` (clip overlay on a @lawn/gnome), `heldWeapon.ts` (weapon + attachment pieces on sockets), `combatFx.ts`, `agents.ts` `react()`.
- `src/game/arsenal.ts` + `src/ui/arsenalPanel.ts`: owned weapons, crafting, fitting (Q / the hammer button).
- `src/net/*`: the attack action names weapon, attachments and move; the host strikes and knocks; `spend` pays crafting for guests.

Adding a weapon later = one WeaponDef in catalog.ts (+ a prefab). Adding an attachment = one AttachmentDef + a prefab.
Adding an animation = one ClipId + one clip in anims.ts.

## Issues

Every issue is a file in [gnomez-3-combat/](gnomez-3-combat/) (`_env.md` is the shared Environment block pasted into each).
