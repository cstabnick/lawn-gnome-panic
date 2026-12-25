# Homeward Gnome: worker environment (read this first)

- **Repo:** `C:\Users\cpsai\orca\workspaces\lawn-gnome-panic\seanettle` (a git worktree, branch `feat/homeward-gnome`).
  Use absolute paths. Git Bash: if `node` is missing, `export PATH="/c/Program Files/nodejs:$PATH"`. `node_modules` is
  installed at the root: do not run `npm install` (the planner does it once if a package is added). **Never commit,
  push or stash.**
- **Game:** `games/homeward-gnome` (Vite + TypeScript strict + three@0.187.0, vitest 5.1.0). Dev port 5212.
- **Other workers edit other files of this game at the same time.** Change only the files your issue lists under
  "Change". If `tsc` reports errors in files you do not own, ignore them and name them in your report. Your own files
  must have none. Keep every exported name and signature that the stub of your file has (other workers compile against
  it). A constant you need that is not in `src/config.ts`: declare it as a local `const` at the top of your file and
  say so in your report (the planner may move it).
- **Contracts:** `docs/roadmaps/homeward-gnome/contracts.md` holds every shared type, constant and signature. When your
  issue says "contracts §N", read that section; it is the truth. Do not edit `src/types.ts`, `src/config.ts`,
  `src/events.ts`, `src/ctx.ts`, `src/main.ts`, `src/rules/world.ts`, `src/world/index.ts`, `src/walk/layer.ts`,
  `src/view/types.ts`, `src/ui/types.ts` unless your issue owns them.
- **Checks you can run in parallel with everyone:**
  - Type-check: `npx tsc --noEmit -p games/homeward-gnome` (from the repo root).
  - One test file: `cd games/homeward-gnome && npx vitest run src/<path>.test.ts`.
  - Do NOT run `npm run build` (it writes `dist/`; the planner runs it at the end of the epic).
- **Dev server (only if your issue gives you a port):** `cd games/homeward-gnome && npx vite --port <port> --strictPort`
  (run it in the background; stop it when you are done). Never use another issue's port or 5212.
  - Smoke: `bash tools/smoke.sh "http://localhost:<port>/?nosave&loc=soaks" hg-root <your markers>` from the repo root.
    An error from a file you do not own: report it, do not fix it.
  - Phone viewport (390 x 844 portrait, then 844 x 390 landscape): take a screenshot with headless Edge, then look at
    the PNG with the Read tool:
    ```sh
    D=$(mktemp -d); "/c/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" --headless=new --use-angle=swiftshader \
      --enable-unsafe-swiftshader --hide-scrollbars --user-data-dir="$D/p" --window-size=390,844 --virtual-time-budget=8000 \
      --screenshot="$D/phone.png" "http://localhost:<port>/?nosave&touch&loc=soaks"; echo "$D/phone.png"
    ```
  - Z-fighting (view issues that put things on the ground): `npm run zfight -- "http://localhost:<port>/?nosave&loc=<loc>"`
    must print `ZFIGHT OK`.
- **Dev URL params** (parsed by `src/dev.ts`): `?loc=soaks|spillford|cobblestair` start there, `?job=d1..d5` start that
  delivery with its cargo (from E2), `?day=1&clock=1100`, `?rain=1` (rain all day), `?god` (no falls), `?nosave` (no
  localStorage read or write), `?touch` (force touch controls), `?quality=0|1|2`, `?seed=<n>`, `?pieces` (one piece of
  each kind in a row at x -100..-55, z 60, east of the Pothouse; the plank is worn, the ladder broken), `?hod` (a sample
  load on the hod). `window.__hg` holds
  `{ sim, terrain, bus }` in the running game.
- **Coordinates:** metres; +x east, +z south, y up. Yaw `f` faces `(sin f, 0, cos f)`; the gnome model faces +z at yaw 0
  and its LEFT is +x (right = `(-cos f, 0, sin f)`). Gnome frame for the hod and centre of mass: +x = the gnome's left,
  +y up, **+z = back**. Tilt `[pitch, roll]`: pitch > 0 tips forward, roll > 0 tips to the gnome's right.
- **Repo rules that apply** (AGENTS.md):
  - Rules (`src/rules/`, `src/world/`, `src/walk/`) are pure: no three.js, no DOM, no `window`, no
    `Math.random` (use `rand(sim)` from `src/rules/rng.ts`, or a passed-in `() => number`).
  - New visible objects are `@lawn/prefabs` prefabs (`buildPrefab`, `buildHeld`, `buildStaticPrefabs`,
    `setPrefabDamage`, `prefabIconElement`). Ropes, cables, water, grass, rain and decals are effects and may be built in
    code. Do not hand-build a mesh for an item, prop or piece.
  - UI: append your own container to the `root` you are given (`#hg-root`, a child of the shared `#ui`). Never restyle,
    clear or hide `#ui` or `#hg-root`. Style only your own elements: one `<style>` tag per module whose selectors all start
    with your own id prefix (e.g. `#hg-pack ...`). `pointer-events: auto` only on your own interactive elements.
  - Mobile: every action has a touch target of at least 44 px (most 56 px); use `pointerdown`/`pointerup` plus
    `pointercancel`/`pointerleave` for hold buttons; no hover-only UI; edge-anchored things sit inside
    `env(safe-area-inset-*)` + 8 px; fit 390 x 844 and 844 x 390.
  - Flat things on a surface: `flatLayer(material, LAYER.<x>)` from `@lawn/depth` (ground 0, tint 1, area 2, road 3,
    edge 4, marking 5, decal 6, marker 7) plus a 0.01-0.02 m lift; boxes that touch must not share a face.
  - Lore: names and text follow `docs/lore/canon.md` and the Yard setting; search with `npm run lore -- find <word>`.
    Gnomes chip (clay), never bleed. No Tall Ones on screen.
- **Style:** match the surrounding code (2-space indent, single quotes, semicolons, LF line endings). Short plain
  comments. New files LF. `git diff --stat` must show only your files.
- **Report back** in at most 15 lines: files changed, checks run and their results, anything left undone, any local
  constant you added.
