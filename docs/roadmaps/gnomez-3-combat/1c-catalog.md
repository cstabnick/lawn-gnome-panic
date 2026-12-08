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
The real weapon and attachment data for GnomeZ 3, replacing the stub catalog.

## Read first
- `games/gnomez-3/src/combat/types.ts`: every field of `WeaponDef`, `MoveDef`, `MovePicker`, `AttachmentDef`, `StatMods`.
- `games/gnomez-3/src/combat/catalog.ts`: the stub (exports `WEAPONS` and `ATTACHMENTS`).

## Change
- `games/gnomez-3/src/combat/catalog.ts`: replace the whole file with the data below, written out as plain object literals (a small `move(...)` helper is fine). Keep the exports `WEAPONS: Record<WeaponId, WeaponDef>` and `ATTACHMENTS: Record<AttachmentId, AttachmentDef>`. Omitted MoveDef fields: `rangeMul` 1, `cooldownMul` 1, `maxTargets` 1, `heavy` absent. "dm/rm/arc/km/stag/cd/mt" = damageMul/rangeMul/arcRad/knockMul/staggerS/cooldownMul/maxTargets. PI = Math.PI.

### Weapons
**fist**: name 'Bare Fists', prefab null, damage 8, rangeM 1.2, cooldownS 0.45, noiseTiles 3, hitChance 0.85, knockMps 2.5, sockets [], no recipe. about 'Knuckles and spite. Quiet, quick, and not much use past the second Hatless.'
- jab 'Jab' clip jab, dm 1, arc 0.8, km 0.6, stag 0.15, fx none
- hook 'Hook' clip hook, dm 1.2, arc 0.9, km 1, stag 0.25, cd 1.1, fx none
- uppercut 'Uppercut' clip uppercut, dm 1.6, arc 0.8, km 1.8, stag 0.5, cd 1.6, fx thump, heavy
- haymaker 'Haymaker' clip haymaker, dm 2.4, arc 0.9, km 3, stag 0.9, cd 2, fx shockwave, heavy, hitStopS 0.09
- picker: combo, steps [[jab 1]], [[hook 1]], [[uppercut 10], [haymaker 1]] (i.e. third step is a weighted pool), resetS 0.9

**trowel**: 'Old Trowel', prefab 'old-trowel', damage 16, rangeM 1.5, cooldownS 0.7, noiseTiles 5, hitChance 0.85, knockMps 3.5, sockets ['head','grip','charm'], recipe { gear: 1 }. about 'Every gnome inside the Long Fence owns one. Most have stopped using it on soil.'
- chop 'Chop' clip chop, dm 1, arc 0.9, km 1, stag 0.25, fx slash
- backhand 'Backhand' clip backhand, dm 0.9, arc 1.1, km 1.2, stag 0.25, fx slash
- overhead 'Overhead' clip overhead, dm 1.4, arc 0.8, km 1.5, stag 0.45, cd 1.3, fx thump
- spin 'Garden Spin' clip spin-slash, dm 1.3, arc PI, km 1.8, stag 0.5, cd 1.6, mt 4, fx slash, heavy
- picker: random, noRepeat true, pool chop 10, backhand 10, overhead 6, spin 1

**mallet**: 'Garden Mallet', prefab 'garden-mallet', damage 24, rangeM 1.5, cooldownS 1.1, noiseTiles 7, hitChance 0.8, knockMps 6, sockets ['head','grip','charm'], recipe { mats: 3, gear: 1 }. about 'Made for tent pegs. Works on anything that stands still for a moment.'
- overhead 'Overhead' clip overhead, dm 1, arc 0.8, km 1, stag 0.5, fx thump
- slam 'Ground Slam' clip slam, dm 1.5, rm 1.2, arc PI, km 1.6, stag 0.9, cd 1.4, mt 5, fx shockwave, heavy, hitStopS 0.1
- leap 'Leaping Slam' clip leap-slam, dm 2.2, rm 1.4, arc PI, km 2.2, stag 1.2, cd 1.8, mt 6, fx shockwave, heavy, hitStopS 0.12
- picker: combo, steps [[overhead 1]], [[slam 12], [leap 1]], resetS 1.4

**shears**: 'Hedge Shears', prefab 'hedge-shears', damage 11, rangeM 1.6, cooldownS 0.4, noiseTiles 4, hitChance 0.9, knockMps 2, sockets ['head','grip'], recipe { mats: 2, gear: 1 }. about 'Fast and fussy. The Hatless never trimmed a hedge in their lives and it shows.'
- snip 'Snip' clip thrust, dm 1, arc 0.6, km 0.6, stag 0.15, fx slash
- snip-snip 'Snip-Snip' clip double-thrust, dm 1.6, arc 0.6, km 0.8, stag 0.2, cd 1.4, fx slash
- clip 'Hedge Clip' clip backhand, dm 1.1, arc 1, km 1, stag 0.25, fx slash
- picker: shuffle, pool ['snip', 'snip-snip', 'clip']

