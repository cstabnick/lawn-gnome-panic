# Homeward Gnome

A strand game in the Yard. The player's gnome is a carrier of the Long Post: it walks parcels, letters and building
stuff on its back across the Far Beds, the wild, rain-washed end of the Yard, where the old paths are gone and the
gnome households have lost touch with each other. Each delivery reconnects a settlement, and every ladder, plank and
rope the carrier leaves behind makes the next walk easier, for this gnome and later for other players' gnomes.

Working title: **Homeward Gnome** (one pun, on "homeward bound"). Game folder when built: `games/homeward-gnome`.
Setting: `the-yard` (a quiet corner of it; see "Lore to record" in [content.md](content.md)).

| File | What |
|---|---|
| [mechanics.md](mechanics.md) | Load and balance, stamina, terrain, weather, building, deliveries, economy, the tuning list |
| [world.md](world.md) | The first three locations in full, then the later regions and the far end |
| [walk-and-animation.md](walk-and-animation.md) | The loaded walk on a rig with no knees, elbows or ankles, through `@lawn/procedural` |
| [content.md](content.md) | Cargo, pieces, prefabs (reused and new), gnomes, achievements, lore names to record |
| [slice-plan-notes.md](slice-plan-notes.md) | Every slice feature by area, with acceptance criteria: the planner's input |

## Pitch

The ground is the enemy and the weight is the game. A gnome 0.9 m tall crosses a garden where a puddle is a lake, a
creek is a river and a rock garden is a mountain, with a stack of parcels strapped to a wooden pack frame. Too much load
and it slows; load it high or lopsided and it sways; walk a wet slope sideways and it falls, and the parcels roll into
the creek. The player reads the land, picks a route, and builds what the route needs: a plank over a gap, a rope down a
bank, a ladder up a ledge, a zip line off a rock. Those pieces stay in the world, wear in the weather, and later show up
in other players' worlds, where they can use them and tip their hat to whoever built them.

## Fantasy

Being the gnome who keeps the Far Beds connected. It is lonely, slow, and beautiful: rain on the long grass, the creek
loud after a storm, a lantern in a shelter at dusk. Arriving matters: the receiving gnome comes out, takes the parcel,
says something small and real, and the settlement lights up on the Post map.

## Core loop

1. **Take a job** at a depot or settlement post: cargo, destination, a named gnome, a par time, a condition target.
2. **Pack the hod**: place each item on the pack frame (low, mid, high tiers, two side hooks) or in the hands. Weight
   and placement set speed, sway and stamina use. Materials for building are cargo too, so every plank carried is weight.
3. **Plan the route** on the map: the terrain tint shows slope, mud and water; wayposts and known pieces show up.
4. **Walk it**: keep the balance meter centred (lean, brace, slow down), watch stamina, read the ground, avoid deep
   water and steep wet slopes. Weather changes the ground under you.
5. **Build** where the route is bad: ghost preview, snap, cost in carried materials, a short build time.
6. **Deliver**: condition and time give a grade, acorns and Trust. The settlement joins the Post.
7. **Rest** at a shelter at dusk: the day ends, weariness clears, the game saves. The next day's weather rolls.

## Slice goal

One evening of play (30 to 45 minutes) that proves the loaded walk is fun on its own:

- The first part of the world: **Pothouse Post and the Soaks**, **Spillford on the Spill**, **Cobblestair**.
- 5 deliveries in order, teaching load, balance, water, fragile cargo, climbing and the zip line.
- 10 buildable pieces (waypost, plank, plank bridge, stepping stones, rope line, ladder, rope bridge, path segment,
  shelter, zip line), with durability and weathering.
- Stamina, a 24-minute day with dawn and dusk, rain that makes mud and raises the creek, wind on the heights.
- A serialisable `WorldState` with a "shared" layer of pieces seeded from a file, so online sharing later is a
  transport problem, not a redesign.
- Desktop, gamepad and phone controls. 6 achievements with cosmetic rewards. The player's own gnome.
- A party slice, `parcel-dash` (see below).

## Controls

Design rule: one hand moves, the other hand balances. Every action has a key, a pad button and a touch target.

### Desktop (keyboard and mouse)

| Action | Key |
|---|---|
| Move | WASD (camera-relative) |
| Camera orbit / zoom | Mouse drag (right button or any button with pointer lock off) / wheel |
| Lean left / right (counter the sway) | Q / E (hold) |
| Brace (slow, steady, wide stance) | Shift (hold) |
| Hurry (faster, costs stamina and balance) | Ctrl (hold) or double-tap W |
| Interact (pick up, deliver, climb, grab rope, ride zip, rest, tip hat) | F |
| Set cargo down / pick it back up | G |
| Pack screen (the hod) | Tab |
| Build menu | B; then mouse moves the ghost, R / wheel-click rotates, LMB places, RMB or Esc cancels |
| Map and route | M |
| Pause | Esc / P |

