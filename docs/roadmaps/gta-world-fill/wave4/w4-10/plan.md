# W4-10 plan: a returning-player setup that a binge player never sees

The request: "make sure that we are doing setup and environment storytelling type shots in the cutscenes ... coming back after a while and not playing and jumping in I don't know where I'm at or who I'm talking with. But I also want to make sure a binge player doesn't get annoyed about pandering."

Evidence is in [inventory.md](inventory.md). Nothing under `games/gnome-theft-auto/src/` changed in this task.

## What the audit found

- 295 registered scenes. 143 open on a real establishing shot, 80 partly, 67 not at all. 55 have a who-card. **0 carry a "where you left off" line.**
- Quest intros (103 scenes): 45 yes / 30 partly / 28 no on the place; 19 have a who-card. Among the 81 main-story intros: 35 / 24 / 22 and 18 who-cards.
- The "where you left off" text already exists: `quests/story/previously.ts` holds one line per story row, written for the journal's Active card and "never spoken". 220 story scenes map to a row that has one. Side quests, city contracts and the 54 legacy-dialogue quests have none.
- 74 characters already have an intro card in `cutscene/castIntros.ts`, but scenes only play it with an explicit `do: 'intro'` step (first meeting, once, in a specific scene). Nothing replays a card for a character you met 30 rows ago.
- No scene names its place in text. The top pill is the quest title.
- 54 quests use `legacyDialogueScript` (one speaker at a time in a room, a 6 s dolly): no place, no card, no setup at all.

So the building blocks (a place name from `regionAt` + `districtAt`, a who-card from `CAST_INTROS`, a left-off line from `PREVIOUSLY`) exist as data. What is missing is a rule for when to use them, and a place to show them.

## 1. The gap rule (inputs)

**Timestamp: the existing key `gta-position-v1`, field `t` (ms since epoch). No new save key.**

- `positionSave.ts` writes `{ v, x, z, yaw, interior?, t }` every 5 s while the player moves (more than 1 m since the last write), and on `pagehide` and `visibilitychange: hidden`. `t` is therefore the last moment the player was playing, to within 5 s.
- It is in `GTA_SAVE_KEYS` (`saveIO.ts`) and mirrored by `cloudSave.ts` with "the newer side wins", so on a second device `t` is the latest play on either device. Export and import carry it.
- It is read once at boot (`app.ts`, the block that calls `readPosition()` around line 3083) before `setInterval(savePosition, 5000)` runs, so the gap must be captured there, in the same block, before the first write overwrites `t`. `decodePosition` returns `t = 0` when the field is missing.
- Not usable: `QuestSave.doneAt` is a count of main quests done (`beatsDone`), not a time. `gta-intro-seen-v1` is a flag. `cloudSave`'s `BundleEntry.t` is per key and moves on every sync, so it says when this device saw a change, not when the player played. A new key is not needed.
- Unknown gap means no setup: no `gta-position-v1` (a fresh save), `t` of 0, a non-finite `t`, a `t` in the future (clock skew), or a dev start (`?cutscene=`, `?at=`, `?interior=` and the other `devStart` params in that block).

The "never for a player who has just finished the last quest" rule is two guards, no timestamp:

1. In memory: a counter `questsDoneThisSession`, bumped where `quests.ts` pays out a quest (`payOut`). Above zero means no setup, ever, this session.
2. Across a reload: a quest finished just before the tab closed leaves `t` seconds old, so the gap is under the threshold and the rule is off anyway.

## 2. The rule

| Gap since `t` | What shows |
|---|---|
| under 24 h | nothing (this is every binge session and every same-day return) |
| 24 h up to 72 h | line 1 only: where you are and who is speaking |
| 72 h or more | line 1 and line 2: add the "last time" line |

**Threshold: 24 hours.** Why:

- Binge play is hours apart at most: back-to-back sessions, a lunch break, a morning and an evening. 24 h is far above that, so a binge player is never touched even if they take a long break between sessions.
- The story is 70 rows with 70+ named characters and a 6-act cast. A night's sleep is the point where "who is Hyssop again" starts to be a real question; a same-day return is not.
- 72 h is where the plot thread (not just the place) is lost, so the second line is held back until then. The 24-72 h player gets one short line, the 72 h+ player gets two.
- Both numbers are constants in one file (`RETURN_SETUP_HOURS = { setup: 24, recap: 72 }`) so they can be tuned from play reports without touching the director.

