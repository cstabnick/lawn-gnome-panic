## Environment (shared by every FX10 issue)

- Repo worktree: `C:\Users\cpsai\cstabnick\lawn-gnome-panic\.claude\worktrees\agent-a4ae69cc509e32925` (branch `fix/FX10`).
  Use absolute paths. Git Bash: `export PATH="/c/Program Files/nodejs:$PATH"` if node is missing. Never commit, stash,
  checkout or reset: the lead commits. Keep LF line endings.
- Game: `games/gnome-theft-auto` (three.js, TypeScript). Paths below are under `games/gnome-theft-auto/src/` unless they
  start with `packages/`, `docs/` or `tools/`.
- Three other workers edit other files of this game at the same time. Edit only the files your issue owns. If a check
  fails in a file you do not own, say so in your report; do not fix it.
- A dev server is already running for you at **http://localhost:5510/** (it hot-reloads your edits). Do not start or
  stop servers. Screenshots: `node tools/gta-shots.mjs http://localhost:5510/ C:/Users/cpsai/AppData/Local/Temp/claude/5c6e1ad7636bf755/491bbd90-be40-460d-b246-8599e60336ab/scratchpad/fx10-<your-issue>/ <name>:<x>,<z>,<yaw> [...] [--size 390x844]`
  (from the repo root; yaw is the three.js rotation.y the camera faces: 0 = +z south, PI = north, PI/2 = east, -PI/2 =
  west). Game URL flags go in the URL: `http://localhost:5510/?time=night` (also `?time=noon`, `?time=golden`). Look at every image with the Read tool and iterate until it looks hand crafted. The goal is
  visible polish: "I want the world to feel hand crafted ... spending a lot of time on the details making iterative
  adjustments until it all feels just right", and "don't lose its charm". The machine is loaded: a shot takes 1-3
  minutes; if one times out, run it again alone.