Gamepad (`@lawn/gamepad` `firstPad()`): left stick move, right stick camera, LT / RT lean, LB brace, click left stick
hurry, A interact, X set down, Y build, B cancel, View pack screen, Menu pause, D-pad up map.

### Phone (touch)

All targets at least 44 px (most 56 px), nothing on hover. Insets: every edge-anchored control sits inside
`env(safe-area-inset-*)` plus 8 px.

| Action | Touch |
|---|---|
| Move | Floating stick: touch anywhere in the left 45 % of the screen; the stick base appears under the thumb (120 px ring). Push past 80 % of the ring to walk at full pace |
| Camera | Drag in the right half outside the buttons; pinch to zoom |
| Lean | Two lean pads, 64 x 64 px, at the bottom corners above the stick and action zones (portrait), or at the inner lower edges (landscape). Hold the pad on the side you want to lean to. Optional: tilt the phone (off by default, in Settings) |
| Brace | Hold button (56 px) next to Interact |
| Hurry | Push the stick hard and hold 0.4 s (a ring glows) |
| Interact | One big contextual button (72 px) that names the action: "Pick up", "Deliver", "Climb", "Rest", "Tip hat" |
| Set down / pick up | Long-press Interact (0.5 s) |
| Pack screen | Hod button in the top bar: a bottom sheet with the frame drawn as slots; drag an item into a slot; "Auto-pack" button |
| Build | Hammer button: a bottom sheet with the pieces as 64 px icons (cost and "can't afford" shown). The ghost appears 2 m ahead of the gnome; drag on the ground to move it, a Rotate button turns it 45°, a second touch drags the far end of spans (bridge, rope, zip). Confirm (green) and Cancel buttons, 56 px |
| Map | Map button in the top bar; tap a point to set a route marker |

Layout: portrait puts the stick zone bottom-left, a vertical column of Interact, Brace, Build bottom-right, the
balance arc top-centre under the top bar, stamina as a ring around the Interact button. Landscape puts the action column
on the right edge and the stick zone on the left third. Checked at 390 x 844 and 844 x 390 as well as desktop.

## Online (designed, not in the slice)

The slice is single-player, but all the world state that would be shared is one JSON object (`WorldState`, see
[mechanics.md](mechanics.md#world-state)). Sharing is **asynchronous**: other carriers are never live in your world;
their pieces are. `@lawn/mp` is a live relay with no storage, so it does not carry this on its own. The plan:

1. Own pieces sync through a `@lawn/cloudsave` slot in `merge` mode (pieces only grow; durability takes the newest).
2. A small "Post board" endpoint on the platform service (`packages/platform-server`) takes each carrier's recent
   pieces and hands every player a sample of other carriers' pieces per region (cap 30 per region, rated ones first).
   They merge in as `origin: 'shared'`. Hat-tips go back as counters.
3. Optional later: a live mode through `@lawn/mp` (add `homeward-gnome` to `GAMES`, 1-8 players, drop-in, one browser
   hosts) where carriers in the same region see each other walk and can hand cargo over. Pieces still go through the
   Post board, so live and async agree.

Why not now: it doubles the slice and needs a server endpoint. The slice seeds 6 shared pieces from a file to prove the
layer (rendering, use, hat-tip, wear) end to end.

## Party slice

`parcel-dash`: 45 s, four carriers start at the Pothouse Post with the same lopsided stack and race across a short wet
lawn to a gnome on the far side; one verb (walk the load: the stick steers and slowing down steadies you), a fall drops
you back at the last waypost. Places by finish time, then by distance left. Built from the game's pure `load`,
`balance` and `terrain` modules. It is planned for the epic after the core (see [slice-plan-notes.md](slice-plan-notes.md)),
and added to the backlog in `packages/party/README.md` then.

## Out of scope for the slice

- Any online code (designed above only), a Post board server, live co-op.
- Later regions (mud flat, hedge maze, compost mountain, the Garden Gate) beyond their outlines in [world.md](world.md).
- Vehicles of any kind (a wheelbarrow or snail cart is a later idea), creatures that attack. The only hazards are
  terrain, water and weather; pests may be scenery that wants something (canon) but does not fight.
- Free-text signs (wayposts use 8 fixed messages, so nothing needs moderation), voice, cutscenes.
- A story beyond one line per delivery and per gnome; the far end stays a loose thread.
