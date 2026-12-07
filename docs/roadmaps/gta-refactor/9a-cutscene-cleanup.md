# Issue 9A: cutscene shared looks, combine props, dead code

Epic: 9 Cutscenes. Depends on: none.

## Environment
Repo root `C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\anhinga`, game `games/gnome-theft-auto` (all paths below are relative to `games/gnome-theft-auto/src/` unless they start with docs/ or tools/). In Git Bash, if `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`. Other workers edit other files of the same game at the same time: touch ONLY the files this issue names. Do NOT commit, push or open a PR. Do NOT run the full test suite (7+ minutes); run only the commands under "Done when". Behaviour must not change: this is a refactor.

## Goal
Remove duplicated helpers and dead code in `cutscene/` without changing any scene.

## Read first
- `cutscene/scenes/` (find the duplicates with grep: `grep -rn "const towards\|function towards" cutscene/scenes`, `grep -rln "HOA_LOOK" cutscene/scenes`)
- `cutscene/scenes/story/m70.ts` and `m70a.ts` (both define `combineProp` and `deckProps`)
- `cutscene/direct.ts` and its test

## Change
1. New `cutscene/scenes/looks.ts`: export `towards` and `HOA_LOOK` (and `FLOCK_LOOK` plus the guard looks if the same definition is repeated in 2+ files). Replace each local copy with an import ONLY when the body is byte-identical after whitespace; if one differs, leave it local with a `// local on purpose: <how>` comment.
2. New `cutscene/scenes/story/combineProps.ts`: move `combineProp` and `deckProps` out of `m70.ts`; `m70.ts`, `m70a.ts` (and any other file defining the same pair, check with grep) import it.
3. Dead code: in `cutscene/direct.ts` delete `seedOf`, `pickAngle`, `varied`, `vary` and their tests ONLY IF `grep -rn "<name>" . --include=*.ts` shows no caller outside `direct.ts` and `direct.test.ts`. Do NOT touch the scene ids `exit-lab`, `gun-lab`, `intro-demo`.
4. Do NOT merge or rename m64/m64a/m70/m70a and do not convert anything to JSON.

## Done when
- `npx tsc --noEmit -p . 2>&1 | grep -E "^src/cutscene"` prints nothing.
- `npx vitest run src/cutscene` passes.
- Report which helpers were replaced and which stayed local.

## Out of scope
Anything outside `cutscene/`. `cutscene/scenes/**` files are allowed only for the import swaps above.
