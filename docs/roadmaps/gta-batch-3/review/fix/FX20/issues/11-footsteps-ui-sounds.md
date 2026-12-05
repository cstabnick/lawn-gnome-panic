Epic: FX20-C (options, sound, loading)
Depends on: none
Findings: G9#24 (should) footsteps ignore what you stand on; G9#25 (should, D40) the UI makes no sound. Read sections 24 and 25 of `docs/roadmaps/gta-batch-3/review/G9-ui-audio.md` and the sound bible `docs/roadmaps/gta-batch-3/E09/14-sound-bible.md` (recipe style, the mix table, "a little too earnest").

## Environment
- Worktree: `C:\Users\cpsai\cstabnick\lawn-gnome-panic\.claude\worktrees\agent-ab0d3dbcf3236f524` (Git Bash; if `node` is missing: `export PATH="/c/Program Files/nodejs:$PATH"`). Do not commit, no dev server. Paths are under `games/gnome-theft-auto/src/`.
- Other workers edit other files at the same time: `sound/bus.ts`, `sound/volumeUi.ts`, `radio/*`, `briefing/*`, `cutscene/*`, `options.ts` are someone else's. Keep LF line endings.

## Goal
Footsteps on boardwalks, piers and wooden floors sound like wood; on roofs, pavements and plazas like stone. The tablet ticks and toks, calls ring, Gnomey Bird flaps and scores. All UI sounds on the player SFX path, short and dry.

## Read first
- `sound/watchLife.ts` ~lines 100-130: `playerFeet` uses `surfaceAt(p.x, p.z, f.world).kind` and `stepId(kind)`; `LifeSoundFrame` (what `f.player` carries: is there a `y` and ground height? find how the player is known to stand on a collider box vs terrain).
- `surfaces.ts` ~lines 90-130: `surfaceAt`, `SurfaceKind`, and how collider boxes are tagged (look for a surface/tag field on world colliders; `grep -rn "surface" games/gnome-theft-auto/src/world*.ts games/gnome-theft-auto/src/collide*.ts`).
- `sound/recipes/world.ts` ~lines 270-300: the existing `step-*` recipes; `sound/ids.ts`; `sound/recipes/index.ts` (how recipe sets register); `sound/recipes/recipes.test.ts`.
- `sound/index.ts`: what plays non-spatial player sounds (`play2d`), and which bus the player SFX path is (horn, shop sounds).
- `sound/ui.ts`: the stub you fill (`playUiSound(kind: UiSound)`); `app.ts` already calls it for the tablet ('tablet-open', 'tablet-close', 'tap') and `briefing.ts` will call it with 'ring'.
- `gnomlet/apps/gnomeyBird.ts` and `gnomlet/apps/gnomeyBirdSim.ts`: flap, score and crash events.

## Change
- Footsteps (G9#24): add `step-wood` and `step-stone` recipes (dry, short; wood a hollow knock, stone a hard tick) and their ids. In `playerFeet`: when the player stands on a collider above the terrain (grounded with feet clearly above the terrain height at x,z, or on a box the world marks), use that surface's tag: boardwalk, pier, deck, floor, interior (x ≥ 5000 is the interior pocket: use wood) → `step-wood`; roof, pavement, plaza, kerb → `step-stone`; otherwise fall back to `surfaceAt`. If colliders carry no tag yet, add an optional `surface?: 'wood' | 'stone'` field where boxes are defined (surfaces.ts or the collider type) and tag the boardwalk / Long Spoon Pier boxes and roofs by a simple rule (a box whose top is more than ~1.5 m above the terrain is a roof → stone, unless tagged wood). Keep NPC steps unchanged. Put the choice in a pure function `stepSurface(...)` with a test.
- UI sounds (D40), in `sound/ui.ts` plus recipes (a new `sound/recipes/ui.ts` registered like the others): 'tablet-open' a soft clay "tok" plus a small rising blip; 'tablet-close' the tok alone, a little lower; 'tap' a tiny dry tick; 'ring' a double "burr-burr" through a band-pass "radio" filter, total ≤ 0.6 s; 'bird-flap' a soft whoosh; 'bird-point' a bright two-note blip; 'bird-crash' a comic bonk. All `play2d` on the player SFX path at levels within the mix table (quiet: a tap must sit well under a footstep). Respect mute. `playUiSound` must never throw before audio unlocks.
- `gnomlet/apps/gnomeyBird.ts`: call `playUiSound('bird-flap')` on a flap, `'bird-point'` on a point, `'bird-crash'` on a crash (only that file; keep `gnomeyBirdSim.ts` pure).
- Tests: `stepSurface` cases; the recipes test still passes with the new ids.

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` clean in your files; `cd games/gnome-theft-auto && npx vitest run src/sound src/gnomlet src/surfaces` passes.

## Out of scope
`sound/bus.ts`, `sound/volumeUi.ts`, `radio/*`, `briefing/*`, `cutscene/*`, `app.ts`, `gnomlet/gnomlet.ts`, `gnomlet/kit.ts`.