Further conditions, all required:

- It is the first eligible scene of the session. "Eligible" = a quest **intro** or a mid-quest **arrival** that plays in the live world or a room. Outros never qualify (the player just played the quest). A `continues` part that starts in place (`startContinuation`) never qualifies (the previous part just ended). The Kerbside, race and lab scenes do not qualify (the player chose them minutes ago).
- Once shown, the session flag stays set for the page's life. A soft reload within the same long gap is already covered: the first position write 5 s into play moves `t` to now. A `sessionStorage` key `gta-return-setup-shown` (not a save key, not synced) closes the one remaining edge, a reload inside those first 5 s.
- A scene that already opens with a wide shot and holds the first line for 2 s or more (the inventory's `yes`) needs no extra shot; it still gets the two lines.
- An Options toggle, "Story reminders for returning players" (default on), switches the whole thing off. A player who finds it patronising turns it off once. Registered through `optionsRegistry.ts`; a per-device setting like text speed, so not in `GTA_SAVE_KEYS`.

## 3. What the setup is

At most one establishing shot and two lines, over the first 3.5 s of the scene:

- **Shot** (at most one): only when the scene does not already open wide (inventory `no` or `partly`). A slow `dolly` from a wide point on the scene's place toward the first speaker, 3.0 s, no dialogue under it. Authored per priority scene as `setup.shot`; otherwise derived: the player actor's position, 14 m back and 6 m up, looking at the first non-player actor.
- **Line 1** (where and who), in the `caption` style: `Old Brick Quarter. Tansy Clayfoot, boss of Side-Valve Salvage.` Place from `regionCardText(region.name, DISTRICT_NAMES[districtAt])` (the HUD's own region card text, `hud.ts`), or the room's name for a room scene; who from `introFor(firstNpc)` (name plus role). Capped at 70 characters, like the card line.
- **Line 2** (where you left off), only for 72 h or more and only when the quest has one: `previouslyLine(quest, saves)` from `quests/story/previously.ts`, prefixed `Last time: `. Side quests and city contracts have no such line, so they show line 1 only.
- **Skip**: one tap anywhere on the screen during the setup jumps the scene clock to the end of the setup (the director's `skip` ends the whole scene, so this is a new, narrower call). The existing Skip button still skips the whole scene. Reduced motion: the shot is a still `cut`.
- The setup is a prelude prepended to the scene's own steps by a pure function, not an edit to every scene. Scenes opt in to better content with an optional `setup?: { place?: string; who?: string; shot?: CamShot }` on `SceneScript`; any scene without it gets the derived content. This keeps the 220 story scenes untouched and the 54 legacy-dialogue quests covered by the same path.

## 4. Priority list (highest first)

Score for a story intro: rows since its first speaker last spoke in an earlier row (capped at 30; a first meeting counts as 8) + 8 if the place is a different region from the previous row's intro + 5 if it opens with no establishing shot (2 if partly) + 4 if it has no who-card. The "gap" is how far apart the chapters are. Place is the audit's proxy (first actor's position), so author the real place for each tier-1 scene.

### Tier 1 (score 25 or more): author `setup` by hand first. 15 scenes

| Row | Scene | Speaker | Rows since last seen | Moves to | Opens on | Who-card |
|---|---|---|---|---|---|---|
| 40 | `m40-the-capwood-run-intro` | Lugnut Lulu | 35 | Frostbite Fells | wide | no |
| 62 | `cams-cell-intro` | Turncoat Cam | 28 | Greenhouse Strip | partly | no |
| 67 | `m67-emergency-assessment-intro` | Hedda Galley | 39 | Turfton Park & Arts | wide | no |
| 69 | `m69-the-combine-wakes-intro` | Ash-Shovel Ernie | 42 | Mossy Wood | wide | no |
| 63 | `four-taps-intro` | Big Lou | 52 | Downtown (same region) | no | no |
| 51 | `m51-the-flock-stands-intro` | Mother Saxifrage | 26 | Trellisdown | wide | no |
| 30 | `m30-cams-big-night-intro` | Turncoat Cam | 25 | Old Brick Quarter | wide | no |
| 68 | `m68-lights-out-intro` | Hyssop Doormat | 29 | Downtown | partly | no |
| 28 | `m28-sibling-rivalry-intro` | Juniper Vance | 13 | Downtown | no | no |
| 33 | `m33-the-bench-lock-intro` | Tansy | 18 | Old Brick Quarter | wide | no |
| 53 | `tundra-intro` | Father Loam | 17 | Frostbite Fells | wide | no |
| 50 | `m50-trellisdown-tasting-intro` | Juniper Vance | 16 | Turfton | wide | no |
| 31 | `m31-granny-cracks-intro` | Farmer Bramble | 12 | Cloverfield Farms | partly | no |
| 15 | `dress-rehearsal-intro` | Chard Levelright | first meeting | Mossy Wood | no | no |
| 48 | `m48-the-groundskeepers-secret-intro` | Thrift Hosepipe | 19 | Trellisdown | partly | no |

### Tier 2 (score 15 to 24): derived content is enough, author where the derived place is wrong. 23 scenes

Rows 29 `m29-the-kicked-board-intro`, 52 `m52-the-test-cut-intro`, 3 `first-contract-intro`, 23 `tablet-intro`, 4 `mowers-keepers-intro`, 65 `countess-relents-intro`, 70 `even-cut-p1-intro`, 17 `m17-the-dew-buyer-intro`, 44 `m44-the-bathtub-queen-intro`, 47 `m47-hedgeworth-links-intro`, 5 `sweepers-wages-intro`, 18 `sprinkler-intro`, 34 `m34-forty-seven-wrenches-intro`, 43 `m43-saltbucket-boardwalk-intro`, 52 `m52-the-test-cut-p1-intro`, 52 `m52-the-test-cut-p3-intro`, 64 `all-hats-p1-intro`, 70 `even-cut-p2-intro`, 16 `dew-run-intro`, 66 `m66-porcelain-hearts-intro`, 70 `even-cut-intro`, 26 `m26-the-knot-hole-intro`, 38 `m38-pail-pond-intro`.

### Tier 3: the other 43 main-story intros (scores under 15)

Mostly parts that follow within a row or two, where the player was just there. Derived content only. The 55 mid-quest arrivals fall in the same tier; the 9 that open with no establishing shot (`two-coat-handover`, `vesper-diner`, `roof-on-credit-mid`, `quarter-inch-mid`, `drainpipe-court-mid`, `m21-penthouse-viewing-gate`, `m21-penthouse-viewing-mid`, `m25-one-leg-to-stand-on-mid`, `m68-lights-out-mid`) are first.

### Tier 4: side quests and city contracts (13 + 5 intros)

The place and who matter most here, because a returning player reaches a side quest by wandering and has no row in their head. Side intros with no establishing shot: `sq-grid-truthers-intro`, `sq-hoa-audit-intro`, `sq-mulch-pyramid-intro`, `sq-castaway-drydock-intro`, `sq-porcelain-blues-intro`, `sq-fescue-fugitive-intro`. Line 1 only (no left-off line exists for them).

### Tier 5: the 54 legacy-dialogue quests

No place, no card, no staging. They get the derived prelude through the same path with no authoring; a proper re-stage is a different task.

## 5. Tests plan (to write in the implementation, not now)

All pure Vitest in `games/gnome-theft-auto`, run with `npm test -w games/gnome-theft-auto`.

- `src/cutscene/returnSetup.test.ts` (new; the pure module `returnSetup.ts`):
  - gap rule: 23 h 59 m is `none`, exactly 24 h is `place+who`, 71 h 59 m is `place+who`, exactly 72 h is `place+who+recap`; a missing, zero, `NaN` or future `t` is `none`; an unknown (null) save is `none`.
  - once per session: the second ask in a session is `none` even with a 30-day gap; the reset helper (test only) clears it; a set `sessionStorage` flag is `none`.
  - binge: a sequence of sessions at 5 min, 40 min, 3 h, 11 h and 23 h gaps never shows anything, over 100 simulated session starts.
  - just finished: `questsDoneThisSession > 0` is `none` with a 10-day gap; a continuation start is `none`; an outro is `none`; a scene kind of `race`, `lab` or `city` is `none`.
  - option off: the toggle off is `none` at any gap.
- `src/cutscene/returnSetup.content.test.ts` (new): for every scene in `SCENES` that plays as an intro or arrival, the built prelude has at most 1 camera step and at most 2 text lines, each at most 70 characters; line 1 always has a place and (when a first speaker exists) a name and role; line 2 exists only for a quest with a `previouslyLine` and never for a side quest; a scene whose `setup` is authored uses it; every tier-1 scene has an authored `setup.place` (a list in the test, so a new row cannot regress).
- `src/cutscene/returnSetup.timeline.test.ts` (new): the prelude plus the scene compiles with `timeline.compile`; the prelude is 3.5 s at most; the scene's own steps keep their order and every `call` step still appears exactly once; a one-tap skip (`skipSetup`) moves the clock to the end of the prelude and fires none of the scene's `call` steps early; a full `skip` still fires them all.
- `src/cutscene/pacing.test.ts` (existing): the strict-scene list still has no unwaived fault with the prelude applied (a `caption` and a `cut` must not trip `shotMax` or the face rules).
- `src/positionSave.test.ts` (existing): add `readSessionGap`: reads `t` from the raw save before the first write; a save with no `t` returns unknown; clock skew returns unknown.
- `src/quests/sceneHandover.test.ts` (existing): the giver-trigger play call and `startContinuation` pass the setup only for the first, and only once.
- `src/optionsRegistry.test.ts` (existing): the new toggle registers, defaults on, and persists per device (not in `GTA_SAVE_KEYS`; `src/saveIO.test.ts` already pins that list).
- `src/quests/storyMarks.test.ts` or a new `src/quests/previously.coverage.test.ts`: every story row with an intro scene has a `previouslyOf` line, so the 72 h line never comes up empty for the main story.

## 6. Implementation tasks to queue (after this plan; Haiku workers, cut by file ownership)

Fix the interface first (the lead writes the types and a stub, then launches the rest in parallel):

```
type SetupLevel = 'none' | 'place+who' | 'place+who+recap';
interface ReturnSetupInput { gapMs: number | null; questsDoneThisSession: number; shownThisSession: boolean; optionOn: boolean; role: 'intro' | 'arrival' | 'outro' | 'continuation' | 'other' }
decideSetup(input): SetupLevel
buildSetupPrelude(script, level, ctx): Step[]   // at most 1 cam + 1 caption step, <= 3.5 s
```

| Task | Owns | What |
|---|---|---|
| W4-10a core | `src/cutscene/returnSetup.ts` and its two tests | `decideSetup`, the constants, `buildSetupPrelude`, the derived place and who, the session flag |
| W4-10b director | `src/cutscene/director.ts`, `script.ts` (the optional `setup` field), `returnSetup.timeline.test.ts` | prepend the prelude, one-tap `skipSetup`, reduced motion |
| W4-10c wiring | `src/app.ts` (capture the gap in the position block), `src/quests/quests.ts` (the two intro play sites, the done counter), `src/positionSave.ts` (`readSessionGap`), `src/optionsRegistry.ts` consumer, the tests of those | the rule's inputs and the option |
| W4-10d tier-1 content | the 15 scene files of tier 1 (one `setup` literal each) | hand-authored place, who and shot for the 15 scenes above |
| W4-10e tier-2 check | read-only plus fixes to the derived place for the 23 tier-2 scenes | list the ones whose derived place is wrong; author only those |
| W4-10f docs | `docs/design/gnome-theft-auto/direction/bible.md`, `AGENT_INDEX.md` | the rule and the `setup` field |

Order: the lead writes the interface, then W4-10a, W4-10b and W4-10c run in parallel (disjoint files), then W4-10d and W4-10e, then W4-10f. End-of-epic checks: `npm run build -w games/gnome-theft-auto`, `npm test -w games/gnome-theft-auto`, `bash tools/smoke.sh`, and a phone-viewport (390x844) check that the two lines fit and the tap target is the whole screen.

## 7. Risks

- Place proxy: the audit takes the first actor's position, so a few tier-1 places are wrong (for example a scene that opens indoors off-site). That is why tier 1 is authored by hand.
- `t` only moves when the player moves. A player who sits in a menu for hours then plays on is in the same session, so nothing shows; that is the right answer, but the first write after a long idle is not a "return".
- Cloud saves: a player who plays on a phone last night and a desktop today has the phone's `t` (newer wins), so the gap is measured correctly.
- Dev starts and the quest-sim must not trigger it. Both go through `devStart` and `startParams`, which the capture block already checks.
