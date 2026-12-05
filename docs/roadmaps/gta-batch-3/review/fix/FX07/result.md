# FX07 result: Turfton landmarks, Founders' Green before and after, the Even-Estates

Branch `fix/FX07`. Roadmap and issues: `roadmap.md`, `I1.md` .. `I8.md` (8 issues in two waves, at most 4 workers at
once; I3 on Haiku, the rest on Sonnet). Shots are local only, in `docs/roadmaps/gta-batch-3/review/shots/FX07/`
(git-ignored; each worker's own iterations in `I1/` .. `I7/`).

Foundation (lead): `registerWorldState(key, show(isOn), builder)` in `worldChanges/registry.ts` + `runtime.ts`: a builder
shown while a predicate over the changes that are on holds (a place's *before* dressing, or an always-on controller);
`WorldChangeCtx` gains `isOn` and `saves`. The estates stage API in `country/estates.ts` and its controller
(`estates-stage` in `worldChanges/rows/estates.ts`, `?ending=B` for shots). `parks/greenOpen.ts` + `parks/blocks.ts`
(`openName`, `parkNameNow`) + `mapPois.ts` (park labels by W03, the Turfton City Hall blip).

| Finding | Status | Evidence |
|---|---|---|
| G1#2 (must, D8) City Hall does not exist | fixed | New prefab `gta-city-hall` (an upside-down terracotta planter in tiers: the rim as the plinth, round windows, the drainage hole on top, astroturf steps, stone plaque) on block (30,-90), centre (30,-91), facing the forecourt; `placeTowers(block, true)` keeps the random stream. CITY HALL plate, `zoning-board-bench` on the top step, `ribbon-podium` with "THIS RIBBON CUT BY MAYOR MULCH (THIRD COAT)" (a permanent world prop), district sign; Buck-Iron landmark `poi: false`. Map blip "Turfton City Hall". Stage `city-hall-steps` marks untouched, `look` updated. Shots `cityhall-close.png` (960x600, reads as an inverted pot), `cityhall-close-phone.png` (390x844: the pot fills the right side; it is close), `cityhall-far.png`. |
| G1#7 (must, D1) Founders' Green named before #15 | fixed | Before W03: PARKS names "The condemned blocks" (map), court/skate refusal toasts use `greenName()`, Gnomlet title switches (the app label is "The Courts", read once at registration), world state `W03-before`: seven THORNE LAWN & ORDER CONDEMNED notices on stakes (`condemned-notice`, one `condemned-notice-nest` at (-12,66.5)), chalk crosses, "COURT CLOSED (WE ARE PLAYING ANYWAY)" board; court and bowls still play. Shots `gnorwin.png` (notices), `w03-green.png` (W03: notices gone, repaved strip), I4/`court-before.png`, `nest-before.png`. |
| G10#2 (must, D1) Founders' Green in hints and bulletins before #15 | fixed | #9 hint "The Gutter Bowls, behind the HOA hoarding" + Fennel's "They want the bowls flat by Trim Day."; #14 bulletin "...on the condemned blocks" + Swish's "Last season, chief. Then it's a car park." (speaker key `cardoon`, Swish's cast id); `sq-court-regulars` / `sq-gutter-bowls-sessions` why. GR2 test `quests/foundersGreenNames.test.ts`: every player-visible text of quests playable before `ch1-founders-boot`, park names, `placeBlips(false/true)`, `greenName`. |
| G1#8 (must, D2) Estates always up | fixed | `country/estates.ts` builds per-site groups survey / build / homes / cancelled / caravan, scoped by stage with colliders spliced in and out (`stageScoped`). Survey: pegs and string, `survey-tripod`, PLOT ACQUIRED board, a surveyor (Chard at Plot 1). Build from #7 *starting* (deviation: #7 itself is played on the built site, permits on the hoarding, so the build cannot wait for W02) and with W02/W18. W17 A: hoardings down, panels on the ground, wildflowers, SAMENESS: CANCELLED, homes stay. W17 B: one beige over everything, one lit window. Life (`estatesLife.ts`) follows the stage. Test `country/estates.test.ts`. Shots `estates1.png` (survey), `estates1b-build.png`, `estates1-cancelled.png`, `estates1-beige.png`; I5/ for Plot 2/3. |
| G1#9 (must, D2) boulder, blank hoardings, box homes, forest floor | fixed | The boulder was a hand-placed `garden-rock` in `mossy-wood.level.json` at world (-330,-120) (not scatter): moved to (-345,-60). Joke boards every 16 m on all outer hoarding faces; `even-show-home` readability pass (framed door, porch hood, doormat, two large framed windows, bigger potted shrub); mud floor over the whole site. Shots `estates1b-build.png` (gate clear), I5/`homes-build.png`. |
| G1#10 (must, D8) Double Pot has no street presence | fixed | `double-pot-foot` + `double-pot-shell` prefabs wrap each half as a tapered terracotta pot with a rim (tunnel faces below the slab left as they were: doors, plates, HOA door); sales door: `even-estates-sales-canopy`, "THORNE EVEN-ESTATES / SALES · BY APPOINTMENT", `model-estate-display`, A-board NOW SELLING PHASE 3. Before W05 (`double-pot-before-W05`): `tower-crane` on the east pot (jib swings) and scaffold on its top floors; W05 banner and panes moved onto the new faces. Shots `dpot-side.png`, `dpot-far.png`, `dpot-wide.png`, I2/`dpot-door.png`, `dpot-tunnel.png`. Crane not seen in a ground shot (above the frame). |
| G1#23 (should, D4) W03 crowd stands forever | fixed | W03 split: opening day (crowd, ribbon, trio, OPEN board) ends at the first dawn or after 20 min of shown time, persisted (`gta-w03-opening-v1`); then the everyday Green: council board "DAWN TO DUSK, HATS ON", booking sheet, lost-boot card, the nest stake. The trio plays one in-game day in seven (`gta-w03-days-v1`, day % 7 === 5): there is no weekend slot in worldEvents. `?w03=open|opening` for shots. Tests in `greenAndBarn.test.ts`. Shot `w03-green.png`, I4/`w03-opening.png`, `board-open.png`. |
| G1#25 (could) Thorne Tower base and Mulch Club black | fixed | Lobby band: `gold-revolving-door`, THORNE LAWN & ORDER lettering, two beige doormen, `topiary-cube`s with a `measuring-stick`; charcoal instead of black with a warm rim. Mulch Club: door with no handle ("NO HANDLE. KNOCK TWICE."), `velvet-rope-post`, Big Lou, charcoal. Shot `tower.png`, I7/`mulch.png`. From inside the club footprint at (-30,-40) the camera still sees dark back faces (out of scope). |
| G1#26 (could) site nights dark | fixed (FX07 part) | In build at night: two `site-flood-lamp` posts per site with warm pools, lit caravan windows, the watchman's lantern swinging with a halo; no point lights. Fireflies are FX01's. Shot I6/`n-yard2.png`. |
| G1#29 (must, D1) lore drift | fixed | `founders-green.md`, `downtown-turfton.md`, `turfton-city-hall.md`, `thorne-even-estates.md`; rulings R-260 (the three condemned blocks: court, skate, the x = -60 strip; Gnorwin Park the fourth piece), R-261 (City Hall and the Double Pot as their objects; "pots in Continental hats"), R-262 (the sites' stages). `greenAndBarn.ts` header fixed. `npm run lore` passes. The lore's skyway is the Turfton Skyway leaving the z = -60 street; no separate "z = -50 corridor" skyway entry was found, so that is what the entry says. |

## Checks

- `npm run build -w games/gnome-theft-auto`: pass.
- `npm test -w games/gnome-theft-auto`: first full run 3 files failed, all from this epic: `mapIcons.test.ts` (City Hall
  blip made a second 'stage' kind: now kind 'town', count updated) and `traffic.corners/levels.test.ts` (they mock
  `./gnomes`; the Thorne doormen used `makeGnome`: now `createGnomeModel`). Those files re-run alone: pass. Two stale
  assertions (court refusal text, the app label) updated. `layout.golden.json` regenerated (deliberate: City Hall,
  Double Pot, estates groups, the moved rock).
- `npm test -w packages/prefabs`: 4393 pass. `npm run lore`: pass. `npm run cutscene-report`: pass.
- `bash tools/smoke.sh http://localhost:5507/ gta-gnomlet`: SMOKE OK.
- zfight: not verified. On this loaded machine `tools/zfight.mjs` either saw no three.js render or timed out
  (puppeteer protocolTimeout) at every attempt (lead at City Hall with `--wait 15000`; I2, I4, I5 workers at their
  spots). I2's one complete run found two `double-pot` pairs (crane counterweights, the foot wall against a street
  prop), both fixed after it, and the fix was not re-verified. New flat pieces (chalk crosses, repaved strip, mud floor, light pools) use
  `flatLayer` (decal / area layers). Re-run on a quiet machine: `npm run zfight -- "<url>?at=14,-63,3.1416"`,
  `?at=140,-55,3.1416`, `?at=-60,30,3.1416`, `?at=-295,-120,1.5708&worldchange=W02`.
- Perf (GR9): not measured. Two full `gta-perf` routes (base and branch) did not fit on the loaded machine. The density
  added is small (one City Hall prefab replacing a tower; pot shells around two existing towers; per estate site a few
  boards and lamps, and the survey state shows far less than the build). Measure with
  `node tools/gta-perf.mjs --cpu 4` over Turfton and the west fringe before merge.

## Not done / notes

- No should/could finding carried over.
- Survey -> build switches when #7 starts (not at W02), recorded above.
- The Gnomlet app's label is "The Courts" before and after (the registry reads the label once).