- World: +x east, +z south, metres. Pardonlin is x -1795..-1400, z -900..1100. Roads are 7 m wide (lanes at +-2.5 m),
  town roads have stone pavements out to 9.6 m from the centre line. Districts (`pardonlin/layout.ts DISTRICTS`): the Old
  Town (Bean Tower (-1520,-366), Grand Platz around (-1500,-220), Rue Haute along x -1462), Teacup Row and the Quays
  (Teacup Row x -1527..-1519, z 116..248; Place du Pot roundabout (-1500,450); Church of the Second Helping
  (-1537,335)), the Left Bank (Opera Hall (-1668,-100), Beetle Market (-1733,150), backyards z 570..900), the Gardens
  (the Jardin's fountain (-1510,-720), the Little Gardens (allotments) x -1495..-1405 z 515..885, Basin Quay (-1500,1030)).
  The Hatwheel roundabout is at (-1555,-30), ring radius 20 (island radius 16); Place du Pot ring radius 14 (island 10).
- **District plans** (`pardonlin/plan.ts`) are pure data: `buildings` (kit buildings, ids in `eurokit/catalog.ts`),
  `props` (`PlanProp { id, x, z, yaw?, y?, rot?, scale?, tint?, trim?, solid? }`), `signs` (`PlanSign`), `vignettes`,
  `residents` (`AmbientGnomeDef`), `ground`. `pardonlin/plans.ts pardonlinPlans()` builds them once;
  `pardonlinResidents()` = every plan's residents + `townsfolkFor(plans)` (townsfolk.ts) + `QUEUE_RESIDENTS`
  (queues.ts) + `WICKET_RESIDENTS` (wicketFolk.ts). app.ts makes all of them with `createAmbientGnomes`.
- **Residents** (`ambientGnomes.ts AmbientGnomeDef`): `{ id, name, x, z, yaw, look: Partial<GnomeLook>, bubble, idle?,
  y?, surface? }`. ids start `pl-`. Each is a live gnome (about 7 draw calls) with a speech bubble (shown for the
  nearest two within 10.5 m). Bubble text <= 90 chars, the town's voice. `idle` is an anim row id; good standing ones:
  'read', 'check-watch', 'tap-foot', 'wait-bus', 'sip-drink', 'phone-call', 'yawn', 'cross-arms', 'idle-pompous',
  'gossip', 'eat-snack', 'sweep', 'vendor-call', 'lean-back', 'look-around', 'sit-ground', 'sit-bench', 'think'.
- **Baked crowds** (`pardonlin/crowd.ts`, already written): `bakeGnomeCrowd(members: CrowdMember[], name): THREE.Mesh |
  null` poses real gnomes once and merges them into ONE mesh (1 draw call). `CrowdMember = { x, z, yaw, look?, idle?,
  t?, y?, sit? }`. `CONTINENTAL_CROWD_LOOKS` (9 looks) and `CROWD_BASE_LOOK` are exported. Use it for any group of
  gnomes that stands still; use live residents only for the one or two who talk.
- **Clock** (`pardonlin/clock.ts`, written): `hourOfPhase(phase)` (phase 0 = 06:00, 0.25 = 12:00, 0.75 = 00:00) and
  `bakeryQueueOpen(phase)` (05:00-12:30). A game day is 6 real minutes, so an in-game hour is 15 real seconds.
- **Prefabs** (`@lawn/prefabs`): every new object is a `PrefabDef` (rules: `docs/roadmaps/prefab-library/_common.md`;
  examples in `packages/prefabs/src/catalog/gta-pardonlin-props.ts`, `gta-pardonlin-platz.ts`). Reuse an existing id
  when one fits (`grep -rn "id: '<word>" packages/prefabs/src/catalog/`). Your issue names the one catalog file you may
  add to; it is already registered in the catalog index. Afterwards `npm test -w packages/prefabs` must pass.
  Static scenery made of many prefabs: `buildStaticPrefabs(placements, { lights: false })` from `@lawn/prefabs` merges
  them into 1-3 meshes; `buildStaticCells` (`cull.ts`) does the same per 96 m cell and registers culling.
- **Flat things** (decals, discs on the ground or on a wall) take a draw layer: `flatLayer(material, LAYER.<x>)` from
  `@lawn/depth` (`LAYER.decal` for marks on top of paving). Boxes that touch must not share a face (docs/rendering.md).
- **Sign text**: `buildSignText(signs: PlanSign[]): THREE.Group` exported from `pardonlin/town.ts` draws text plates
  (kinds menu / poster / street put text on the sign prefab's face, which you place yourself with the same x, z, yaw:
  'euro-chalkboard-sign', 'euro-poster-board', 'euro-street-sign'; kinds plaque / banner are free plates `w x h` at
  height `y`).
- Lore: Pardonlin is the Continental town where everyone queues for everything, cycles everywhere, strikes about
  strikes, and is gently pompous. Sign voice: dry, short, a twist in the second clause ("CLOSED FOR LUNCH. Open after
  lunch."). Search `npm run lore -- find <word>` before naming anything. Do not edit `docs/lore/`: put any lore fact you
  decided (a name, a place) in your report.
- Mobile: these are world changes; check one shot at `--size 390x844` too.
- Performance (GR9): the Grand Platz and the Beetle Market are already the densest views on a phone. Prefer baked or
  merged meshes; never add per-object point lights; hide moving things when the player is far.
- **Do not** update `src/data/layout.golden.json` (the golden layout test may fail because the town changed; the lead
  regenerates it once). Ignore `src/layout.golden.test.ts` failures.
- Checks every issue runs: `npx tsc --noEmit -p games/gnome-theft-auto` (from the repo root) and
  `npx vitest run src/pardonlin` (from `games/gnome-theft-auto`). tsc sees other workers' files mid-edit; if an error is
  in a file you do not own, rerun once a minute later and report it if it stays.
- Report at the end: what you changed (files), what you decided (names, lines, coordinates), the shots you looked at
  (paths) and what is still not right.
