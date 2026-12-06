# Addendum: extending the engine to the other gnome games

Follows [README.md](README.md). That document proposes a data-oriented layer inside Gnome Theft Auto. This one asks
what of it should become shared code, in what order, and what has to be true first.

## Position

**The shared engine is a set of small packages that a game calls, not a framework a game lives inside.** Each piece is
proven in Gnome Theft Auto, then extracted in the same change that makes a second game use it. That is the rule
`AGENTS.md` already sets for `packages/`, and it is the right one here: an engine designed for 31 games before one
game has shipped on it would be designed for none of them.

Nothing below is measured in any game but Gnome Theft Auto. Which other games would gain is an open question, and the
first step is to find out cheaply (see "What to find out first").

## What already exists

Most of an engine is already in `packages/`, used widely:

| Engine concern | Package | Games using it |
|---|---|---|
| Characters | `@lawn/gnome` | 38 |
| Objects and their batching | `@lawn/prefabs` | 31 |
| Draw order of flat surfaces | `@lawn/depth` | 9 |
| Levels and placement | `@lawn/level`, `@lawn/procedural` | several |
| Vehicle physics | `@lawn/vehicle` | 3 |
| Multiplayer | `@lawn/mp` | 13 online games |
| Input | `@lawn/gamepad` | several |
| Hitch profiling | `@lawn/profiler` | 2 |

31 of the 44 games draw with three.js. So the renderer, the character and the object library are already common.
What is missing is the run-time core, and today all of it lives in one game:

| Missing piece | Where it is now | Other copies |
|---|---|---|
| WebAssembly kernel build, loader and fallback | `games/gnome-theft-auto/scripts/build-wasm.mjs`, `src/wasm/gtaWasm.ts` | Two more: Gnomes of Gnomomia and Dead Grid each have their own `assembly/` and `build-wasm.mjs` |
| Distance culling and static cells | `games/gnome-theft-auto/src/cull.ts` | None |
| Quality tiers and the frame-time governor | `games/gnome-theft-auto/src/quality.ts` | None |
| Frame sections and the performance overlay | `games/gnome-theft-auto/src/perf.ts`, `perfOverlay.ts` | None |
| Static scene compiler | Proposed (stage 1) | None |
| Render world for crowds | Proposed (stage 2) | None |

## What to extract, and when

| Order | Package (working name) | Contents | Extract when | First adopters |
|---|---|---|---|---|
| 1 | `@lawn/kernel` | The `asc` build script, the base64 embedding, the loader that compiles synchronously in Node and asynchronously in the browser, the `?wasm=0` switch, the memory view refresh after growth, a parity test helper | Now. Three games carry a copy, which already meets the two-game rule. It does not depend on the proof of concept | GTA, Gnomomia, Dead Grid |
| 2 | `@lawn/scene` | `compileStatic`, material keys, cells, the culler with its class table passed in as data, frozen-matrix helpers, the node budget test helper | After the stage 1 proof of concept passes in GTA, in the change that makes one more open-world game use it | GTA, then Gnomomia or DayG |
| 3 | `@lawn/quality` | Tiers, the governor, the settings a tier applies | With `@lawn/scene`, since the culler's distances scale by tier | Same |
| 4 | Sections and overlay into `@lawn/profiler` | `section()` already comes from the profiler; the overlay and the render stats wiring move beside it | When a second game wants the overlay | Any |
| 5 | `@lawn/crowd` | The render world for instanced rigs, the instanced gnome path | Only if stage 2 is built and gains, and a second game has crowds | GTA, then Club Gnome or Gnome Front if they need it |

Not extracted: GTA's frame loop, its terrain, its traffic, its quests. A fixed-step loop or a system scheduler becomes
shared only if stage 3 happens and a second game asks for it.

## What makes it general

The proof of concept can afford shortcuts that a shared package cannot. These are the constraints to design stage 1
against now, so extraction is a move and not a rewrite:

1. **No game's vocabulary in the interface.** GTA's cull classes (`tiny`, `prop`, `tree`, `landmark`) are a table of
   distances. The package takes the table; it does not know what a tree is.
