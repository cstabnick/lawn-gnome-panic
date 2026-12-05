## Environment (pasted into every R2-FX03 issue)
- Working directory (a git worktree; use absolute paths, run every command from here):
  `C:\Users\cpsai\cstabnick\lawn-gnome-panic\.claude\worktrees\agent-a2e6b1fa1950a7058`
  Game: `games/gnome-theft-auto` (Vite + TypeScript + three.js). Paths below are under `games/gnome-theft-auto/src/`
  unless they start with `tools/` or `docs/`.
- Git Bash: if `node` is not found, `export PATH="/c/Program Files/nodejs:$PATH"`. `npm install` is already done.
- Other workers are editing OTHER files of the same game at the same time. Edit only the files this issue owns. Do NOT
  commit, push, stash, or run `git checkout` / `git reset`. Do NOT run `npm run build` or `vite build` (writes dist/), and
  do not start a dev server.
- Keep LF line endings (a file already stored CRLF stays CRLF). Code style: 2-space indent, single quotes, short
  comments that say why.
- Parallel-safe checks: `cd games/gnome-theft-auto && npx tsc --noEmit -p .` and
  `cd games/gnome-theft-auto && npx vitest run src/<file>.test.ts`. The machine is loaded: if a test times out, rerun it
  alone, and read the command's own exit status. tsc may show an error in a file another worker is mid-editing; only
  errors in your files are yours.
- Mobile by default: 44 px touch targets; layouts must hold at portrait 390x844 and landscape 844x390.
- Report at the end: files changed, what you did per finding, check results, anything you could not do.
