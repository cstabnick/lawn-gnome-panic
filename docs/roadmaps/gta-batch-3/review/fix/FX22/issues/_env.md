## Environment (shared by every FX22 issue)

- Worktree: `C:\Users\cpsai\cstabnick\lawn-gnome-panic\.claude\worktrees\agent-acf2ccdfcc9401cf2` (Git Bash). Work only
  inside it; the game is `games/gnome-theft-auto`, and source paths below are under `games/gnome-theft-auto/src/`.
  If node is missing: `export PATH="/c/Program Files/nodejs:$PATH"`.
- Other writers edit other rows of the same story at the same time. Edit ONLY the files your issue owns. Never run
  `git commit`, `git stash`, `git checkout` or `npm run build` (vite build writes dist/); never start or stop a dev server.
- Keep LF line endings (a file already stored CRLF stays CRLF). Edit with exact replacements, never rewrite a whole file.
- Files the lead owns (do NOT edit; put what you need from them in your report): `cutscene/cast.ts`,
  `quests/unlocks.ts`, `quests/comms.test.ts`, `quests/story/previously.ts`, `cutscene/pacing.test.ts`,
  `cutscene/pacing.ts`, `cutscene/director.ts`, `cutscene/script.ts`, `stageSets.ts`, `config.ts`, `docs/lore/**`.

### What is already built (use it)

- `cutscene/cast.ts`: Cam's preset (`'turncoat cam'`) is now the bible's look (olive cap, Side-Valve apron, no beard).
  `CAM_VEST_LOOK` (exported from `cutscene/cast.ts`) is Cam in the HOA's beige valet vest: use it as the actor's `look`
  ONLY in #21's Patio Gate scene and in every scene from #35 on. Delete any other inline Cam look override (e.g.
  `TURNCOAT_LOOK` in ch1.ts) so the preset shows.
- FX21: every quest has a journal "previously" line (`quests/story/previously.ts`, lead-owned) and a reward chip on the
  comms card and the journal built from `rewardAcorns`. So the briefing no longer needs to say the fee or the recap.
- FX07: before #15 (`ch1-founders-boot`) the court and skate blocks are "the condemned blocks" and the park is
  "Gnorwin Park". No text a player can see before #15 may say "Founders' Green" (`quests/foundersGreenNames.test.ts`).
