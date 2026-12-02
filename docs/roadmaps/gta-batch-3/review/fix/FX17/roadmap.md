# FX17 roadmap: vehicles content (parts, glaze, dealers, cabs, police chassis, horns)

Brief: `docs/roadmaps/gta-batch-3/review/fix/FX17-vehicles-content.md` (G7#3, #4, #5, #9, #10, #11, #12, #13, #16, #17,
#18, #21, #24, #26; D32, D33, D34, D35).

## Foundation (lead, before the epic)

- `glazeStore.ts` `GLAZE_KINDS` now holds every ground kind the Forecourt sells (+ the story mowers), and `isGlazeKind`.
  Adding a kind there is what dresses it (vehicles.ts `dressed`), saves its loadout and gives civilian mods.
- `glazeMountsEuro.ts` / `glazeMountsOdd.ts`: stubs (`defineMounts(id, { steer: null })`) called from
  `registerGlazeMounts`; workers I1 and I2 fill them in.
- `glazePanels.ts` `glazePanelsFor`: a ground kind outside `GLAZE_KINDS` (taxi, job trucks, Dewdrop, boards) gets
  `NO_RIG_PANELS` (Repair) only; the Handling button stays.
- `glazeCoverage.test.ts`: every Forecourt kind is dressed and gets a rig; an undressed kind gets Repair only; a
  loadout for a newer kind survives a reload.
- G7#18: the achievement text says "a fast mower ... hit the water flat out" (bar and skim feel unchanged).

## Shape

| Epic | Done when | Issues |
|---|---|---|
| 1. Fixes | tsc, `npm test -w games/gnome-theft-auto`, `npm test -w packages/prefabs` | 9 (at most 4 running at once; no shared files) |
| Lead pass | re-shoots (960x600, 390x844), perf at Hatwheel, zfight at the rings, lore ruling, iterate | lead |

Online: unchanged (looks already sync through the glaze code; police and traffic run on the host). Mobile: dealer cards
and the shop checked at 390x844.

## Epic 1 issues

| Issue | Worker | Findings | Owns |
|---|---|---|---|
| I1 mounts: European and E31 rides | Sonnet | G7#3 | `glazeMountsEuro.ts` |
| I2 mounts: odd rides, golf cart, dirt bike | Sonnet | G7#3 | `glazeMountsOdd.ts` |
| I3 closed cabs: sunroof, seats, steering wheels | Sonnet | G7#11 (D33), G7#12, crepe-van part of G7#4 | prefabs `gta-euro-fleet.ts`, `gta-jobs3-fleet.ts`; `driveGrips.ts`, `driveGrips.test.ts`; `config.ts` `seat` of closed cabs |
| I4 loose parts on the old rides | Sonnet | G7#4 | `debris.test.ts`; prefabs `lawn-prix.ts`, `gnome-theft-auto.ts`, `mowers.ts`, `gta-story.ts`, `gta-world.ts`, `gta-odd-rides.ts`, `gta-dewdrop.ts`, `golf-cart.ts` (names only, parts appended at the end) |
| I5 police follow the roads | Sonnet | G7#5 | `police.ts` (pursuit steering), new `pursuitRoute.ts` + test |
| I6 horns, the Cone Van chime and its stop | Sonnet | G7#9, G7#26 (D32) | `audio.ts` `playHorn` (+ chime helper), `traffic.ts` (cone-van visit), prefab `gta-living-rides.ts` |
| I7 shop: respray price, labels, icons | Haiku | G7#13, G7#21 | `garages.ts`, `glazeShop.ts`, `glazePanelRepair.ts`, their tests |
| I8 dealer: E31 rides, order, stat bars, variant tints, Pot Rod | Haiku | G7#10, G7#17 (D35) | `dealers/config.ts`, `dealers/ui.ts`, `dealers/runtime.ts`, a new dealer test |
| I9 roundabout tarmac and kerb | Sonnet | G7#24 | `roundaboutIslands.ts` (+ `roundabouts.ts` pure helpers) |

G7#16 (D34, could: a Pardonlin mews lock-up) is not in this epic: it needs a new building and site in Pardonlin, which
FX09/FX10 are reworking in parallel. Carried over (see `result.md`).

The full issue texts are the worker prompts in `I1.md` .. `I9.md`.