2. **Input is a three.js subtree, output is a three.js object.** A game adopts it without changing how it builds its
   world. Adoption should be this small:

   ```ts
   const town = buildTown();                       // the game's own code, unchanged
   const compiled = compileStatic(town, { name: 'town' });
   scene.add(compiled.object);
   ```

3. **Opt in per subtree.** A game compiles what it knows is static and leaves the rest in the scene graph. There is no
   switch that takes over a whole scene.
4. **No world-size assumptions.** Cell size and counts are parameters. A bowling alley is one cell.
5. **Runs in Node.** The compiler and the culler are pure functions over geometry and matrices, so every game tests
   them with Vitest, as the packages are tested today.
6. **TypeScript first, kernel optional.** Each package works with no WebAssembly. A kernel is an accelerator behind the
   same function, loaded through `@lawn/kernel`, never a requirement.
7. **three.js is a peer, one version.** The packages already assume this.
8. **Phones first.** The `min` tier and memory limits of the weakest target decide defaults, not the desktop.
9. **Prefabs and gnomes pass through unchanged.** `buildStaticPrefabs` output and gnome models are valid input and
   keep their look. Draw layers from `@lawn/depth` survive compilation, which makes the z-fight check part of the
   package's own tests.

## What it should not become

- **A mandatory framework.** A match-3, a card table or a Phaser game needs none of this. The thirteen games that do
  not use three.js are out of scope entirely.
- **An entity component system for everything.** Game logic stays as each game wrote it. Flat data is for the things
  there are thousands of.
- **A second renderer.** three.js stays the back end for every game.
- **A reason to edit games nobody asked to change.** Adoption happens when a game is being worked on and has a
  measured problem, in line with the rule against retrofitting.

## Which games would gain

Unknown, and worth one cheap measurement rather than a guess. A game gains from `@lawn/scene` if it has thousands of
static nodes; it gains from `@lawn/crowd` if it has hundreds of moving characters. By size and kind, the candidates
are Gnomes of Gnomomia (about 40,000 lines, an open world, already has a kernel and a history of hitches), DayG (about
29,000 lines, a survival map with buildings), Lawn Gnome Panic (`sample-3d`, about 13,000 lines, up to 20 players and
a large yard) and Club Gnome (a shared town of up to 40 players). That is a reading of the index, not a profile.

## What to find out first

These extend the research plan and can run in the same session.

| Step | Question | How |
|---|---|---|
| G1 | Which three.js games have a scene graph worth compiling? | Add scene node, mesh, geometry and material counts to the frame-health sample `@lawn/profiler` already takes (`setRenderStats`), so any game opened with `?profile` reports them. Then open each candidate with `?profile&perf` and record the counts in its busiest place. A game under about 3,000 nodes is not a candidate |
| G2 | How alike are the three kernel build scripts and loaders? | Diff `scripts/build-wasm.mjs` and the loader module across GTA, Gnomomia and Dead Grid. List what differs (flags, memory size, imports). That list is the option set of `@lawn/kernel` |
| G3 | Does `compileStatic` hold up on a world it was not written for? | After the GTA proof of concept: run it on Gnomomia's or DayG's town behind a flag and record nodes in and out, the kept list, and a screenshot comparison. This is the test of constraints 1 to 4 |
| G4 | What does the 3D starting point for new games do? | `npm run new` copies `sample-dodge`, which is 2D. If new 3D games start from a copy of an older 3D game, decide whether a 3D sample that already uses `@lawn/scene` is worth having, so new games start flat instead of being flattened later |

## Sequence

1. `@lawn/kernel` now, as its own small task: it removes three copies and does not wait on anything.
2. The GTA research plan and proof of concept, as in the main document.
3. G1 alongside, so the list of candidates is real by the time the proof of concept reports.
4. If the proof of concept passes: extract `@lawn/scene` and `@lawn/quality` with the second game from G1 as the
   adopter, and run G3 on it.
5. A node budget in each adopter's tests, so the gain holds.
6. `@lawn/crowd` only on evidence from stage 2.

If the GTA proof of concept stops at its 5% line, steps 4 to 6 do not happen, and step 1 still stands on its own.
