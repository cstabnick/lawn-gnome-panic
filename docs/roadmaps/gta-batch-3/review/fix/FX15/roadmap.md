# FX15 roadmap: the Unmown's tall grass and the west country

Brief: [../FX15-unmown-and-west-country.md](../FX15-unmown-and-west-country.md). Findings: G6#1 and G6#4 (must), G6#8,
#9, #10, #12, #20, #22, #23 (should), G6#27 (could), plus the orchestrator's addition (move Spoonbill off the Flock
ring's south entry). Decisions D16, D18.

## Foundation (lead, before the waves)

- A `straw` ground paint (D16 "straw and olive"): `PaintKind`/`PAINT_KINDS` (kernel code 13), `GroundKind` + texture
  in `textures.ts`, `PAINT_SURFACE`/`PAINT_GROUND`; `landforms/theUnmown.ts` paints straw, forest floor under Oldroot,
  moss on the marsh margins; the Wasm mirror in `assembly/kernel.ts` (rebuilt `kernelBytes.ts`); `landforms.test.ts`
  promises straw, moss and forest in the Unmown.
- `unmown/clearings.ts`: the shared contract (Long Meadow, Oldroot (south edge to z -1360), the marsh, the preserve
  rects, vignette clearings, the mower stripe, the mown-strip width). The fairy ring moves 70 m in front of the Wood
  Hide; the ranger's hat to the wood's new edge.
- The Reedmere Hide moves to the marsh shore (-1070, -1597) (`living/config.ts`, the level marker as a child of
  `unmown-wetland`, `marsh.ts` reads it, `hides.ts` aims it north-west over the water); the Wood Hide aims at the fairy ring.
- Stubs: `unmown/tallGrass.ts` `buildTallGrass(scene)` (called from `living/build.ts`), `country/westCountry.ts`
  `buildWestCountry(scene, boxes)` (called from `country/index.ts`).
- Five empty prefab catalogs registered (`gta-wild-reedmere`, `-flock`, `-espalier`, `-country`, `-croft`), one per issue.

## Waves (at most four workers at once; one shared dev server on port 5515)

| Wave | Issue | Worker | Files | Findings |
|---|---|---|---|---|
| 1 | [U1](issues/U1-tall-grass.md) | sonnet | `unmown/tallGrass.ts` (+ test) | G6#1 (D16, must) |
| 1 | [U2](issues/U2-oldroot-wood.md) | sonnet | `unmown/vignettes.ts` | G6#9, D16 vignette re-check |
| 1 | [U3](issues/U3-reedmere.md) | sonnet | `unmown/marsh.ts`, `gta-wild-reedmere.ts` | G6#10 |
| 1 | [M1](issues/M1-manor-back.md) | sonnet | `country/manor.ts`, `gta-country-manor.ts` | G6#4 (must) |
| 2 | [F1](issues/F1-waders-rest.md) | sonnet | `flock/build.ts`, `flock/life.ts` RING_FIVE, `gta-wild-flock.ts` | G6#8, Spoonbill |
| 2 | [E1](issues/E1-espalier-end.md) | sonnet | `living/hamletEspalier.ts`, `gta-houses.ts` thatched-cottage, `gta-wild-espalier.ts` | G6#20 (D18) |
| 2 | [V1](issues/V1-vineyard.md) | sonnet | `country/types.ts` VINEYARD, `country/vineyard.ts` | G6#12 |
| 2 | [C1](issues/C1-windfall-croft.md) | sonnet | `country/croft.ts`, 2 lines of `farm/runtime.ts`, `gta-wild-croft.ts` | G6#23 |
| 3 | [W1](issues/W1-west-country.md) | sonnet | `country/westCountry.ts`, `gta-wild-country.ts` | G6#22 (D16) |
| 3 | [W2](issues/W2-camps-in-copses.md) | sonnet | `country/camps.ts`, `campsBuild.ts`, lore `hunters-camps.md` | G6#22 camps, G6#27 |

Every issue starts with [issues/_env.md](issues/_env.md) (environment and rules). Each wave's issues touch disjoint files.

## After the waves (lead)

Lore rulings, build, tests, smoke, zfight at changed spots, perf (phone, `--cpu 4`, Long Meadow and the west fringe,
before on the base branch vs after), re-shoot every re-check spot, iterate, result.md, commit.
