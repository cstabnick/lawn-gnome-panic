# Round 3 world and story fixes (branch feat/gta-r3-world)

The round-3 review notes were not in this checkout (`review/round3/` did not exist); items were located from the round-2
notes (`../round2/G1-turfton.md`, `G2-pardonlin.md`) and the code.

## Fixed

| # | Item | Fix | Test |
|---|------|-----|------|
| 1 | G1: skyway column hides the Double Pot plates | `highways/colliders.ts`: a bent whose column would stand in front of a "DOUBLE POT · 2 FOR 1" plate (x 90, 150 on the z -69 face) slides on to the next clear mid-block sample | `highways/potPlates.test.ts` |
| 2 | G2: Wicket town-edge fence is a blank slab | `pardonlin/wickets.ts`: planks split into panels of at most 5 m, varying heights, thin posts between, a topiary at the foot of every bay (`euro-topiary-lollipop`) | `pardonlin/wickets.test.ts` |
| 3 | G2 #6: Opera forecourt bare from the road | `pardonlin/districts/leftBank.ts`: two plane trees, two `park-bench`es and a geranium bed on the Boulevard kerb | `pardonlin/districts/forecourt.test.ts` |
| 4 | G1: night tunnel lamps do not light the road | `city/megaBlock.ts tunnelLamps()`: a light pool under every lamp (was every second), larger radius, plus a centre lamp at each mouth | `city/tunnelLamps.test.ts` |
| 5 | Story: Peony calls Vesper "she" | `m47-hedgeworth-links.ts`: "His deck", "his letter", "He holds my mortgage" (lore: Vesper is he) | `cutscene/scenes/story/m47.vesper.test.ts` |

## Carried (not fixed in this pass)

- All round-3 nits.
- The open items not listed in the brief (including round-2 G2 N4, the race meet's board and regulars still on the Opera
  forecourt, and G2 #8, the plank fence closing the Basin/gd3 axes).
- Skyway column bents with posters (FX01 carry, "could").

## Carried items, second pass (branch feat/gta-world-nits)

The round-3 notes were found in sibling worktrees (`round3/G1-turfton.md`, `G2-pardonlin.md`, `G11-story-3.md`,
`G12-story-4-lore.md`). Status per item (fixed items are in the one commit on this branch):

| Item | Status |
|------|--------|
| Skyway column posters (FX01 carry, G1 #5) | fixed: new prefab `skyway-column-poster`; `columnPosters()` in `highways/colliders.ts` puts one bill per city-street bent on the street-facing column face; `mesh.ts` builds them; test in `highways/potPlates.test.ts` |
| G11 N2 Tessie intro says "loch" on a sea shore | fixed: `side/tessie.ts` "The sea is thinking... Saw her out here, not in her loch." |
| G12 N4 #54 recap does not name Wally | fixed: `quests/story/previously.ts` m54 names Wind-Sock Wally and the Crop Duster |
| G12 N1 Burdock rename (lore half) | fixed for Old Benchley: lore alias and the three `drainpipe-court.md` lines, plus the player-facing "Old Burdock" strings still in `sports/types.ts`, `quests/story/14`, `quests/stages/*`. Left: renaming Big Flag Bellweather and Burdock Flywheel (judgement: two named, shipped characters across scenes, quests and lore; needs a ruling from the owner) |
| G2 N4 race board and regulars on the Opera forecourt | already fixed on this HEAD (R2-FX06, D62): only the kerb table at (-1692.4, -141.5), west of the forecourt edge at x -1690.4, stands at every hour; crowd, signs, flagger, residents only while racing (`streetRace/meets.ts`, `meetScene.test.ts`) |
| G2 #8 plank fence closes the Basin / gd3 axes | judgement: that is the world perimeter fence (`biomes.ts`), shared by every region; a vista needs a backdrop and a screenshot loop, not a small code change |
| G1 #3 gnome arrives arms-out after lift or door | judgement: `player.respawn` already zeroes the arms; the pose seen is a first-frame effect I cannot reproduce headless. Needs a browser trace |
| G1 #2 skyway deck fills the top of the screen | judgement: camera or deck-fade change touches every skyway view |
| G1 #4 weather vs sky | judgement: cross-group (G9), possibly the forced `?time=noon` hook |
| G1 N1 second window / G1 N7 portrait interiors / G1 #16 ramp, N3 bed margin | judgement: art tuning that needs screenshots |
| G2 #2 Left Bank teleport lands inside geometry | judgement: debug teleport skips collision; CX1 owns the walk check |
| G11 N3 waiter-vest / caddy-bib wear slot | judgement: needs two new gear prefabs plus quest wear changes; a design call |
| G11 #17 Test Cut deck blades | judgement: new quest step, not a nit |
| G12 N2 epilogue two-shot, N6 ending B grid | judgement: cutscene camera and lighting tuning needing frames |
| G12 N3 33 draft lore entries | judgement: needs a per-entry used/proposal call |
| G12 #68 roof post, p2 copter climb; FX24 #68; FX23 #44; G12 N6 (older) | not located (the R2-FX23 and FX24 result files are not in any worktree; the G12 text for #68 only says "not re-framed") |
