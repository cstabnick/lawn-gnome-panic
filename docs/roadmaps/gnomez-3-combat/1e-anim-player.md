Epic: 1 (weapon system modules)
Depends on: none

## Environment
- Repo root: `C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\hind` (Windows, Git Bash). Game: `games/gnomez-3` (Vite + TypeScript + three.js 0.187).
- If `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`. Dependencies are already installed.
- Type-check: `npm run typecheck -w games/gnomez-3` from the repo root. One test file: `cd games/gnomez-3 && npx vitest run <path>`.
- Other workers are editing OTHER files of this game at the same time. Touch only the files listed under Change. If the type-check fails in a file you do not own, ignore it and say so in your report.
- Do not commit, do not push, do not start a dev server, do not run `vite build`.
- Shared contract: `games/gnomez-3/src/combat/types.ts` (read it; do not edit it). Several modules are foundation STUBS (marked `// STUB (foundation)`): replace a stub's body only if you own that file, and keep every exported name and signature exactly as the stub has it.

## Goal
Two view modules: an animation player that layers combat clips over a @lawn/gnome model's walk pose, and the held weapon with its attachment pieces.

## Read first
- `games/gnomez-3/src/view/animPlayer.ts` and `games/gnomez-3/src/view/heldWeapon.ts`: the stubs you replace (keep every export and signature).
- `games/gnomez-3/src/combat/anims.ts`: `CLIPS`, `sampleClip(clip, u, out)`, `zeroPose()` (another worker is filling the clip data now; use only these exports).
- `games/gnomez-3/src/combat/types.ts`: `AnimPose` channels, `ResolvedWeapon` (`def.prefab`, `attachments[].prefab`, `attachments[].slot`).
- `packages/gnome/src/model.ts` lines 360-420 and 460-530: `model.update` WRITES `arms.left/right.rotation.x` every frame; it adds walk sway to `rig.rotation.x/z` as tracked deltas (so other systems' rig offsets survive); it sets/lerps `rig.position.y`. Nothing writes `rig.rotation.y`, `rig.position.z` or the arms' `rotation.z`.
- `packages/gnome/src/gear.ts`: `buildGear('hand', prefabId)` returns the held item already placed for `model.arms.right` (exported from `@lawn/gnome`).

## Change
- `games/gnomez-3/src/view/animPlayer.ts` — `createAnimPlayer(target: AnimRig): AnimPlayer`:
  - `play(id, { speed })`: start clip `CLIPS[id]` at time 0 (speed default 1).
  - `update(dt)`: called right after `model.update()`. Advance time by `dt * speed`; `u = time / clip.durationS`; when u >= 1 the clip ends. Blend weight `w`: ramps 0->1 over the first 0.06 s and 1->0 over the last 0.08 s of the clip (min with 1). Sample into a reused pose.
    - Arms rotation.x: `arm.rotation.x = lerp(arm.rotation.x, pose.armX, w)` (overrides the walk swing while playing).
    - Arms rotation.z and every rig channel are TRACKED DELTAS: keep what you applied last frame and add only the difference (`obj.v += w*pose.v - applied; applied = w*pose.v`). Channels: rArmZ -> arms.right.rotation.z, lArmZ -> arms.left.rotation.z, twist -> rig.rotation.y, lean -> rig.rotation.x, roll -> rig.rotation.z, lunge -> rig.position.z, dip -> rig.position.y.
    - When the clip ends (or on `stop()` or a new `play` replacing it), remove every tracked delta so the rig is exactly as the model left it. A new `play` while one runs restarts cleanly (no jump: the new clip's weight ramps from 0 while the old deltas are removed).
  - `playing()`, `progress()` (0..1, 0 when none), `stop()`.
- `games/gnomez-3/src/view/heldWeapon.ts` — `mountWeapon(model, w): HeldWeapon`:
  - `w` null or `w.def.prefab` null (fists): `object` null; `model.setEquipmentOverride?.('hand', false)`; `tip()` = world position of `model.arms.right` offset 0.32 m down its local -y (the hand).
  - Otherwise: `const weapon = buildGear('hand', w.def.prefab)` (import from '@lawn/gnome'), `model.arms.right.add(weapon)`, `model.setEquipmentOverride?.('hand', true)` (hides the look's own hand item). Wrap in try/catch: if the prefab is missing, behave like fists.
  - Sockets, computed from the weapon's bounding box in the weapon's own space (`new THREE.Box3().setFromObject(weapon)` after `weapon.updateMatrixWorld(true)`, converted into the weapon's local frame; the grip is the local origin): the LONG axis is the box's largest dimension; `head` = the point on that axis farthest from the origin (the box end), `grip` = 30% of the way from the origin toward the head, `charm` = the origin offset 0.04 m away from the head direction. For each attachment: `buildPrefab(att.prefab)` (from '@lawn/prefabs'; skip it on error), add it to the weapon at its socket; for 'head' orient its +y along the long axis toward the head (`quaternion.setFromUnitVectors(UP, dir)`). Keep pieces small: if a piece's largest size is over 40% of the weapon's length, scale it down to that.
  - `tip(out)`: world position of the head socket.
  - `dispose()`: remove the weapon from the arm, `setEquipmentOverride?.('hand', false)`. Do not dispose prefab geometry/materials (prefab builds share cached ones).
- `games/gnomez-3/src/view/animPlayer.test.ts` (new, vitest, three.js runs in node): build a stand-in AnimRig from plain `THREE.Group`s; play a clip, step update in 1/60 s frames, while also simulating a "model" that resets arms rotation.x to 0.3 each frame; check the pose is applied mid-clip and that after the clip ends every rig/arm.z value is back to exactly its value without the player (within 1e-9), including when `play` is called again mid-clip and when `stop()` is called.

## Contract
Exactly the stubs' exports (`AnimRig`, `AnimPlayer`, `createAnimPlayer`, `HeldWeapon`, `mountWeapon`). A `GnomeModel` from @lawn/gnome must satisfy `AnimRig`.

## Done when
- `cd games/gnomez-3 && npx vitest run src/view/animPlayer.test.ts` passes.
- `npm run typecheck -w games/gnomez-3` shows no error in your files.

## Out of scope
`combat/anims.ts` (another worker), `view/agents.ts`, `play/main3d.ts`, every other file.
