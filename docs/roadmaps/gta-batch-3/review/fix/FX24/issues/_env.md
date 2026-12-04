## Environment (shared by every FX24 issue)

- Worktree: `C:\Users\cpsai\cstabnick\lawn-gnome-panic\.claude\worktrees\agent-a7feecffc1bff8579` (Git Bash; branch
  `fix/FX24`). Work only inside it. The game is `games/gnome-theft-auto`; source paths below are under
  `games/gnome-theft-auto/src/` unless they start with `docs/`, `packages/` or `tools/`.
  If node is missing: `export PATH="/c/Program Files/nodejs:$PATH"`.
- Other workers edit other files of the same game at the same time. Edit ONLY the files your issue owns. Never run
  `git commit`, `git stash`, `git checkout`, `git reset` or `npm run build` (vite build writes dist/); never start or stop
  a dev server. The machine is loaded: if a whole-world test times out, rerun that one file alone, and read the test
  command's own exit status.
- Keep LF line endings (files already CRLF stay CRLF). Do not reformat whole files.
- Read `SOUL.md`, `docs/lore/canon.md` (house style) and the review decisions you need from
  `docs/roadmaps/gta-batch-3/review/decisions.md` (GR4, GR5, GR6, GR7, GR10 and the D-numbers your issue names). The
  full text of every G12 finding is in `docs/roadmaps/gta-batch-3/review/G12-story-4-lore.md`.
- **GR10 keep list:** act IV's voices are the best writing in the game: Diggs's "Effective immediately", Big Lou's
  one-word sentences, Hedda's telegrams, Yarrow's minutes, Wally's stall speed, Pip's run-ons, Tansy's clipped orders,
  the Countess's "One merely observes". The sincere beats (#61 bungalow, #66 porch, #68 roof, the jam, "...It is a nice
  hat.") never get a gag on top. Rewrites add a clause; they do not replace a scene.

### What the lead already built (use it; do not edit these files)

- `QuestDef.continues?: true` (quests/types.ts, runtime in quests/quests.ts): a part whose `prereq` part just finished
  starts itself 3 s after that part's outro and banner: its intro (`cutscene`) plays where the player stands and it
  activates. A world-stage intro leaves the player where the scene's `player: true` actor ends. Its `giver` stays as the
  fallback after a reload. Already set on `ch5-even-cut-p2`, `ch5-even-cut-p3`, `ch5-even-cut` and `m64-all-hats-p2`.
