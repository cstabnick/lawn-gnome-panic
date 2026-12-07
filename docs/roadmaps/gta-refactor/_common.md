# Rules for every gta-refactor issue (epics 5 to 10, second half)

Plan: `docs/roadmaps/gta-refactor-review.md` (read the section for your epic). Game: `games/gnome-theft-auto`; paths
below are relative to `games/gnome-theft-auto/src/` unless they start with `docs/`.

## Environment
- Repo root `C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\anhinga`. Git Bash: `export PATH="/c/Program Files/nodejs:$PATH"`.
- Run commands from `games/gnome-theft-auto`.
- **Other workers edit other files of the same game at the same time.** Touch ONLY the files your issue names (and new
  files you create in the folder it names). If `tsc` reports errors in files you do not own, they are someone else's
  work in progress: ignore them (re-run once after a minute if unsure). Never "fix" a file you do not own.
- Do NOT commit, push, stash, checkout or reset. Do NOT run the full test suite (7+ minutes). Do NOT touch `app.ts`,
  `sizeBudget.allowlist.ts`, `AGENT_INDEX.md`, or any golden/snapshot file. Do not run `vitest -u`.

## How to split (behaviour-preserving refactor)
- **Move, do not rewrite.** Function bodies move verbatim. The only edits allowed in a moved body: a closure variable
  becomes a field of a state object (`count` -> `s.count`), a captured dependency becomes a parameter or a field of a
  deps object, and imports. No renames of public API, no reordering of statements, no "while I'm here" cleanups, no
  changed constants, no changed RNG draws (same calls in the same order).
- **Closure state** that several moved functions share goes into ONE plain state object created inside the original
  factory (e.g. `const s: TrafficState = { ... }`), typed by an exported interface in the new file. The factory keeps
  its signature and its returned object; it calls the moved functions with `s` (and a deps object if needed).
- The original file keeps every export it had (re-export moved ones: `export { x } from './x'`) so importers and tests
  do not change. Do not edit importers.
- New files: at most 600 lines each (split further if needed). One header comment line saying what the file is and
  "moved verbatim from <file> (epic N)".
- No barrels (`index.ts` that only re-exports) unless the issue asks.
- If a part cannot be moved without changing behaviour (a closure that reassigns a variable read by code that stays,
  a `this`, an order dependency), leave it where it is and say so in your report. Do not force it.

## Done when (every issue, plus the issue's own list)
- `npx tsc --noEmit -p .` shows no error in files you own or created.
- The tests the issue names pass: `npx vitest run <paths> --testTimeout=60000`.
- Report: files created (with line counts), the line count of the original file before and after, anything left in
  place and why, and anything that looked like a behaviour risk.
