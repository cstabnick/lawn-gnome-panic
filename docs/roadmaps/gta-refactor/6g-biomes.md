# Issue 6G-6I: split buildBiomes

Read `_common.md` first. Plan: review section "Epic 6" (6G, 6H, 6I), 3.6 and 3.7. **Gate: `layout.golden.test.ts` must
pass byte-identical. Never regenerate the golden.** Reordering any placement or RNG draw changes the world.

## You own
`worldBuild/biomes.ts` and new files under `worldBuild/biomes/`.

## Change
1. **6G:** the closure helpers inside `buildBiomes` (`addBox`, `free`, `scatter`, `drop`, `tree`, `village`, `park`, and
   the state they share) become a `ScatterCtx` object built at the top of `buildBiomes` (`worldBuild/biomes/ctx.ts`
   holds the interface and a `createScatterCtx(...)` that returns the object; verbatim bodies, `this`-free).
2. **6H:** the setpiece builders, one file each under `worldBuild/biomes/setpieces/`, each `(c: ScatterCtx, ...) => void`,
   called from `buildBiomes` in the same order.
3. **6I:** the biome scatters, outer ring, bands, fence and per-frame props update into
   `worldBuild/biomes/{desert,forest,tundra,farmland,outerRing,bands,fence,props}.ts` (use the names the code really has).
Run the golden after EVERY step.

## Tests
`npx vitest run src/layout.golden.test.ts src/wasm/gtaWasm.test.ts src/worldBuild --testTimeout=60000`