- New giver `meridian-crossing` ("Talk to Tansy", at (-14, 7) on the south kerb of the z = 0 road at the meridian, where
  row 69's outro leaves the player), defined in `quests/story/70a-even-cut.ts` `givers`; all four finale parts use it.
- `ChoiceOption.outroWhen?: { quest: string; is: 'A' | 'B'; outro: string }`: a choice-gated outro (when quest `quest`'s
  own choice picked `is`, play `outro` instead of the option's `outro`). `ChoiceOption.doneText?: string`: the completion
  toast for that ending.
- `WorldChangeDef.choiceQuest` + W19 `bulletinB` (Cam left: the broom on the bench), in worldChanges/defs.ts.
- Scenes already support (cutscene/script.ts `SceneScript`): `sky: 'noon' | 'golden' | 'night'`, `weather`,
  `keyLights` (warm practical lights on a prop/actor id), `faceFill`, `hideWorld`, `world: 'live' | 'paused'`, and
  `clearArea: { at: [x, z], r }` (the circle kept clear of ambient traffic and pedestrians while a live-world scene plays).
- `quests/story/previously.ts` (FX21) already holds every row's journal "Previously" line in the narrator's voice. You
  do not edit it.

### Story rules for every comms and scene line

- **GR4 (D45): no spoken "Previously:" label.** A comms step-0 line never starts with "Previously". Where the player
  needs the context, open with an in-voice clause the speaker could know ("Last time you brought my raft home. ...").
  Often the line can simply go: the journal shows the recap now.
- **GR5 (D46): fees shown, not said.** The reward chip on the comms card shows the acorns now. Cut every spoken acorn
  amount in your rows (or turn it into a favour: "Supper is on Granny."). Act IV has no row where money is the story;
  Betony keeps her "As I was saying" trait without a number. The finale (#70, all parts) never names money.
- Comms lines: at most 16 words each, speaker keys from `quests/comms.ts` `CALLER_NAMES`.
- `quests/comms.test.ts` has two allow-lists (`PREVIOUSLY_ALLOW`, `FEE_ALLOW`) that must equal today's offenders.
  **Do not edit `comms.test.ts`**: the lead empties your rows from them. Its two GR4/GR5 tests will fail with your rows
  "missing" from the offenders: that failure is expected and is your proof. Every other test in it must pass.
- **GR6 key frames:** on every close line (cu / mcu) and every `intro` card the speaker is seen within 60 deg of their
  facing, the camera does not look down on the head more than 40 deg, nobody stands between camera and face. Night and
  dusk scenes get a warm `keyLights` entry on their lantern/campfire/lamp. Fix faults by moving the camera
  (`cutscene/direct.ts` `shot`, `coverage`, `pushIn`, `reaction`), turning the speaker (`{ do: 'face' }`) or moving
  actors apart. The whole pacing check (shot lengths, framing, the 180-degree line) must pass for your scenes.
- Lore: names, places and facts follow `docs/lore/` (`npm run lore -- find <word>` from the repo root). If you decide a
  new fact, write it in your final report (the lead records rulings); do not edit `docs/lore/`.
- Do not edit `cutscene/pacing.test.ts` (the lead adds your scenes to `KEY_FRAME_STRICT`), `cutscene/script.ts`,
  `cutscene/director.ts`, `cutscene/pacing.ts`, `quests/quests.ts`, `quests/types.ts`, `quests/comms.test.ts`.

### Checks you run (from `games/gnome-theft-auto`)

```
npx tsc --noEmit
npx vitest run src/quests/comms.test.ts src/quests/story src/quests/stages.test.ts src/quests/continues.test.ts src/cutscene/cutscenes.test.ts src/cutscene/pacing.test.ts src/quests/foundersGreenNames.test.ts
CUTSCENE_REPORT=1 npx vitest run src/cutscene/pacing.test.ts > <your scratch file>   # read the lines for YOUR scenes: pacing faults and "Key frames"
npx vitest run --config vitest.sim.config.ts src/questSim/story.sim.test.ts -t "<regex of your quest ids>"   # the quest sim story suite
npm run quest-fuzz -- --quest <your,quest,ids> --per-quest 2 --out <your scratch dir>   # the quest fuzzer; read its fuzz.md
```
The quest sim story suite and the quest fuzzer must pass for every row you change (a fuzz run that failed before your
change too is not yours: say so, with the reason it prints). Scratch files go under
`C:/Users/cpsai/AppData/Local/Temp/claude/5c6e1ad7636bf755/491bbd90-be40-460d-b246-8599e60336ab/scratchpad/FX24/<issue>/`.

### Looking at your scenes (do it: the point is what the player sees)

A dev server runs at `http://localhost:5524/` (shared; if a page reloads because another worker saved a file, the tool
retries). From the worktree root:
`node C:/Users/cpsai/AppData/Local/Temp/claude/5c6e1ad7636bf755/491bbd90-be40-460d-b246-8599e60336ab/scratchpad/scene-shots.mjs http://localhost:5524/ docs/roadmaps/gta-batch-3/review/shots/FX24/<issue> <scene-id> 4,12.5,20 [--size 390x844]`
(times are scene seconds; each PNG is `<scene-id>-<t>.png`; find line times in the report). World spots:
`node tools/gta-shots.mjs "http://localhost:5524/" docs/roadmaps/gta-batch-3/review/shots/FX24/<issue> name:x,z,yaw`.
Open each PNG with the Read tool and judge it as an editor: readable, lit face; the key frame says what the scene is
about; it reads on a 390 px phone. Iterate. Shoot at most ~25 frames in all (the machine is shared).

### Report (your final message, at most 15 lines)

Files changed; per finding ID what you did (fixed / partly / not done and why); the screenshots you judged and what
they show; check results (tsc, vitest, report faults left in your scenes, sim, fuzz); any new lore fact you decided.
