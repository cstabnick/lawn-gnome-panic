# Environment (common to every R2-FX06 issue)

- Worktree: `C:\Users\cpsai\cstabnick\lawn-gnome-panic\.claude\worktrees\agent-ac31eda2626e85ed0`, branch `fix/R2-FX06`.
  Use absolute paths. Git Bash: if `node` is missing, `export PATH="/c/Program Files/nodejs:$PATH"`. `npm install` is done.
- Game: `games/gnome-theft-auto` (three.js, TypeScript). Paths below are under `games/gnome-theft-auto/src/` unless they
  start with `packages/`, `docs/` or `tools/`.
- Other workers edit other files of this game at the same time. Edit only the files your issue lists. Never commit,
  never push, never use `git stash`, never `git checkout` a file.
- LF line endings in new files; keep an existing file's endings. Comments in plain English that say why.
- The machine is short of memory. Run only your own test files: `npx vitest run <files>` from `games/gnome-theft-auto`.
  If a test that builds the whole world times out, rerun it alone. Do not run the full `npm test`, `vite build` or a
  second dev server (the lead does).
- Type-check: `npx tsc --noEmit -p games/gnome-theft-auto` (from the worktree root). An error in a file you do not own is
  another worker mid-edit: ignore it and say so.
- Screenshots (only issues that say so): a dev server already runs at `http://localhost:5546/`. Only one headless
  browser may run at a time, so always shoot through the lock wrapper, from the worktree root:
  `node C:/Users/cpsai/AppData/Local/Temp/claude/5c6e1ad7636bf755/491bbd90-be40-460d-b246-8599e60336ab/scratchpad/fx06-shot.mjs <url> docs/roadmaps/gta-batch-3/review/shots/R2-FX06/<issue>/ <name>:<x>,<z>,<yaw> [...] [--size 390x844] [--wait 10]`
  (same arguments as `tools/gta-shots.mjs`; yaw = three.js rotation.y, the player faces (sin yaw, cos yaw): 0 = +z,
  PI = -z, PI/2 = +x). Dev hooks go in the url, e.g. `http://localhost:5546/?chefshift`. Look at every image with the
  Read tool. A page error from a file you do not own is another worker mid-edit: wait and shoot again. Keep shots few
  (each takes about a minute).
- Rules: free / self-generated assets only; new objects reuse `@lawn/prefabs` (`getPrefab(id)`); anything flat on a
  surface takes a draw layer (`flatLayer(material, LAYER.<x>)` from `@lawn/depth`). Do not add or change colliders
  (another epic owns collision) unless your issue says so. Phone first: 390x844 and 844x390, 44 px touch targets.
- Voice: dry, gentle, specific jokes; the HOA is the butt of jokes. Do not add a new "Tuesday", "41", "two hats" or
  "eleven" joke.
- Finish with a short report: files changed, commands run and their result, anything left undone.
