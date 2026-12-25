# Homeward Gnome: content

Everything the slice shows, by what it is. Prefab ids are `@lawn/prefabs` ids; "new" ones are added to
`packages/prefabs/src/catalog/homeward-gnome.ts` (one new catalog file, rules in
`docs/roadmaps/prefab-library/_common.md`). Giant yard objects are ordinary prefabs placed at `scale` 3 to 6.
Variable-length things (a rope's line, a zip cable, the ropes of a rope bridge) are drawn by the game as thin tubes
between anchor prefabs: a prefab is a fixed shape and cannot stretch, so those lines are game-side effects (the PR
says so, per the prefab rule). Everything with a fixed shape is a prefab.

## Not duplicating Gnomazon

Gnome Theft Auto's Gnomazon is a warehouse job (pick, box, tape) in an apocrypha parody, with brand boxes, a conveyor and
a drone. Homeward Gnome is a walking game in the Yard. It does **not** use the `gnomazon-*` prefabs, brand names or
orders: its cargo is plain sacks, jars, crates and letters, and its post is the Long Post. It **does** reuse the
generic GTA job parcels (`parcel-heavy`, `parcel-fragile`, `parcel-mail`, `parcel-box`), which carry no brand. The
Pigeon-Drop Couriers (apocrypha, a GTA brand that drops parcels from the air) are not reused: they belong to another
setting and are the opposite fantasy (no walk, no care). Nothing in this game refers to them.

## Cargo

| Cargo | Prefab | Mass | Flags | Used in |
|---|---|---|---|---|
| Seed sack | `soil-sack` (tint: hessian) | 3 | keepDry | D1 |
| Plank | `plank` (reused, material) | 2 | | D2, building |
| Letter | `sealed-letter` (and `soggy-letter` once soak > 1) | 0.2 | keepDry | D2, D5 |
| Mail bundle | `parcel-mail` | 1 | keepDry | D5, jobs board |
| Clay tile jar | `clay-jar` | 2 | fragile | D3 |
| Vane casting | `parcel-heavy` | 12 | heavy | D4 |
| Weather notes | `parcel-mail` | 0.8 | keepDry | D5 |
| Post sack (Nettle's letters) | `post-sack` | 4 | keepDry | depot morning |
| Rope (coil) | `rope-coil` | 1 | | building |
| Peg | `tie-down-peg` (item, scale 0.6) | 0.3 | | building |
| Stone | `stone-chunk` | 3 | | building |
| Twig bundle | `twig-bundle` | 0.5 | | building |
| Seed cake | `seed-cake` | 0.3 | food | stamina |
| Lantern | `night-shift-lantern` (hung on a hook) | 0.8 | | optional dusk light; the slice can skip it |

## Infrastructure pieces

| Piece | Built from prefabs | Reuse / new |
|---|---|---|
| Waypost | `waypost` | **new**: a stake with a little flag and a sign board; 8 `modes`, one per message glyph (mud, good path, rest, slippery, deep water, left, right, keep going). Tint = the builder's hat colour (hat = identity, canon) |
| Plank | `walk-plank` | **new**: one long board 2.4 m x 0.35 m, a knot and two nail heads at each end. (`plank` is a 0.6 m hand item; scaling it up would scale its thickness too) |
| Plank bridge | `marsh-boardwalk-deck` + `marsh-boardwalk-rail` (reused, at scale 0.5 per 1.5 m section), `tie-down-peg` at the ends | reuse |
| Stepping stones | `stepping-stone` (reused, scale 1.4) | reuse |
| Rope line | `rope-anchor-stake` at the top + a game-drawn rope + `rope-coil` at the foot | **new** `rope-anchor-stake`: a wooden stake with a rope wrapped and knotted round its head |
| Ladder | `ladder` (reused, DayG, 1.6 m; stacked as 1 or 2 sections, with the top section's lowest rungs overlapping) | reuse |
| Rope bridge | `rope-bridge-slat` repeated along a sag curve, `rope-anchor-stake` at four corners, ropes game-drawn | **new** `rope-bridge-slat`: one 0.5 m slat with two rope lashings. (`rope-bridge` is a fixed 2.35 m span; reused as-is for spans up to 2.35 m only) |
| Path segment | boardwalk: `marsh-boardwalk-deck` at ground height (scale 0.5); flags: `flagstone-path` | **new** `flagstone-path`: three flat stones in a 2 m strip, low (on `LAYER.road`) |
| Shelter | `carrier-shelter` | **new**: a lean-to of planks with a tarp roof, a bedroll inside (reuse `bedroll` placed in it), a little locker box and a post-horn sign. `lean-to-shed` (4 x 3 m, GTA Fringe tools) is the wrong look and too big. Damage stages: `worn`, `broken` |
| Zip line | `zip-anchor-post` at both ends + game-drawn cable + `zip-trolley` (held while riding) | **new** `zip-anchor-post` (a braced post with a pulley wheel and a brake block) and `zip-trolley` (a hand grip on a pulley; `uses: ['hold']`) |

Damage stages: `waypost`, `walk-plank`, `rope-anchor-stake`, `rope-bridge-slat`, `carrier-shelter` and
`zip-anchor-post` each get `worn` and `broken` stages (`PrefabDef.damage`, `setPrefabDamage`), driven by `wear`.
The reused ladder, deck and rail have none; the game shows their wear with the generic wear overlay (darker material,
a crack decal for broken) until stages are added.

## Scenery

| Thing | Prefab | Reuse / new |
|---|---|---|
| The Pothouse Post | `pothouse-post` | **new**: an upturned terracotta flower pot with a door, a round window, a brass post-horn sign and a chimney pipe |
| Job board | `notice-board` | reuse |
| Ration crate | `crate` | reuse |
| Bench | `log-bench` | reuse |
| Sodbrush's Can, Spillford homes | `watering-can` (scale 5 to 6, laid on its side for the Can) | reuse |
| Jam-jar house, boot house, tin house | `jam-jar-house`, `boot-house`, `tin-house` | **new** (one catalog row each; doors and a window, lived-in) |
| Kiln | `flower-pot` (scale 3) + `brick-chimney` | reuse |
| Post box on a stake | `long-post-box` | **new**: a small green box on a stake with a post horn |
| Sprinkler pits | `sprinkler-head` | reuse |
| Live sprinkler | `lawn-sprinkler` (scale 4; its spray arms are the spinning part) | reuse |
| Mole hills, mole | `mole-hill`, `mole` | reuse |
| Water butt at Spill Head | `water-butt` (scale 6) + `downspout-rail` (scale 4, stood up) | reuse |
| Rocks, the Stair | `garden-rock` (scale 3 to 8), `rock-garden` for dressing, `stone-chunk` scree | reuse |
| Fallen twigs, loose stones (salvage) | `twig-bundle`, `stone-chunk` | reuse |
| Lookout pinwheel | `lookout-pinwheel` | **new**: a pinwheel on a pole with a named `rotor` part to spin (`giant-pinwheel-mast` is a GTA campus mast, far too big and built) |
| Comfrey's camp | `campfire`, `camp-tripod-kettle`, `bedroll` | reuse |
| Bare Patch fence | a level `paths` entry of kind `fence` | game-side |
| Footprints, grass, water, rain | effects | game-side |

## Gear on the gnome

| Item | Prefab | Slot | Note |
|---|---|---|---|
| The hod | `carrier-hod` | back | **new**: a wooden pack frame with two shoulder straps, a footplate and lashings. Named pivots for the slots (`slot-low`, `slot-mid`, `slot-high`, `hook-l`, `hook-r`) so the game parents cargo to them. `modes`: `bare`, `covered` (oilcloth over the stack). The game calls `setEquipmentOverride('back', true)` while it is worn |
| Zip trolley | `zip-trolley` | hand (held) | only while riding a zip; `setEquipmentOverride('hand', true)` then |
| Front carry | the cargo's own prefab | between the hands | `setEquipmentOverride('hand', true)` while carrying in front |

The player's own gnome: `await loadMyGnome()` at the top of `main.ts`, `createGnomeModel(getMyGnome()?.look ??
CARRIER_LOOK)`; `CARRIER_LOOK` is a default carrier (green hat, oilcloth-brown coat). The shared seeded carriers are
drawn with `resolveLook` on their look code (or a fixed look each).

## Gnomes

| Name | Where | Role | Status |
|---|---|---|---|
| Nettle Haybale | Pothouse Post (mornings) | The Yard's postgnome; hands the town's letters to the carrier | existing entry (`the-yard/nettle-haybale.md`, snigms): add `homeward-gnome` to its games |
| Foreman Yarrow Teacup | over the Bare Patch fence | one line, heard not seen | existing (`foreman-yarrow-teacup.md`): add the game |
| Burnet Inkpot | Pothouse Post | Keeper of the Post: jobs, ration, shelter | new |
| Plantain Sodbrush | Sodbrush's Can | Seed keeper; D1 receiver, D2 giver | new |
| Sorrel Dipjug | Spillford | Ford keeper, clay-firer; D2 receiver, D3 giver | new |
| Cress Wadebucket | Spillford | Old gnome who reads the creek level | new |
| Pip | Spillford | A child who walks the player's bridges and tips its hat | new (first name only) |
| Comfrey Flintpail | Cobblestair | Weather-watcher; D3, D4 receiver, D5 giver | new |
| Teasel Ropewell, Madder Pegbag, Vetch Lanternby | seeded shared pieces | Other carriers of the Long Post, never met | new |

Sample lines (one per delivery state; full lines are the content issue's job, after the lore pass):

- Burnet Inkpot, first job: "Three sacks of seed for Sodbrush. Keep them dry and keep yourself upright, in that order."
- Plantain Sodbrush, on a Hat off delivery: "Dry as a biscuit. I'll plant one row for you."
- Sorrel Dipjug, two planks of four: "Half a bridge is still more than we had."
- Cress Wadebucket, rain: "Ankle and rising. I'd wait, but I'm not you."
- Comfrey Flintpail, at the top: "Wind's from the Soaks. It'll be on your left all the way down. Lean into it."

## Achievements

Game id `homeward-gnome`, `gameTitle` "Homeward Gnome". Every reward is a new prefab (all the obvious existing courier
and travel items are already rewards of other achievements; the test forbids sharing).

| id | Title | Condition | Reward (slot, new prefab) | Exclusive |
|---|---|---|---|---|
| `homeward-signed-for` | Signed For | Complete any delivery | head, `post-carrier-cap`: a soft peaked cap with a brass post-horn badge | no |
| `homeward-dry-seed` | Dry as a Biscuit | Deliver D1 with every sack at soak 0 and condition 100 % | neck, `seed-packet-pendant`: a tiny paper seed packet on a string | no |
| `homeward-steady-hands` | Steady Hands | Deliver the clay jars (D3) with no item under 100 %, in rain or after it | hand, `clay-tile-trowel`: a small pointing trowel (uses `hold`) | no |
| `homeward-well-trodden` | Well Trodden | Your pieces get 10 hat-tips (`target: 10`, `increment` per tip) | back, `waypost-pennant-pack`: a little pennant on a pole that sticks up from the back | no |
| `homeward-down-the-line` | Down the Line | Ride a zip line end to end carrying 10 kg or more | neck, `pulley-wheel-pendant`: a brass pulley wheel on a cord | no |
| `homeward-before-dark` | Home Before Dark | All five deliveries in one in-game day, then rest at the Pothouse before night | head, `dusk-lantern-hood`: a hood with a tiny lit lantern hanging at the brim | yes |

Wiring: one `createAchievementTracker({ game: 'homeward-gnome', ui })` after `loadMyGnome()`; `unlock` from the
delivery-complete event (with its grade and item report), `increment('homeward-well-trodden')` from the hat-tip event,
`unlock('homeward-down-the-line')` from the zip-arrive event with the load mass.

## Lore to record later (not written yet)

The planner's lore issue writes these after `npm run lore -- find <word>` for each (none of them hit today except the
existing Yard gnomes):

- **Setting row**: add `homeward-gnome` to `the-yard` in `docs/lore/settings.md`.
- **Ruling**: the Far Beds are a quiet corner of the Yard: the Yard's loud tone holds in town; out here the tone is
  quiet and the mowers are far away. (A departure scoped to one place, so a ruling.)
- **Places**: the Far Beds, the Pothouse Post, the Soaks, the Spill, Spill Head, the Ford, the Narrows, Spillford,
  Sodbrush's Can, Cobblestair (the Scree, the Stair, the Saddle, Cobble Top), the Post Path; later regions the Slough
  and Wormcast, the Clippings and Knotwell, the Heap and Heaptop, the Lily Basin. The Garden Gate exists
  (`garden-gate.md`): add this game and the post box on the gate.
- **Faction**: the Long Post (the Yard post office's outward round; carriers, the hod, hat-tips).
- **Terms**: the Long Wet (the rain that washed out the Post Path), carrier, hod, hat-tip, "joined the Post".
- **People**: Burnet Inkpot, Plantain Sodbrush, Sorrel Dipjug, Cress Wadebucket, Pip, Comfrey Flintpail, Teasel
  Ropewell, Madder Pegbag, Vetch Lanternby. Existing: Nettle Haybale and Foreman Yarrow Teacup (add the game).
- **Loose threads** (list them in the entries, never answer): why no mower comes to the Far Beds; who writes the
  letters "to the gnome at the Gate"; what is past the Gate.
- Check against canon: no Tall Ones on screen (the downspout and water butt are their traces); gnomes chip, never
  bleed; the hat-tip leans on "a gnome's hat is who they are".
