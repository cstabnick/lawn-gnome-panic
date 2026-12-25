# Issue 6C/6E/6F: world.ts road grid, lamps, parked and vending

Read `_common.md` first. Plan: review section "Epic 6" (6C, 6E, 6F) and 3.7. **Gate: `layout.golden.test.ts` must pass
byte-identical. Never regenerate the golden.** If it changes, your move changed the world: undo that step.

## You own
`worldBuild/world.ts` and new files `worldBuild/roadGrid.ts`, `worldBuild/lamps.ts`, `worldBuild/parked.ts`,
`worldBuild/vendingSpots.ts` (pick this name: `vending.ts` would clash with `services/vending.ts` in searches).

## Change
1. **6C:** the road grid (module-level road constants/helpers, and the grid-building part of the build steps) to
   `roadGrid.ts`.
2. **6E:** lamp placement and the lamp knock-down runtime (`hitLamp`, `updateLamps` and their state) to `lamps.ts`.
   Keep unseeded `Math.random` calls exactly where and how they are.
3. **6F:** parked-spot and vending-spot placement to `parked.ts` / `vendingSpots.ts`.
The build generator's yields stay in the same places, in the same order. PRNG draws stay in the same order.

## Tests
`npx vitest run src/layout.golden.test.ts src/wasm/gtaWasm.test.ts src/worldBuild --testTimeout=60000`