- FX05 (scene craft): `SceneScript.weather` (default clear for story scenes; rain only if the scene's direction asks),
  `keyLights: [{ at: '<prop/actor id>' | [x,y,z], color?, intensity?, range?, from?, until?, flicker? }]` (a warm
  practical light on a lamp, lantern or fire prop), `faceFill` (on by default at `sky: 'night'`/`'golden'`),
  `hideWorld: string[]`. The GR6 key-frame check (`cutscene/pacing.ts keyFrameFaults`): on a close line or an intro
  card the speaker is seen within 60 deg of their facing, the camera looks down at most 40 deg, nobody stands between
  camera and face. Fix by moving the camera (`shot(who, size, { toward, side, height })`, `coverage(a, b, side, angle)`
  in `cutscene/direct.ts`), turning the speaker (`{ do: 'face', who, at }`), or moving actors apart.

### The rules every line follows (decisions of the editorial review; final)

- **Voice:** `docs/design/gnome-theft-auto/direction/bible.md` , the character bible `docs/design/gnome-theft-auto/characters.md`, the outline `story-outline.md` and the direction notes `direction/batch-3-notes.md` (ladders, the context rule). Comms lines are at most
  16 words, one place name per call. Keep each character's existing voice; rewrites ADD or change a clause, they do not
  replace a scene (GR10). Keep the jokes, the HOA as the butt of them, the gentle Flock, the kind moles.
- **GR4, no spoken "Previously":** no line starts with "Previously" (or uses it as a label). The journal shows the recap
  now. Step 0 opens with an in-voice clause ONLY where the player needs the context ("Last time you brought my raft
  home. The chart says..."), and the clause may only refer to things the speaker could know and to main-story scenes the
  player cannot have skipped (never a side quest).
- **GR5, fees shown, not said:** no spoken Acorn amount in a briefing or call, EXCEPT where money is the story: #2 (the
  loan), #3 (the Don's debt), #11 (Brenda's toll), #16 (clearing the Kiln-Debt), #21 ("for your time"). Elsewhere cut the
  line or turn it into a favour ("Granny would say pie." on its own). Sincere and crisis rows (#26, #31, #34, #35) never
  name money.
- **D57, "Okay, hear me out":** exactly one in act I (Pip, #15 p1, the plan) and one in act II (#22's, in one place only).
  Everywhere else replace it with Pip's other tic: a second sentence that undoes the first ("I have never heard of west.
  I have been west. Once.").
- **D25:** "Tuesday" is only the betrayal code (#34, #35) and the prologue's "Must be Tuesday". Other rows use other days.
- **GR7, variety:** no row has more than two passenger legs; no more than two consecutive main rows whose main
  objective is a passenger run. Fixes reuse existing objective kinds only (`checkpoints`, `convoy-ambush`,
  `steal-deliver`, `chase-follow`, `race`, `visit`, `inspect`, `probe`, `crack`, `passenger`) — see `quests/types.ts`.
- **G10#30, formatting:** passenger banter is quoted, `'Cam: "Entry fee was six weeks of tips."'`; the currency is
  capitalised "Acorns" wherever it is still written.
- **GR2:** "the condemned blocks" / "Gnorwin Park" before #15; "Founders' Green" only from #16 on.
- **Lore:** before writing a new name or fact, `npm run lore -- find <word>` (repo root) and follow `docs/lore/canon.md`.
  If you change a lore fact (a count, who knew what), do not edit `docs/lore/`: say it in your report, the lead writes
  the ruling.
- An objective change must keep the quest playable by the quest sim (it plays every story quest headless).

### Checks you run

```
cd games/gnome-theft-auto
npx tsc --noEmit
npx vitest run src/quests src/cutscene src/briefing
CUTSCENE_REPORT=1 npx vitest run src/cutscene/pacing.test.ts   # read "Key frames" for YOUR scenes
# only if you changed objectives of a quest (one at a time; slow; if it times out, rerun it alone):
npx vitest run --config vitest.sim.config.ts src/questSim/story.sim.test.ts -t "<quest id>"
```
`quests/comms.test.ts` has two allow-lists (`PREVIOUSLY_ALLOW`, `FEE_ALLOW`) that assert equality: when you fix a row
it starts failing with "expected [...] to equal [...]" listing your row as no longer an offender. That failure is
expected; the lead updates the lists. Any OTHER test failure in your files is yours to fix. Check each command's exit
status, not only its last lines.

### Looking at your scenes (do it for every scene you restage)

A dev server runs at `http://localhost:5522/` (shared; a reload from another worker's edit is retried).
- Scene frames at scene-clock seconds (run from the worktree root):
  `node C:/Users/cpsai/AppData/Local/Temp/claude/5c6e1ad7636bf755/491bbd90-be40-460d-b246-8599e60336ab/scratchpad/FX22/scene-shots.mjs http://localhost:5522/ docs/roadmaps/gta-batch-3/review/shots/FX22/<issue> <scene-id> 4,12.5,20 [--size 390x844]`
  (each PNG is `<scene-id>-<t>.png`; find line times in the report or by reading the scene).
- Open each PNG with the Read tool and judge it as an editor would: is the speaker's face readable, lit, not blocked;
  does the key frame say what the scene is about; would it read on a 390 px phone? Iterate until it does.

### Report (your final message, at most 20 lines)

Files changed; per finding ID what you changed (quote the key new lines); scenes restaged and the PNGs you judged;
check results (with exit status); what you need from the lead (previously.ts lines, lore facts, cast, unlocks); anything
you could not fix and why.
