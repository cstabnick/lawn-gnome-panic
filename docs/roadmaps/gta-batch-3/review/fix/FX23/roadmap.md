# FX23 roadmap: story act III (rows 36-53)

Brief: [../FX23-story-act-3.md](../FX23-story-act-3.md). Findings: [../../G11-story-3.md](../../G11-story-3.md).
Decisions: [../../decisions.md](../../decisions.md) (GR4, GR5, GR6, GR7, GR9, GR10, D25, D45, D46, D47, D50, D53, D54, D57).

## Goal

Act III keeps its crew (D47), its logic and its voices (GR4 voice pass), gives its set pieces stakes and a finish
(D53, D54), and stops repeating its tics (D25). This is writing and directing work: the issues are cut by **story row
ownership**, so each writer owns a run of rows (quest file, stage file, scene file) and plays the voice pass across it.

## Shape

| Epic | Issues | Done when |
|---|---|---|
| 1. Writing pass (rows) + world wiring | W1 36-39, W2 40-44, W3 45-46 (Opus), W4 47-50, W5 51-53 (Opus), W6 world/wiring | build + `npm test -w games/gnome-theft-auto` + quest-sim story suite and fuzzer for rows 36-53 + cutscene-report (no act III close-shot fault) |

At most 4 workers at once (account limits): W1-W4 first, W5 and W6 as slots free. No dependency between issues: the
crew calls "after part N" are written into the **next row's step-0 brief**, so each lands in the file of the writer
who owns that row (Tansy after #41 -> W2's #42; Pip after #44 -> W3's #45; Pip after #46 -> W4's #47; Tansy after #50 ->
W5's #51).

The lead owns `quests/comms.test.ts` (the FX21 allow-lists), `docs/lore/rulings.md`, `result.md` and the screenshot
pass.

## Lead decisions recorded here

- **G11#6 disguises:** wearing them *in play* needs a quest-side hook that calls the gnome's `setEquipmentOverride`
  per objective; no such hook exists and it would live in `quests/quests.ts`/`app.ts` (outside FX23's files, and a new
  mechanism under GR9). Taken: the finding's own fallback, "Where a quest has no stealth, reword it so it doesn't
  promise one": objective and doneText wording stop claiming the player is wearing a disguise in play; the scenes keep
  dressing them. The in-play wear is carried over.
- **G11#7 lodge:** `registerHome` lives in campus/windFarm-style files outside FX23's scope; reworded to "a bunk
  whenever you pass". The part markers relabel as each part is done (storyMarks, W6).
- **G11#21 two missing outline side quests:** not built (new content outside the fix round's scope, GR9); deferral
  recorded in result.md.
- **"Mind the ..."** (G11#11) goes to Thermos Theo in act III; every other act III speaker loses it.
- **D54 timer:** `inspect` has no timer; `checkpoints` has `seconds` (a timeout puts the run back to checkpoint 0, the
  checkpoint auto-retry the decision asks for). #50's timed beat is an on-foot checkpoint slip round Chicory's lantern
  beat with `seconds`, then the photograph.
- **D53 flight:** `checkpoints` with `vehicle: { kind: 'plane', ... }`, `requireVehicle: 'plane'` and `height` on the
  air gate (the m56 shape). Fallback (scene ride) only if the quest sim cannot fly it.

## Common rules (pasted into every writer issue)

~~~~text
COMMON RULES FOR FX23 WRITERS

Environment
- Worktree: C:\Users\cpsai\cstabnick\lawn-gnome-panic\.claude\worktrees\agent-a1e02f621b8e9b4fd (branch fix/FX23).
  Game: games/gnome-theft-auto. Git Bash; if node is missing: export PATH="/c/Program Files/nodejs:$PATH".
- Other writers edit OTHER story rows of the same game at the same time. Edit only the files your issue lists.
  Never commit, never start a dev server (the lead shoots screenshots), keep LF line endings (no whole-file rewrites
  of line endings).
- The machine is loaded: run targeted tests, not the full suite; if a test times out, rerun that file alone, and
  read the command's own exit status.

Read first (all of them, briefly)
- docs/roadmaps/gta-batch-3/review/G11-story-3.md: the full text of every finding your issue names.
- docs/roadmaps/gta-batch-3/review/decisions.md: GR4, GR5, GR6, GR7, GR10, D25, D45, D46, D47, D50, D53, D54, D57.
- docs/design/gnome-theft-auto/characters.md: the voice of every character you write for.
- games/gnome-theft-auto/src/quests/story/kit.ts (brief/call), src/quests/types.ts (objective kinds),
  src/cutscene/script.ts and src/cutscene/direct.ts (scene steps, shot helpers), and your rows' files.
- docs/design/gnome-theft-auto/direction/scenes/<scene-id>.md for each scene you change (update a note if you change
  the scene's beats).

Rules for every line you touch
- GR4 / D45: no character ever says "Previously" as a label (not in comms, not in scenes). Rewrite each step-0 opener
  as an in-voice clause, only where the player needs context, and only referring to things the speaker could know.
  The journal already has a narrator "previously" line (quests/story/previously.ts, owned by FX21: do not edit it).
- GR5 / D46: no spoken fee ("four hundred fifty acorns", "Seven hundred and fifty") in act III. The reward chip shows
  it. Keep money in a line only where money is the speaker's trait or the story: Sal, Samphire, Chanterelle's fines,
  and Betony's "as I was saying" (keep the trait, drop the number). Row 52 is a crisis row: no fee in any form. The
  test regex is /\b(\d[\d,]*|one|two|...|hundred|thousand)\b[^.!?]{0,20}\bacorns?\b/i.
- Comms lines: at most 16 words, a known speaker key (quests/comms.ts speaker table).
- Voice pass (G11#10): contractions where people would use them (aim for well over 10% of lines; acts I-II use 11%,
  act III used 4%). Pip: fast, run-on, exclamation marks, a second sentence that undoes the first ("I'm not scared
  of ants! I'm a bit scared of ants."). Driftwood: sea-words for land. Lugnut Lulu: laughs first. Thrift: gruff
  ("They're no trouble, the little ones"); "my dear" belongs to Peony only. Vesper: the ONLY one with perfect grammar
  and no contractions.
- D25 (G11#11/#12/#30): at most one signature tic per scene per character; no bible sample line used verbatim more
  than once in the whole game (grep the game's src for it); write new lines in the same voice. "Mind the ..." is
  Thermos Theo's alone in act III: cut it from every other speaker. "Eleven" only in Chanterelle's fines and Tansy's
  "eleven days"; change the rest (nine years, a week late, ...). "So it is stood": at most twice per scene.
- D57: "Okay, hear me out" appears in act III exactly once: Pip, in #46 (the ramp). Anywhere else in act III, replace
  it with Pip's self-undoing second sentence.
- GR10 keep list: rewrites add a clause, they do not replace a scene. Keep the sincere beats the editor praised
  (Driftwood at the edge #43, Basil's hand on the mole #48, Chicory lifting the napkin #50, Tansy's reunion #39,
  Vesper's "A straight line goes round nothing. Not greens. Not hedges. Not vines."), the gentle Flock, the kind
  moles, the HOA as the butt of the jokes.
- GR6: story scenes keep their pinned weather; night/dusk close-ups keep a warm key light. FX05 already lit act III's
  key frames (#39, #44, #46, #50, #52) and re-blocked m52: keep that light, weather and blocking.
- Close shots: the cutscene report flags close lines where the speaker shows the back of the head (face-hidden: the
  camera more than 60 deg off the speaker's facing) or where another actor blocks the face (speaker-blocked). Fix the
  faults your issue lists: turn the speaker (`{ do: 'face', ... }` or the actor's start yaw), or move the camera to the
  speaker's front side (`shot(who, 'mcu', { toward, side })`, `coverage(...)`). Keep scene lengths inside their aim.
- Lore (GR1): before naming anything new, `npm run lore -- find <word>` (repo root). Do NOT edit docs/lore/rulings.md:
  if your change alters a lore fact, write the ruling text in your final reply and the lead appends it.
- Quest objectives: reuse existing kinds only (GR7). Each quest id keeps its `plans` entry ({ suite: 'story', expect:
  'pass' }).
- Do not edit: quests/comms.test.ts (the lead removes your rows from its allow-lists: its "Previously" and "fee"
  equality tests WILL fail while rows are being fixed; that failure is expected, report it), quests/story/previously.ts,
  quests/story/rewards.ts, quests/quests.ts, app.ts, other rows' files.

Checks (from games/gnome-theft-auto)
- npx tsc --noEmit -p .
- npx vitest run src/quests src/cutscene   (all must pass except the two allow-list equalities in comms.test.ts; list
  the offender ids it prints for your rows, there should be none left of yours)
- npm run cutscene-report > <your scratch file>; grep your scene ids: no face-hidden / speaker-blocked fault left in
  your scenes, every scene inside its aim.
- If you changed any objective: npm run quest-sim -- --quest <ids> --out <a folder of your own under the system temp>
  passes, and npm run quest-fuzz -- --quest <ids> --per-quest 2 --out <own folder> shows no new failure.

Final reply (at most 25 lines): files changed; per finding ID fixed / partly / not done (why); crew-call lines added;
any lore ruling text for the lead; check results with exit status; anything for the lead to shoot.
~~~~

## Issues

### W1: rows 36-39 (Sonnet)

~~~~text
Epic: FX23.1 Writing pass. Depends on: none.
Paste of the COMMON RULES block above, then:

Goal: rows 36-39 (Kiln-Resin Ice, Snowdrop Slope, Pail Pond, Couch Surfing) pass the act III voice pass and carry the
crew's split and Tansy's one break.

Files you own: games/gnome-theft-auto/src/quests/story/36-kiln-resin-ice.ts, 37-snowdrop-slope.ts, 38-pail-pond.ts,
39-couch-surfing.ts; src/quests/stages/story/s36..s39-*.ts; src/cutscene/scenes/story/ch3b.ts (the Kiln-Resin intro and
outro: only those scenes), m36-kiln-resin-ice.ts, m37-snowdrop-slope.ts, m38-pail-pond.ts, m39-couch-surfing.ts; their
direction notes.

Findings: G11#1 (the m39 outro split: make it concrete who takes what: Tansy works the culvert and the HOA radio net,
Pip scouts Hedgeworth from the couch, the player takes the far edges; one or two lines, not a speech), G11#32 / D47
(Tansy's ONE raised-voice beat in act III, in the #39 culvert right after the hug: "They chained my bay. MY bay." or
close; the rest of the act she stays level), G11#6 (#39 objective 0: the plain cap is worn in the scene only; reword
the objective so it does not promise an in-play disguise), G11#7 (#37 outro and doneText: no save point or wardrobe
exists; say "a bunk whenever you pass" or similar), G11#8, G11#9, G11#10, G11#11, G11#12 (m39 outro "Eleven days" is
Tansy's: keep it; change any other eleven), G11#23 (#37 comms step 2: give Gentian's gate call to Pip, e.g. "A lady at
the lodge door is waving a flag at us!"), G11#28 (m37 outro becomes night with a lit stove and its warm key light, the
bunk room per the outline; the m38 intro becomes a morning, sky 'golden'), D57 (no "Okay, hear me out" in these rows).

Close-shot faults to fix (cutscene report): kiln-resin-intro: loam back of head at t=1.2, 5.3 (intro card), 9.3, 37.0;
kiln-resin-outro: player at 14.5, 31.4; m37-snowdrop-slope-intro: theo x6 (1.4 .. 34.8); m37-snowdrop-slope-mid:
player at 17.9; m38-pail-pond-intro: gentian x6; m38-pail-pond-outro: pip x4. The m39 intro ran short (26.8 s): one
added beat (the split, or Pip) may bring it into its aim.

Comms test ids of your rows that FX21 allow-listed: m37-snowdrop-slope, m38-pail-pond, m39-couch-surfing (Previously).
~~~~

### W2: rows 40-44 (Sonnet)

~~~~text
Epic: FX23.1 Writing pass. Depends on: none.
Paste of the COMMON RULES block above, then:

Goal: rows 40-44 (Capwood Run, Pinwheel Ridge, Rutbottom Impound, Saltbucket Boardwalk, Bathtub Queen) pass the voice
pass, the crew is heard after the power part is cut, and #44's run home becomes a real chase.

Files you own: src/quests/story/40-the-capwood-run.ts .. 44-the-bathtub-queen.ts; src/quests/stages/story/s40..s44;
src/cutscene/scenes/story/m40..m44 scene files; their direction notes.

Findings:
- G11#1 / D47: Tansy's call after the power part is cut opens #42's step-0 brief (two short lines from 'tansy' before
  the existing speakers), e.g. "Power. One down. Pip's been sleeping in your bath." plus what SHE did with her share of
  the split (she works the culvert and the HOA radio net: one thing she heard or did there that matters to #42).
- G11#19 / D50: #44's run home (objective 2, a gravy-boat checkpoints run) becomes a pursuit by an HOA gunboat using
  the boat chasers that already exist (look at how `hoa`/`hoaSteps` and water heat spawn boat chasers in quests.ts /
  the heat code; quest-scoped settings in the quest def only), or, as D50's fallback, a `seconds` timer on that
  checkpoints objective. Say which in your reply. The comms for that step say what's behind them.
- G11#24: Lulu (m40 intro): "Your friend Cam signed one. Stared at my plate all night first." Clary (#42 comms 0):
  "East, past the university."
- G11#25: #43 brief: "Friend, I made it to the edge." (keep the scene).
- G11#26: #41: "The cable at Old Spin, second on the ridge."; add "One cable on three, and the governor stops all ten."
  (the counts in the intro/outro and objectives agree).
- G11#29: m43 outro: cut the player's "And tomorrow?" and let Driftwood carry it.
- G11#8, #9, #10 (Driftwood's sea-words for land in #43/#44; Lulu laughs first), #11 (Ragwort "Naturally" at most
  once per scene, "Mind the mood/clipboards" cut; Clary "Go on, then" and "The berm remembers" at most once each in the
  game), #12 (Old Spin "nine years", the m40 outro eleven, the CABLE_CUT note).
- Orchestrator note (after FX14): the Impound now stands round the m42 quest car spawn (x 1010..1032, z -616..-600).
  Move the s42 stage's impound marks/description there (it still says 1013..1029, -680..-690), and tape the quest car
  the player drives out, the way FX14 taped the pit lowriders (read src/rutbottom/impound.ts and
  docs/roadmaps/gta-batch-3/review/fix/FX14/result.md; use the quest def's own fields or the stage file, do not edit
  rutbottom/ files). If taping the live quest car needs code outside your files, say so and skip it.

Comms test ids of your rows that FX21 allow-listed: m40-the-capwood-run, m43-saltbucket-boardwalk,
m44-the-bathtub-queen (Previously).
~~~~

### W3: rows 45-46 (Opus: the extended #46)

~~~~text
Epic: FX23.1 Writing pass. Depends on: none.
Paste of the COMMON RULES block above, then:

Goal: Rootwell Admissions and Starfall at the Anthill (the act's extended set piece, parts p1, p2, p3 and final) pass
the voice pass, keep Pip with a reason to be there, and end in the air.

Files you own: src/quests/story/45-rootwell-admissions.ts, 46-starfall-at-the-anthill.ts; src/quests/stages/story/
s45-*.ts, s46-*.ts; src/cutscene/scenes/story/m45-rootwell-admissions.ts, m46-starfall-at-the-anthill.ts; their
direction notes.

Findings:
- G11#1 / D47: Pip's call after #44 (the sea part) opens #45's step-0 brief: two short 'pip' lines saying what he did
  with his share of the split (he scouts Hedgeworth from the couch). G11#31 / #1b: a two-line Pip-and-player beat in
  the #46 p2 intro saying why Pip is at Rootwell ("Tansy sent me on the Snail-Coach. She said you'd forget the
  sugar.").
- D57: Pip's one act III "Okay, hear me out", in #46, for the ramp plan.
- G11#14 / D53: the final part ends in the air: a `checkpoints` objective with `vehicle: { kind: 'plane', at: [x, z,
  yaw] }` on Rootwell Field, `requireVehicle: 'plane'`, and one air gate over the open Anthill dome with `height`
  (copy the m56 shape in src/quests/story/56-mortar-for-a-mower.ts; read campus types for the field and dome
  positions); Wally on the radio (comms 'wally' on that step). The outro gets the beat "Where to, kid?" / "The lodge.".
  Run the quest sim on every part you change; if the bot cannot fly the gate reliably, take D53's fallback (Wally flies,
  the player rides over the Anthill in a scene) and say so.
- G11#13: #45 intro: "Rootwell no longer lets me near the observatory. The Dean signs the keys." (Betony keeps her
  rooms and gown; the Anthill is what she is barred from).
- G11#19 / D50: #45's "cross the quad with your cap down" becomes a short on-foot `checkpoints` route out of the Dean's
  line of sight (like #46 p1's shape), so #45 is not four visits in a row.
- G11#6: the faculty gown (#46 p1) is worn in the scene; reword objective text so it does not promise an in-play
  disguise. G11#7: #45 doneText's "student badge" promises an item that does not exist: reword it to something
  cosmetic that is true.
- G11#8 (both #46 step-0 openers), #9 (Betony keeps "as I was saying", no number), #10, #11 (#45/#46 reused bible
  lines), #12 (the #46 bulletin's eleven).

Close-shot fault: m45-rootwell-admissions-mid player at t=28.0 ("Be a chair."). The m46 final outro had only 3 lines
(24.8 s): the new beat should give it a proper close.

Comms test ids of your rows that FX21 allow-listed: m45-rootwell-admissions, m46-starfall-at-the-anthill,
m46-starfall-at-the-anthill-p1 (Previously).
~~~~

### W4: rows 47-50 (Sonnet)

~~~~text
Epic: FX23.1 Writing pass. Depends on: none.
Paste of the COMMON RULES block above, then:

Goal: Hedgeworth Links, The Groundskeeper's Secret, Loamdeep and Trellisdown Tasting pass the voice pass, the
continuity slips are mended, and the #50 heist has one real constraint.

Files you own: src/quests/story/47-hedgeworth-links.ts .. 50-trellisdown-tasting.ts; src/quests/stages/story/s47..s50;
src/cutscene/scenes/story/m47..m50 scene files; their direction notes; docs/lore/entries/apocrypha/nubbin.md (and any
act III lore entry these rows need); docs/design/gnome-theft-auto/characters.md (Vesper arc III wording only) and
docs/design/gnome-theft-auto/story-outline.md (row 50 wording only).

Findings:
- G11#1 / D47: Pip's call after #46 (guidance taken) opens #47's step-0 brief: two short 'pip' lines saying what he
  did with his share (he scouted Hedgeworth from the couch: one useful thing he saw).
- G11#2: m50 MID: Vesper's look is a recognition, not a first meeting (he met the player at the diner #20 and the
  penthouse #21): his single soft line "The gnome who would not take a penthouse." then the Countess's "Vesper. You are
  staring at the help." Update the scene header, the outline row 50 and characters.md ("first shared frame since the
  diner").
- G11#3: Nubbin's history: the ninth-green family are Nubbin's cousins (the Sifts' Hedgeworth branch); Nubbin comes up
  in the #48 mid to speak for them ("If you please, sir. It was my cousin Pim, and I am very sorry about your ball."),
  bowing to the player first ("Most kind, again."). Fix m48 mid/outro, m49 intro, and nubbin.md; give the lead the
  ruling text.
- G11#4: #48 moves the mole family to Thrift's shed; keep that (W5 adds the line in #52 that they went home).
- G11#5: the #50 outro caption (or #50's last call) says what the ledger photo will do in act IV (it pays off in #65
  "The Countess Relents").
- G11#15 / D54: #50 gets one real constraint: a timed beat while Chicory's lantern circles, as an on-foot
  `checkpoints` objective with `seconds` (a timeout puts the run back to checkpoint 0: that is the retry), ending at a
  guarded side table under the terrace awning, then the photograph (`inspect`). Move the ledger from the public
  forecourt lectern to that side table (stage file / InspectPoint prop). Keep it light. Run the quest sim and fuzzer
  on #50.
- G11#6: the waiter outfit is worn in the scene only; reword objective/doneText so nothing promises an in-play
  disguise.
- G11#22 (half): m49 outro gets the line that the Burrowfolk will trade topside: "Roots for the market, now we're
  asked." (W13's root stall on Bodega's street).
- G11#24: Peony's #47 brief: "Vesper's letter says her deck will be tried here." (not "your radio").
- G11#27: m50 intro: Juniper dials: the pencil stops, she picks up the receiver: "It's Vance. You sound underground.
  Good."
- G11#29: m47 intro: the player stops arguing in full sentences; give "every lawn" to Peony as the thing she refuses
  to hear.
- G11#8, #9, #10 (Thrift gruff, "my dear" only Peony's), #11, #12 (m49 Nubbin "a week late").

Close-shot faults: m47-hedgeworth-links-intro player 41.3, peony 44.1 ("do mind the mortgage": that line also loses
"mind"); m48 intro thrift 1.2, 4.6; m48 mid basil 13.3; m48 outro nubbin blocked by basil 2.2, basil 6.3; m49 intro
nubbin 1.0, 28.1. The m50 intro ran short (26.4 s).

Comms test ids of your rows that FX21 allow-listed: m48-the-groundskeepers-secret, m49-loamdeep,
m50-trellisdown-tasting (Previously).
~~~~

### W5: rows 51-53 (Opus: the extended #52)

~~~~text
Epic: FX23.1 Writing pass. Depends on: none.
Paste of the COMMON RULES block above, then:

Goal: The Flock Stands, The Test Cut (extended: p1, p2, p3, final) and the act's closer (row 53, ch3-tundra-drift-run)
pass the voice pass, the four-parts logic holds at the turn, and the closer is not thin.

Files you own: src/quests/story/51-the-flock-stands.ts, 52-the-test-cut.ts, 53-tundra-drift-run.ts;
src/quests/stages/story/s51..s53; src/cutscene/scenes/story/m51-the-flock-stands.ts, m52-the-test-cut.ts,
m53-tundra-drift-run.ts, ch3c.ts (the tundra scenes); their direction notes. FX05's light, weather and m52 re-block stay.

Findings:
- G11#1 / D47: Tansy's call after #50 (money on film) opens #51's step-0 brief: two short 'tansy' lines on what she did
  with her share (the HOA radio net: she heard the gala, or the test, on it). Pip and Tansy stay present through
  #52-#53 as built.
- G11#4: #52 p2: one line, Thrift: "They went home to the green when Basil made his peace." (#48 moved the moles to
  his shed).
- G11#5: #52 p1 mid, Vesper to the Countess: "The deck needs no ridge and no lens for one night. Little flags will
  do." (the survey flags are in the scene). Outro: "And stopped three." becomes "And cost him three."
- G11#6: the caddy bib is worn in the scene only; reword objective text accordingly.
- G11#9 / GR5: #52 is a crisis row: no fee in any form in m52-the-test-cut-p1#0, -p2#0, -p3#0 (they are allow-listed
  today).
- G11#20: row 53: retitle "The Stopping Stone" (title only; keep the quest id). Bracken says in one line what it
  stopped ("The last machine that came for the Unmowed met this, and turned round."). Loam's brief stops repeating
  news and reacts ("The whole Fells heard it, my child."). One closing beat in the tundra outro: Tansy, with her stress
  tell, "I need a coffee." G11#31: the tundra intro gets Pip's "Bracken made me carry the scarf." Check the lore
  (`npm run lore -- find "Stopping Stone"`, Bracken) and give the lead a ruling if a fact changes.
- G11#30 / D25: "So it is stood" at most twice per scene in m51 and its comms; let Brother Godwit's question and
  "Each other, Brother" carry the warmth.
- G11#8 (#51 opener), #10, #11 (Ragwort/Clary/others' reused lines in m51/m52).
- Could (orchestrator, carried from FX05): the Test Cut deck's blades do not turn in the m52 scenes. If the scene
  runner can spin a prop part (look in cutscene/script.ts for a spin/rotate step or a prop `spin` field), make them
  turn while the deck runs; otherwise leave it and say so.

Close-shot faults: tundra-outro tansy at 27.4, pip at 32.3 (both at exactly 60 deg: turn them a touch). Short scenes:
m52-p3 intro 24.8 s; tundra-outro 39.7 s against 40-80 (the coffee beat fixes it).

Comms test ids of your rows that FX21 allow-listed: m51-the-flock-stands (Previously); m52-the-test-cut-p1#0, -p2#0,
-p3#0 (fees).
~~~~

### W6: world changes, unlocks, givers and story marks (Sonnet)

~~~~text
Epic: FX23.1. Depends on: none.
Environment: as in the COMMON RULES block (worktree, toolchain, never commit, no dev server, LF endings, targeted
tests). Other writers edit the act III story rows (src/quests/story/36..53, their stages and scenes) at the same time;
do not touch those.

Goal: the world and the map say what act III did, a beat on time, and nobody stands in two places.

Files you own: src/quests/unlocks.ts (act III rows only), the Tessie giver (find it: src/quests/tessieQuest.ts /
tessieUnlock.ts, whichever defines Driftwood's Loch Moss giver), src/worldChanges/defs.ts (W11, W13, W14 rows only),
src/worldChanges/rows/mownScar.ts and the W11 row file under src/worldChanges/rows/ (only if W11's visuals must split),
src/quests/storyMarks.ts (+ storyMarks.test.ts).

Read: docs/roadmaps/gta-batch-3/review/G11-story-3.md findings 7, 21, 22 (full text); decisions.md GR1, GR2, GR9;
docs/rendering.md (flat things take a draw layer: flatLayer(material, LAYER.x) from @lawn/depth); packages/prefabs
README (props come from @lawn/prefabs buildPrefab; add no new prefab unless none fits).

Change:
- G11#21: once m43-saltbucket-boardwalk is done, Driftwood lives at the Last Tube (his hut, x 150 z 1155): hide the
  Loch Moss Driftwood / move the Tessie giver to the Last Tube for anyone who has not done Tessie yet, with a line like
  "Saw her from the sea, friend". Fix the `sq-hedgeworth-ninth-green` unlock `why` text (after m48 the moles moved to
  Thrift's shed; they go home to the green once Basil makes his peace).
- G11#22: W11 ("Tubes: they float") fires one beat late: the Last Tube opens in #43. Move the hut board part to
  after m43-saltbucket-boardwalk and keep the Bathtub Queen's flag on m44 (split the row only as far as the registry
  allows: two rows, or one row whose parts check their own quest; the world-changes tests must pass). W14: build the
  empty Standing Lady plinth at Wader's Rest (WADERS_REST in the society/places data; the Lady stands at Hedgeworth in
  #51-#52, marker -1063, 598), with the Flock members there facing it: one plinth prop and the Flock, using the same
  onOneLeg helper mownScar.ts already has. No z-fighting (flat parts take a layer; nothing shares a face).
- G11#7: the four part markers (set by m38-pail-pond: deck Hedgeworth -1060,446; guidance Rootwell 1145,-202; power
  Pinwheel Ridge 850,-1200; money Trellisdown -1140,-86) update their labels as each part is done: after
  m41-pinwheel-ridge "The power: cut", after m46-starfall-at-the-anthill "The guidance: taken", after
  m50-trellisdown-tasting "The money: on film", after m52-the-test-cut "The deck: tested (not stopped)". Do it by making
  storyMarkers() let a later row's marker at the same x,z replace the earlier label in place (keep table order), and add
  a test. Add the missing m45-rootwell-admissions marker for the Anthill (find its position in src/campus/). Move the
  m42 marker to the Impound, which now stands round x 1010..1032, z -616..-600.

Done when (from games/gnome-theft-auto): npx tsc --noEmit -p . ; npx vitest run src/quests/storyMarks.test.ts
src/quests/unlocks* src/worldChanges src/quests/tessie* pass. Report the W14 plinth's world position so the lead can
shoot it and run zfight. Final reply at most 20 lines, with any lore ruling text (e.g. the empty plinth) for the lead.
~~~~