**pitchfork**: 'Pitchfork', prefab 'pitchfork', damage 18, rangeM 2.3, cooldownS 0.85, noiseTiles 5, hitChance 0.85, knockMps 5, sockets ['head','grip','charm'], recipe { mats: 3, gear: 2 }. about 'Keeps the Hatless a long arm away, which is the best place for them.'
- poke 'Poke' clip thrust, dm 1, arc 0.45, km 1, stag 0.3, fx spark
- poke-again 'Twin Poke' clip double-thrust, dm 1.1, arc 0.45, km 1.1, stag 0.3, fx spark
- sweep 'Haystack Sweep' clip sweep, dm 1.3, rm 0.9, arc 1.6, km 2, stag 0.6, cd 1.5, mt 4, fx slash, heavy
- picker: combo, steps [[poke 1]], [[poke-again 1]], [[sweep 1]], resetS 1.1

**acorn-club**: 'Acorn Club', prefab 'acorn-club', damage 20, rangeM 1.5, cooldownS 0.9, noiseTiles 6, hitChance 0.85, knockMps 4.5, sockets ['head','grip','charm'], recipe { mats: 4, gear: 2 }. about 'An oak branch with an acorn cap jammed on the end. Old as the Fence, and just as stubborn.'
- bonk 'Bonk' clip overhead, dm 1, arc 0.8, km 1, stag 0.4, fx thump
- clout 'Clout' clip chop, dm 1, arc 1, km 1.2, stag 0.35, fx thump
- flurry 'Acorn Flurry' clip flurry, dm 1.6, arc 1.2, km 1.5, stag 0.6, cd 1.5, mt 3, fx thump
- big-bonk 'The Big Bonk' clip leap-slam, dm 2.6, rm 1.3, arc PI, km 2.5, stag 1.4, cd 2, mt 6, fx shockwave, heavy, hitStopS 0.14
- picker: random, noRepeat true, pool bonk 8, clout 8, flurry 3, big-bonk 1

### Attachments
- **nail-studs**: 'Nail Studs', slot 'head', prefab 'gz3-nail-studs', mods { damageMul: 1.2, noiseMul: 1.1 }, recipe { mats: 2 }. about 'A fistful of bent nails hammered through the business end.' addMoves [nail-rake 'Nail Rake' clip backhand, dm 1.3, arc 1.2, km 1, stag 0.4, cd 1.1, mt 2, fx spark], addPool [{ step: -1, entry: { move: 'nail-rake', weight: 3 } }].
- **grip-tape**: 'Grip Tape', slot 'grip', prefab 'gz3-grip-tape', mods { cooldownMul: 0.85, hitChanceAdd: 0.08 }, recipe { mats: 1 }. about 'Wrapped tight. Your swing comes round sooner and lands truer.'
- **iron-weight**: 'Iron Weight', slot 'head', prefab 'gz3-iron-weight', mods { damageMul: 1.15, knockMul: 1.6, cooldownMul: 1.15, staggerAdd: 0.25 }, recipe { mats: 2, gear: 1 }, fits ['trowel','mallet','pitchfork','acorn-club']. about 'A scrap-iron collar. Slower, but whatever you hit goes over.'
- **sourgrass-charm**: 'Sourgrass Charm', slot 'charm', prefab 'gz3-sour-charm', mods { noiseMul: 0.8 }, heavyFx 'sour-flare', recipe { mats: 1, gear: 1 }. about 'A sourgrass knot tied to the handle. The Hatless hate the smell, and your big swings flare with it.' addMoves [sour-burst 'Sour Burst' clip spin-slash, dm 1.5, rm 1.2, arc PI, km 2, stag 1, cd 1.8, mt 6, fx sour-flare, heavy, hitStopS 0.1], addPool [{ step: -1, entry: { move: 'sour-burst', weight: 1 } }].
- **whetted-edge**: 'Whetted Edge', slot 'head', prefab 'gz3-whetstone-edge', mods { damageMul: 1.25, rangeAdd: 0.1 }, recipe { mats: 1, gear: 1 }, fits ['trowel','shears','pitchfork']. about 'Ground sharp on a garden step. Cuts first, asks never.'

- `games/gnomez-3/src/combat/catalog.test.ts` (new, vitest): for every weapon: `WEAPONS[id].id === id`; move ids unique; every id named by its picker exists in its moves; picker weights > 0; for every attachment: `ATTACHMENTS[id].id === id`, its addPool moves exist in its addMoves, its addMoves ids do not clash with any weapon's move ids, `fits` names only weapons whose `sockets` include the attachment's slot. Do NOT test that prefab ids exist (another worker is adding the attachment prefabs right now).

## Contract
```ts
export const WEAPONS: Record<WeaponId, WeaponDef>;
export const ATTACHMENTS: Record<AttachmentId, AttachmentDef>;
```
Data only: import types from `./types`, nothing else.

## Done when
- `cd games/gnomez-3 && npx vitest run src/combat/catalog.test.ts` passes.
- `npm run typecheck -w games/gnomez-3` shows no error in your files.

## Out of scope
Every other file.
