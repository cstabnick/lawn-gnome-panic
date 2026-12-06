# Homeward Gnome

A strand game in the Yard. Your gnome is a carrier of the Long Post: it walks parcels, letters and building stuff on its back across the Far Beds, the wild, rain-washed end of the Yard, where the old paths are gone and the gnome households have lost touch with each other. Each delivery reconnects a settlement. Every ladder, plank and rope you leave behind makes the next walk easier.

The ground is the enemy and the weight is the game. Too much load and you slow; load it high or lopsided and you sway; walk a wet slope sideways and you fall, and the parcels roll into the creek.

## Run

```
npm run dev -w games/homeward-gnome
```

Open http://localhost:5212. The first part of the world is the Pothouse Post and the Soaks, Spillford on the Spill and Cobblestair.

Tests: `npm test -w games/homeward-gnome` (pure rules, walk and input tests). Build: `npm run build -w games/homeward-gnome`.

## Play

Take a job at a post, pack the hod (Tab), walk the route, build what the route needs (B), and deliver (F). Keep the balance meter centred: lean against the sway, brace on slopes, slow down when the load shifts. Stamina runs down on the walk; rest at a shelter at dusk, which ends the day and saves the game.

### Controls

| Action | Keyboard and mouse | Gamepad | Phone (touch) |
|---|---|---|---|
| Move | WASD (camera-relative) | Left stick | Floating stick: touch the left 45 % of the screen |
| Camera | Mouse drag / wheel | Right stick | Drag the right half; pinch to zoom |
| Lean left / right | Q / E (hold) | LT / RT | Two lean pads at the bottom corners |
| Brace (slow, steady stance) | Shift (hold) | LB | Brace button next to Interact |
| Hurry | Ctrl (hold) or double-tap W | Click left stick | Push the stick hard for 0.4 s |
| Interact (pick up, deliver, climb, rest, tip hat) | F | A | Big contextual Interact button |
| Set cargo down / pick it back up | G | X | Long-press Interact |
| Pack screen (the hod) | Tab | View | Hod button in the top bar |
| Build menu | B (R rotates, LMB places, RMB or Esc cancels) | Y (B cancels) | Hammer button; drag the ghost, Rotate and Confirm buttons |
| Map and route | M | D-pad up | Map button in the top bar |
| Pause | Esc / P | Menu | Pause button |

Phone targets are at least 44 px (most 56 px), nothing depends on hover, and edge controls sit inside the safe-area insets. Checked at 390 x 844 and 844 x 390 as well as desktop. Settings are saved locally (tilt lean, grass, camera sensitivity, music and sound volume).

### The five deliveries

1. **D1 "Seed for the Shed"**: Pothouse Post to Sodbrush's Can. Learn the load, the balance and the first plank over the ditch.
2. **D2 "Planks for the Ford"**: Sodbrush's Can to Spillford, four planks across the wet meadow. Spillford builds a bridge at the ford.
3. **D3 "Clay for the Hill"**: Spillford to the Cobblestair foot camp with four fragile clay jars. Teaches careful footing and soak.
4. **D4 "A Vane for the Lookout"**: the foot camp to Cobble Top with one heavy iron casting. Teaches climbing and ropes.
5. **D5 "Weather for the Post"**: back to the Pothouse with Comfrey's weathervane. Ends at the first location.

## Dev parameters

Put these after the URL, for example `http://localhost:5212/?loc=spillford&rain=1&nosave`.

| Parameter | What it does |
|---|---|
| `?loc=soaks`, `spillford` or `cobblestair` | Start at that location |
| `?job=d1` to `d5` | Start that delivery with its cargo (earlier jobs counted as done) |
| `?day=1&clock=1100` | Set the day and the clock |
| `?rain=1` | Rain all day |
| `?god` | No falls |
| `?nosave` | No localStorage read or write |
| `?touch` | Force the touch controls |
| `?quality=0`, `1` or `2` | Graphics quality |
| `?seed=<n>` | Fixed random seed |
| `?pieces` | One piece of each of the ten kinds in a row, east of the Pothouse (view check) |
| `?hod` | A sample load on the hod (view check) |

`window.__hg` holds `{ sim, terrain, bus }` in the running game.

## Online

Not in the slice. The world state that would be shared is one JSON object, and sharing is asynchronous: other carriers' pieces appear in your world, not their walks. A live relay through `@lawn/mp` has no storage, so it cannot carry this on its own. The slice needs a Post board endpoint on the platform server first, and it would double the slice. The slice seeds six shared pieces from a file to prove the layer end to end. The save follows a signed-in player through a cloud slot (`src/cloud.ts`).

## Party slice

Planned for E3: `parcel-dash`, a 45-second race across a short wet lawn with the same lopsided stack. Not in this build yet.

## Files

| Folder | What |
|---|---|
| `src/rules/` | Pure rules: load, balance, stamina, terrain, weather, building, jobs, economy, save (no three.js, no DOM) |
| `src/world/` | Locations, terrain and water, the seeded level data |
| `src/walk/` | The loaded walk on a rig with no knees, elbows or ankles |
| `src/view/` | three.js meshes: carrier, cargo, pieces, ground, grass, water, sky, camera |
| `src/ui/` | HUD, pack screen, build menu, map, jobs, dialogue, touch controls, pause |
| `src/audio/`, `src/fx/` | Synthesized sounds, ambience and music; rain, splashes, footprints |
| `src/data/` | The Far Beds level and paint files |
| `src/main.ts`, `src/ctx.ts`, `src/input.ts`, `src/settings.ts`, `src/dev.ts` | Wiring, input, settings and dev parameters |

Design: [docs/design/homeward-gnome/README.md](../../docs/design/homeward-gnome/README.md). Plan and issues: [docs/roadmaps/homeward-gnome.md](../../docs/roadmaps/homeward-gnome.md). Contracts: [docs/roadmaps/homeward-gnome/contracts.md](../../docs/roadmaps/homeward-gnome/contracts.md).
