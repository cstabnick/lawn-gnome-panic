# FX08 shared environment (pasted into every issue)

- Working directory: `C:\Users\cpsai\cstabnick\lawn-gnome-panic\.claude\worktrees\agent-a58c166fa6656db49` (a git worktree on
  branch `fix/FX08`). Use Git Bash; if `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`. `npm install`
  is done. Game paths below are under `games/gnome-theft-auto/src/` unless they start with `packages/`, `docs/`, `tools/`.
- Other workers edit other files of the same game at the same time. Edit only the files your issue lists. Never commit,
  push, stash or switch branches. Keep LF line endings (do not rewrite whole files with CRLF).
- Repo rules that apply: read `AGENTS.md` (the Rules section) once. Every new visible object is a `@lawn/prefabs` prefab
  (`buildPrefab(id)` from `@lawn/prefabs`; add a `PrefabDef` only to the catalog file your issue owns; prefab rules:
  `docs/roadmaps/prefab-library/_common.md`; browse what exists with `grep -n "id: '" packages/prefabs/src/catalog/*.ts`).
  Anything laid flat on the ground or on a surface uses `flatLayer(material, LAYER.<x>)` from `@lawn/depth`
  (`docs/rendering.md`); boxes that touch must not share a face. Lore: before writing names or sign text, search
  `npm run lore -- find <word>` and follow `docs/lore/canon.md`. Keep the existing sign and dialogue voice (dry, short,
  deadpan jokes on plates). Static gnome figures: use `createGnomeModel` from `@lawn/gnome` or the file's existing
  helper; do not add `makeGnome` calls in a file that does not already import it (some tests mock `./gnomes`).
- Checks you can run in parallel with others: `npx tsc --noEmit -p games/gnome-theft-auto`, `npm test -w packages/prefabs`
  (if you added prefabs), and the single test files next to what you changed (`npx vitest run <path>` from
  `games/gnome-theft-auto`). The machine is loaded: if a test times out, re-run that file alone. Do not run
  `npm run build` (the lead runs it).
- Screenshots: start your own dev server on YOUR port only (given in the issue): `cd games/gnome-theft-auto && npx vite
  --port <port> --strictPort` in the background; then `node tools/gta-shots.mjs http://localhost:<port>/<query>
  docs/roadmaps/gta-batch-3/review/shots/FX08/<issue>/ <name>:<x>,<z>,<yaw> --size 960x600` (and `--size 390x844`).
  yaw: 0 faces +z (south), Math.PI faces -z (north), 1.5708 faces +x (east), -1.5708 faces -x (west). Query flags:
  `?worldchange=W09` forces a world change, `?time=night`, `?interior=<id>` walks into an interior. Look at every PNG
  with the Read tool and iterate until it looks right. The editor's "before" shots are in
  `docs/roadmaps/gta-batch-3/review/shots/G1/` (and `G8/`). Stop your dev server when done (kill the process).
- The goal is visible, hand-crafted polish ("don't lose its charm"): keep every existing joke, prop and resident unless
  the issue says to move it.
