# Gnome Pop

Tower defence on the Garden Path. Party balloons (Drifters) blow over the fence and drift along the path to the Seed
Shed; every one that gets through carries off Seed Packets. Place gnomes beside the path to pop them. Each Drifter is a
balloon inside a balloon (Pink > Yellow > Green > Blue > Red), so a pop often just reveals the next one. Survive 20 waves,
ending with The Big Float.

```
npm run dev -w games/gnome-pop     # http://localhost:5212
npm run build -w games/gnome-pop
npm test -w games/gnome-pop        # sim and wave tests
```

## How to play

- Pick a gnome in the shop, then tap the lawn to place it (not on the path). Tap a placed gnome to upgrade or sell it.
- Start each wave yourself. ▶▶ runs the game at 2x.
- Popping a layer earns 1 acorn; clearing a wave earns 100 + the wave number.
- Desktop extras: 1-4 pick a gnome, Space starts the wave, U upgrades, S sells, Esc cancels, Shift+click keeps placing.

| Gnome | Cost | Does |
|---|---|---|
| Pebble Flicker | 200 | Your own gnome (from the Gnome Creator). Flicks a pebble at the lead Drifter; pierces |
| Thorn Ring | 300 | Fires a ring of rose thorns all around |
| Acorn Lobber | 450 | Lobbed acorn that bursts on a crowd |
| Sprinkler Gnome | 350 | Soaks everything in range so it drifts slower; pops at max level |

Each gnome has two upgrades.

## Code

- `src/config.ts`: every tuning number (drifters, towers, economy, the path). Change the feel here.
- `src/sim/`: the whole game as pure functions of a plain `World` (`sim.ts`, `waves.ts`, `path.ts`), no Phaser. Tested.
- `src/scenes/`: `BootScene` draws every texture in code; `GameScene` draws the world and wires input, HUD, sound and achievements.
- `src/hud.ts`: the DOM HUD in `#ui` (right sidebar in landscape, bottom strip in portrait).
- `src/audio.ts`: generated WebAudio sound effects. `src/achievements.ts`: achievements from sim events.

Plan: `docs/roadmaps/gnome-pop.md`. Lore: `docs/lore/entries/the-yard/drifters.md`, `seed-shed.md`.

## Not done

- Online play: single-player for now. Co-op (shared lawn, one host running the sim) fits `@lawn/mp` since the sim is
  pure, but it would roughly double the prototype; first find out if the solo game is fun.
- One map, one targeting mode ("first"), linear upgrades.
