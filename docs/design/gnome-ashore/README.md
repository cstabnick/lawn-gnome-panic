# Gnome Ashore

Working slug: `gnome-ashore` (game folder `games/gnome-ashore`, dev port 5394). Setting: **the Yard** (`the-yard`), on
the Sea around Island Links (lore entry `gnaft-sea`, ruling R-007). Three.js, third person.

| File | What |
|---|---|
| [mechanics.md](mechanics.md) | meters, gathering, crafting, tools, day/night, tide, shelter, goal, failure, numbers |
| [world.md](world.md) | the island of Sandpot: Shellbank, Potshade, Gullcrown in full; later world in outline |
| [walk-and-animation.md](walk-and-animation.md) | the terrain-aware gait on `@lawn/gnome` + `@lawn/procedural` |
| [content.md](content.md) | items and prefabs, NPCs, achievements, tone, lore to record |
| [slice-plan-notes.md](slice-plan-notes.md) | every feature of the first playable slice, by area, with acceptance criteria |

## Pitch

A castaway survival game at gnome height. Your gnome washes up on Sandpot, a sandbar island in the Yard's Sea built round
a Tall One's lost terracotta flowerpot. Scavenge the wreck of a toy sailboat, keep your clay from drying, chilling and
cracking, make a camp inside the pot, and climb to the island's crown to light a signal fire someone out on the Sea will
see.

## Fantasy

You are small, alone and made of fired clay, on a beach where a shrimp is a meal, a driftwood plank is a log and a gull is
a real problem. Every object is something from a garden you half recognise (a flowerpot is your cave, a lost spade is the
mountain's flagpole, a bottle cap is a bowl). The island is quiet and indifferent, not cruel: the tide comes in on time,
the night is cold on schedule, and each crab only wants its lid back. You win by learning the island's clock well enough
to be on the summit, fire stacked and dry, on a clear night.

## Core loop

1. **Read the clock.** Check the tide, the time of day and your three meters (Belly, Water, Warmth) and Soundness.
2. **Go out.** Pick a place for what you need: Shellbank for driftwood, shells and food from the tide pools; Potshade for
   fresh water, fern, fibre and berries; Gullcrown for stone, flint and feathers.
3. **Gather with tools.** Hands are slow; tools are faster and wear out.
4. **Come back and make.** At the fire and workbench, cook, boil, craft and repair. Store spare stock in baskets.
5. **Sleep.** The bedroll ends the night, saves, and sets the respawn point.
6. **Push the goal.** Each day the camp is better, so the next trip goes further, until the Signal Pyre is built and lit.

A run of the slice takes about 4-6 in-game days (50-80 minutes) for a first-time player.

## Goal for this slice

**Light the Signal Pyre on Gullcrown at night and keep it burning until it is answered.** The pyre needs material from all
three places and the climb needs a crafted rope. On a clear night the lit pyre must be fed for 120 s against the wind.
Then a lamp on the dark Sea blinks back three times: the drifting castaway from Gnaft has seen it. Dawn card: "He'll be back
with a tow rope at first light." The slice ends with a stats card, and free play goes on afterwards.

## Controls

Every action has a key and a touch control. Touch buttons are at least 44 px (most are 56-64 px), inside
`env(safe-area-inset-*)`, and none rely on hover.

| Action | Desktop | Touch (portrait and landscape) |
|---|---|---|
| Move | WASD / arrows | floating stick, left half of the screen |
| Sprint | hold Shift | push the stick past 85% of its radius |
| Look / orbit camera | mouse (click to capture the pointer), or right-drag | drag on the right half |
| Zoom | wheel | pinch |
| Interact (gather, pick up, drink, talk, open, sleep) | E (hold to gather) | **Action** button, 64 px (hold to gather) |
| Use held tool (chop, spear, strike, scrape) | left mouse | **Tool** button, 56 px |
| Jump / climb up a step / let go of the rope | Space | **Jump** button, 52 px |
| Hotbar slots 1-4 | 1-4, wheel with Alt | 4 slots, 48 px, tap to select |
| Eat or drink the selected item | F | tap the selected slot again |
| Bag and crafting | Tab or I | **Bag** button, 48 px, top right |
| Build mode: place / rotate / cancel | LMB / R / Esc | Place 56 px, Rotate 56 px, Cancel 48 px |
| Examine an item | right-click it in the bag | long-press it in the bag |
| Chart (Orache's map) | M | **Map** button, 48 px |
| Pause | Esc | pause button, 44 px, top left |
| Gamepad | `@lawn/gamepad` `firstPad()`: left stick move, right stick look, A jump, X interact, RT tool, Y bag, D-pad hotbar | |

**Layout.** Landscape: meters top left, hotbar bottom centre, Action/Tool/Jump cluster bottom right. Portrait: meters as a
row of four 36 px rings at the top, the stick bottom left, the button cluster stacked bottom right above the hotbar, the
hotbar centred above the home indicator. Check at 390x844 and 844x390 as well as desktop.

## Online

**Single-player for this slice; co-op 1-4 is planned as the next epic.** Co-op fits the genre (and Gnaft already has drop-in
co-op over `@lawn/mp`), but it needs per-player meters, shared gather nodes, synced building and a host-owned tide and
clock, which would roughly double the slice. To keep it cheap later, the slice keeps all world state in one serialisable
`World` object owned by pure rule functions, and every player change goes through an `Action` type (gather, craft, place,
eat). Co-op then adds `gnome-ashore` to `GAMES` in `packages/mp/src/protocol.ts` (1-4 players, drop-in by room code, host =
the save owner, like Gnaft) and relays `Action`s to the host. The PR says this.

## Party slice

Yes, planned: **Low Tide** (see [slice-plan-notes.md](slice-plan-notes.md), area 8). Four gnomes on Shellbank for 45 s while
the tide comes in; grab flotsam and shells and drop them in your own basket; the most value wins. One verb (grab), built from
the game's own `tide.ts`, `beach` generation and gather nodes. Built after the core slice works.

## Out of scope for this slice

- Leaving the island: boats, rafts, sailing, other islands, the far shore (outlined in [world.md](world.md) only).
- Online co-op (next epic), the party slice before the core slice passes.
- Combat beyond a spear poke and a shoo. No weapons, no hostile gnomes.
- Swimming further than 15 m from shore (a cold-water "turn back" current pushes the gnome back).
- Seasons, farming, taming, fishing with a rod and line, a full map editor pass, voice acting.
- Base building beyond fixed snap spots (no free-form walls or floors).
- Any change to another game, or to `packages/gnome`'s mesh (the gait works within the existing rig; see
  [walk-and-animation.md](walk-and-animation.md)).
