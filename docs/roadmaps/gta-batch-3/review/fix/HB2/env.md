# HB2 issues: shared Environment section (every issue includes this)

- Repo (a git worktree): C:/Users/cpsai/cstabnick/lawn-gnome-panic/.claude/worktrees/agent-a255ef8afbd30fa8d (Git Bash; use
  absolute paths, cwd resets between calls). If node is missing: `export PATH="/c/Program Files/nodejs:$PATH"`.
  Dependencies are installed. Keep LF line endings; edit with exact replacements, never rewrite a whole existing file.
- Game: games/gnome-theft-auto (three.js + TypeScript). Golf code: games/gnome-theft-auto/src/golf/. World: +x east, +z
  south, yaw 0 faces +z, facing vector (sin yaw, cos yaw). Golf frame = world shifted to GOLF_ORIGIN divided by YD = 0.5
  (gnome yards); `golf/course.ts` converts (golfToWorld, golfStart, courseGroundY).
- Three other workers edit other golf files at the same time (fairways: fairway.ts / greens.ts / course.ts; swing:
  swingPose.ts + prefabs gta-golf-gear.ts; view: view.ts; runtime + HUD: runtime.ts / hud.ts). Only touch the files your
  issue owns. Do not commit, push or open PRs. Do not start another dev server: one runs at http://localhost:5602/
  (vite, hot reload; another worker's mid-edit can briefly break a page, just retry).
- Repo rules: flat things on the ground take a draw layer `flatLayer(material, LAYER.<x>)` from `@lawn/depth` (LAYER:
  ground 0, tint 1, area 2, road 3, edge 4, marking 5, decal 6, marker 7; one material per layer; a higher layer draws
  over a lower one). Touching boxes never share a face. Objects go through `@lawn/prefabs` (buildPrefab / buildHeld /
  prefabIconElement). Touch targets >= 44 px. Gnome Golf (games/gnome-golf/src, read only) is the reference for how golf
  should look and feel.
- Screenshots of a real round (run from the repo root):
  `export REPO=C:/Users/cpsai/cstabnick/lawn-gnome-panic/.claude/worktrees/agent-a255ef8afbd30fa8d; node C:/Users/cpsai/AppData/Local/Temp/claude/5c6e1ad7636bf755/491bbd90-be40-460d-b246-8599e60336ab/scratchpad/golf-shots.mjs <out-dir> <hole number 1..9> [960x600] [touch 0|1]`
  It starts a round on that hole and saves `<out-dir>/h<N>-walk.png` (round start, behind the ball), `-aim.png`
  (addressed), `-back.png` (backswing), `-flight1/-flight2.png` (ball in the air), `-rest.png` (ball landed), `-far.png`
  (player moved ~40 m from the ball), and prints the round state. Phone shots get a `P` (`h1P-aim.png`). Optional env
  `JSF=<file.js>` evaluates that file's single expression in the page at the end (`window.__gta.golf.debug().round`,
  `window.__gta.scene`, `window.__gta.camera`, `window.__gta.player` exist) and saves `-js.png`. Put helper .js files in
  your shot folder. Read the PNGs with the Read tool and iterate until the result is visibly right. Use the out-dir your
  issue names.
