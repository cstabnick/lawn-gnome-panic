# Homeward Gnome: mechanics

Units: metres, seconds, kilograms, radians. The gnome is about 0.9 m tall with the hip pivot at 0.30 m
(`packages/gnome/src/anatomy.ts` is the source of truth; the numbers below scale with `HIP_H`). World metres are gnome
metres: a 6 m creek is a garden trickle you could step over. Every number in CAPS is in the tuning list at the end and
lives in one `config.ts`. All rules are pure functions of plain data (no three.js), so they unit-test and the party
slice reuses them.

## 1. Load

### The hod

The carrier wears a hod: a wooden pack frame (new prefab `carrier-hod`, worn in the `back` slot; the game overrides the
customizer's back item while it is on). Cargo goes in **slots**:

| Slot | Count | Position on the frame (x side, y up from hip, z back) | Holds |
|---|---|---|---|
| `low` | 1 | (0, 0.05, 0.22) | anything up to 12 kg |
| `mid` | 1 | (0, 0.30, 0.24) | up to 10 kg |
| `high` | 1 | (0, 0.55, 0.26) | up to 6 kg |
| `hookL` / `hookR` | 2 | (±0.22, 0.20, 0.12) | up to 4 kg each; ropes, sacks, a lantern |
| `hands` | 1 | (0, 0.20, -0.30) in front | one item up to 10 kg; blocks lean arms, ladders and ropes |

A slot holds one item, or a stack of the same kind up to the slot's mass limit (planks stack, letters bundle).
**Auto-pack** sorts by mass: heaviest low, then mid, hooks paired by mass, the lightest high, fragile never on hooks.

### Load ratio and speed

- Cargo mass `M` = sum of item masses. Load ratio `r = M / CAP_COMFORT` (15 kg).
- `r <= 1`: no speed penalty. `1 < r <= 2`: speed × `1 - OVERLOAD_SLOW * (r - 1)` (0.5 at r = 2). `r > 2` (over 30 kg):
  the gnome cannot stand up with it; the pack screen refuses and says so.
- Walking speed `v = WALK_SPEED * terrain.speed * slopeFactor * loadFactor * mode`, with `mode` = 1 walk,
  `HURRY_MUL` hurry, `BRACE_MUL` brace.

### Centre of mass

`com = (GNOME_MASS * GNOME_COM + Σ m_i * p_i) / (GNOME_MASS + M)` in the gnome's frame. Three numbers drive the balance:

- `comHeight` = com.y above the feet (higher load: more sway).
- `comSide` = com.x (lopsided hooks lean you constantly one way: a static offset the player must hold against).
- `comFore` = com.z (back load pitches you back on a climb and forward on a descent; a front carry offsets it).

## 2. Balance

Two independent axes, pitch `p` (fore-aft) and roll `q` (side to side), each a spring the gnome holds upright, pushed by
the world and helped by the player. Per axis, every fixed step (1/60 s):

```
a      = A0 * (1 + LOAD_A * r * comHeight / GNOME_COM)   // how hard the load tips you
k      = K0 * staminaFactor * (brace ? BRACE_K : 1)       // how hard the gnome rights itself
staminaFactor = 0.55 + 0.45 * stamina / 100
θ''    = (a - k) * θ + a * θoffset - D * θ' + disturb + LEAN_U * input
```

`θoffset` is the static offset from the COM (`atan2(comSide, comHeight)` for roll, `atan2(comFore, comHeight)` for
pitch). `input` is -1..1 (lean buttons for roll; pitch has no button: slowing down and bracing right it). The system is
stable while `k > a`: fresh, light and braced is solid; tired, heavy and tall-loaded is a knife edge.

Worked numbers with the defaults: unloaded, `a` 6 against `k` 20. A comfortable 15 kg (r 1, com about 0.52 m): `a` 13,
still stable fresh, unstable once stamina falls under about 20. A full 30 kg (r 2): `a` about 21, unstable even fresh
unless braced (`k` 40). So: a normal load is safe if you manage stamina, an overload only moves at brace pace.

Disturbances (each a term in `disturb`, roll and pitch):

| Source | Roll | Pitch |
|---|---|---|
| Side slope | `SLOPE_D * sin(sideSlope)` | |
| Along slope | | `SLOPE_D * sin(alongSlope)` (uphill tips back with a back load; downhill tips forward) |
| Ground roughness | noise × `terrain.bump * v` | same |
| Turning | `TURN_D * v * yawRate` | |
| Speed change | | `ACC_D * accel` |
| Wind | `WIND_D * windSide * (1 + stackHeight)` | `WIND_D * windAhead * 0.5` |
| Current (in water) | `CURRENT_D * current * depth` toward downstream side | |
| Wet slope | `terrain.slip` × noise when slope > `SLIP_SLOPE` | same |

States from `|θ|` on either axis:

| `|θ|` | State | What happens |
|---|---|---|
| < `WOBBLE` (0.22) | steady | meter green |
| `WOBBLE` to `STUMBLE` (0.42) | wobble | meter amber, the hod creaks, arms go out (if free), speed × 0.8 |
| > `STUMBLE` | stumble, `STUMBLE_T` (0.6 s) | speed 0, the gnome windmills. Correct input (lean the right way or brace) during the window and `|θ|` back under `STUMBLE` recovers; else fall |
| > `FALL` (0.65) at any time | fall | see below |

**Fall**: the gnome tips over (animation, 1.6 s to get up). Every item in `high`, the hooks and the hands comes off
(the low and mid slots hold unless the fall is from height). Items scatter `0.5-2 m` downhill, roll on slopes over
`ROLL_SLOPE`, and float downstream on water at the current's speed until they snag on a bank or stone. Each spilled item
takes damage `fragility * FALL_DMG`. The gnome takes a **chip** (clay: no blood, canon). Spilled items wait in the world
to be picked up again; items lost in deep water are "lost parcels" that wash up downstream (and, online later, can turn
up in another carrier's world as a lost parcel to return).

**Drops**: stepping off a ledge of `h` metres: `h < 0.5` nothing, `0.5-1.2` a jolt (`θ` kick of `0.3 * r`),
`1.2-3` a fall plus a chip, `> 3` a fall, two chips, and every slot spills.

## 3. Stamina and weariness

- `stamina` 0..`staminaMax`. `staminaMax = 100 - weariness`.
- Drain per second while moving: `S_MOVE * (1 + S_LOAD * r) * (1 + S_UPHILL * max(0, grade)) * terrain.drain *
  (hurry ? HURRY_DRAIN : 1)`. Climbing a ladder or rope: `S_CLIMB` per second. Holding a lean: `S_LEAN` per second.
- Regen per second: `S_REST` standing still with the load set down, `S_STAND` standing with it on, `S_AMBLE` walking on
  flat ground at under half speed with `r < 0.5`.
- At 0: speed × 0.5, no hurry, and `staminaFactor` bottoms out, so `k` sinks under `a` for any real load: you will fall.
- **Weariness** (0..60) rises `W_HOUR` per in-game hour on the move and `W_CHIP` per chip. Only resting at a shelter
  clears it (and the chips). Food (a `seed-cake`) restores `FOOD_STAMINA` but does not touch weariness.

## 4. Terrain

The ground is a heightmap (`@lawn/level` document per location: base generator, `stamps`, `paths` of kind `water`) plus
a **ground type grid** at 1 m cells (painted in the level's `data.ground`) and a **wetness grid** at 4 m cells (weather).

| Type | speed | drain | bump | slip | Notes |
|---|---|---|---|---|---|
| `grass` (short) | 1.00 | 1.0 | 0.10 | 0.10 | |
| `longgrass` (wet lawn) | 0.80 | 1.2 | 0.20 | 0.20 | hides sprinkler pits and holes until close |
| `soil` | 0.90 | 1.1 | 0.15 | 0.15 | becomes `mud` when wetness > `MUD_WET` |
| `mud` | 0.50 | 1.8 | 0.35 | 0.30 | stride shortens; standing still sinks you (`MUD_SINK` per s, slows the first step out) |
| `gravel` | 0.90 | 1.1 | 0.30 | 0.10 | |
| `rock` | 0.85 | 1.2 | 0.15 | 0.15 dry / 0.50 wet | |
| `moss` | 0.80 | 1.1 | 0.10 | 0.45 | slippery on any slope |
| `shallow` water, depth < 0.15 | 0.60 | 2.0 | 0.30 | 0.25 | current push; `low` slot stays dry |
| `wade`, 0.15 to 0.35 | 0.35 | 2.5 | 0.40 | 0.35 | strong push; paper and seed in `low` soak |
| `deep`, > 0.35 | n/a | | | | not walkable: stepping in is a fall and the current takes you to the next bank |
| `built` (plank, path, bridge deck) | 1.15 | 0.8 | 0.00 | 0.05 | the reward for building |

Slope (from the heightmap normal; "wet" means wetness > `MUD_WET`):

| Grade | Effect |
|---|---|
| < 8° | none |
| 8° to 20° | speed × `1 - SLOPE_SLOW * (deg - 8)`; stamina by `S_UPHILL` |
| 20° to 32° (20° to 25° wet) | **steep**: speed × 0.4, the gnome leans into it, slip noise large; a sideways walk here is the classic fall |
| > 32° (> 25° wet) | **too steep**: the gnome slides back to the last safe cell. Needs a rope line or ladder |
| A step up of 0.12 to 0.5 m | a **step-up** (0.6 s, costs stamina, impossible with hands full over 0.35 m) |
| A ledge over 0.5 m | needs a ladder or rope |

## 5. Weather and the day

- **Day**: `DAY_LEN` 24 real minutes. Dawn 0-2 min, day 2-19, dusk 19-22, night 22-24 and on (the clock stops at
  night until the gnome rests; night is walkable but the ground tint and the type hints are hidden and `bump` doubles).
- **Weather** per day comes from `(seed, day)`: a list of spells, each `clear`, `overcast`, `drizzle` or `rain`, 3 to 8
  minutes long, plus a wind level 0..1 with gusts. Day 1 of the slice is scripted: clear morning, drizzle mid-day,
  rain at the start of the Spillford delivery, clear dusk.
- **Wetness** per 4 m cell: rises `RAIN_WET` per s in rain (half in drizzle, a third under tree or hedge cover), falls
  `DRY_RATE` per s in clear weather (half in shade). Drives mud, wet rock, moss slip, and the wet-slope limits.
- **The creek** rises with smoothed rainfall: `level = base + CREEK_RISE * rain60` (a 60 s moving average). A risen
  creek turns `wade` into `deep`, covers stepping stones (they become `moss`-slippery), and its current doubles.
- **Wind**: direction plus strength, × `(1 + y / WIND_HEIGHT)` with height above the creek. Gusts are 1-3 s pulses with
  a 1 s audio and grass-wave warning. Rope bridges sway with it.
- **Cargo and rain**: paper and seed items gain `soak` at `SOAK_RATE` in rain unless covered (the hod's oilcloth cover,
  a pack-screen toggle that adds 0.5 kg). Soak over 1 ruins a letter's grade but never the delivery.

## 6. Building

Materials are cargo: they weigh what they weigh and use hod slots. Sources: the depot gives a daily ration, settlements
sell them at Trust 2, and the world has salvage (fallen twigs, loose stones) to pick up.

| Material | Mass | Stack per slot |
|---|---|---|
| plank | 2.0 | 4 |
| rope (coil) | 1.0 | 3 |
| peg | 0.3 | 8 |
| stone | 3.0 | 3 |
| twig bundle | 0.5 | 6 |

| Piece | Cost | Placement rule | Wear (durability) | Weathering / day | Effect |
|---|---|---|---|---|---|
| Waypost (flag) | 1 twig | flat-ish ground | 20 | 1 | One of 8 fixed messages, a map pin, respawn point after a fall in water |
| Plank | 1 plank | span ≤ 2.2 m, ends within 0.5 m height, both ends on ground | 40 | 2 | Walk a gap, a puddle or a soft patch |
| Plank bridge | 3 plank, 2 peg | span ≤ 5 m, ends within 1 m | 80 | 2 | Railings: roll disturbance halved on it |
| Stepping stones | 3 stone | a line ≤ 4 m across water ≤ 0.3 m deep | 120 | 0 (submerged and slippery when the creek rises over them) | Turns `wade` into a dry hop path |
| Rope line | 1 rope, 1 peg | top anchor on ground, line ≤ 8 m, slope ≤ 70° | 50 | 2 | Climb or descend a too-steep slope; no slip while holding; hands must be free |
| Ladder | 2 plank | base on ground, top on a ledge 0.5-3 m | 60 | 1 | Climb a ledge; hands free; load over `LADDER_MAX_R` refuses |
| Rope bridge | 2 rope, 2 plank, 4 peg | span ≤ 12 m, ends within 2 m | 70 | 3 | Crosses deep water and gaps; sways with wind and with your roll |
| Path segment | 2 plank (boardwalk) or 2 stone (flags) | 2 m long, chains to the previous segment end, slope ≤ 20° | 100 | 1 | `built` ground: fast, dry, no mud; restores a broken stretch of the old Post Path |
| Shelter | 4 plank, 2 rope, 1 twig | flat 3 x 3 m | 150 | 1 | Rest (ends the day, clears weariness and chips, saves), a shared locker (store cargo for later) |
| Zip line | 3 rope, 2 peg | two anchors 8-40 m apart, drop 5 %-30 %, clear line | 60 | 2 | One-way ride with cargo; faster with more load; brake by holding back |

- **Ghost**: the selected piece follows the aim point (mouse, or 2 m ahead on touch), snapped to a 0.5 m grid and 45°
  turns; spans snap their far end to the nearest valid ground. Green when valid; red with one reason line ("Span too
  long: 6.1 / 5 m", "Need 1 more plank", "Too steep for a path"). Build time: `BUILD_T` per piece (1-3 s, a hammer loop).
- **Wear**: each use costs `0.1 + 0.2 * r` wear; weathering per in-game day is doubled in a day with rain. At 0 a piece
  is **broken**: drawn damaged (prefab damage stage), unusable, and salvaging gives back half its cost. **Repair**: one
  of its cheapest material restores 50 %.
- **Hat-tips**: walking up to someone else's piece and pressing Interact tips your hat (once per piece per day). A piece
  with `TIP_WELL_LOVED` (5) tips weathers at half rate. In the slice, settlement gnomes who walk your pieces tip them too.

## 7. Deliveries

- A **job**: cargo items, pickup, receiver (a named gnome at a settlement), par time in in-game minutes, and flags
  (`fragile`, `keepDry`, `heavy`). Jobs come from the depot board and from receivers ("take this back to the Post").
- **Grade** on delivery from condition (mean item condition, soak counts for paper) and time vs par:
  - **Hat off** (best): condition ≥ 90 % and time ≤ par.
  - **Many thanks**: condition ≥ 70 %, or ≥ 90 % but late.
  - **Thanks**: anything delivered.
  - A ruined item (condition 0) is still handed over: "Thanks" at best.
- **Pay**: acorns `= base * gradeMul` (1.0, 0.7, 0.4), paid into the player's Oakcount (`@lawn/oakcount` `earnAcorns`),
  so a carrier's wages show up in Club Gnome.
- **Trust** per settlement, 0..5: `+2` Hat off, `+1` Many thanks, `+0` Thanks. Trust 1 lights the settlement on the
  Post map ("joined the Post"); 2 opens its material stall; 3 lends its shelter; 4 gives a gift (a cosmetic or food);
  5 shares its own route pieces (pre-placed pieces on its edge appear).
- **Lost cargo**: a fallen parcel left behind can be picked up by anyone; returning a lost parcel to its receiver
  counts as a delivery at "Many thanks".

## 8. Economy

Small on purpose. Acorns buy materials and food at the depot and at stalls; materials are the real limiter, by weight.

| Item | Price (acorns) |
|---|---|
| plank | 3 |
| rope | 4 |
| peg (x4) | 2 |
| stone | 2 |
| twig bundle | 1 |
| seed cake | 2 |
| oilcloth cover | 10 (once) |

Depot daily ration: 2 planks, 1 rope, 4 pegs, 2 twigs. Delivery base pay: 10-30 acorns. A full slice run earns about
100-140 acorns: enough for two or three ambitious builds, not for building everywhere.

## 9. World state

One JSON object, versioned, under 64 KB for the slice. Saved to localStorage `homeward.world.v1` on rest; later a
`@lawn/cloudsave` slot. It is the only thing online sharing would touch.

```ts
interface WorldState {
  v: 1;
  seed: number;
  day: number;
  clock: number;                   // seconds into the day
  weather: { spells: Spell[]; wind: [number, number] };
  wetness: number[];               // 4 m cells, row-major per location, 0..1, quantised to 0.05 on save
  pieces: Piece[];                 // mine and shared
  loose: LooseItem[];              // spilled and lost cargo lying in the world
  jobs: { active: JobId | null; done: Record<JobId, Grade> };
  trust: Record<SettlementId, number>;
  carrier: { pos: Vec3; stamina: number; weariness: number; chips: number; hod: HodSlots; oilcloth: boolean };
  pathRepair: Record<PathStretchId, number>;  // 0..1 restored, per stretch of the old Post Path
}

interface Piece {
  id: string;                      // uuid
  kind: PieceKind;                 // 'waypost' | 'plank' | 'plankBridge' | 'stones' | 'rope' | 'ladder' | 'ropeBridge' | 'path' | 'shelter' | 'zip'
  loc: LocationId;
  a: Vec3; b?: Vec3; rot: number;  // anchor(s) in world metres; spans have both ends
  msg?: number;                    // waypost message 0..7
  wear: number;                    // current durability
  builtDay: number;
  by: { id: string; name: string; look?: string }; // carrier id, display name, gnome look code
  origin: 'mine' | 'shared';
  tips: number;                    // hat-tips received
  tippedDay?: number;              // the day I last tipped it (shared pieces)
  locker?: ItemStack[];            // shelters only
}
```

Rules: pieces are validated on load with the same placement rules as building (a shared piece that no longer fits the
terrain is dropped); `id` is the merge key; `wear` merges as the newest write; `tips` merges as a max.

## 10. Tuning list

| Name | Default | What |
|---|---|---|
| `HIP_H` | 0.30 | hip pivot height (from anatomy.ts) |
| `GNOME_MASS` | 10 | kg |
| `GNOME_COM` | 0.40 | gnome's own COM height |
| `CAP_COMFORT` | 15 | kg, r = 1 |
| `CAP_MAX_R` | 2.0 | r above which the gnome cannot lift |
| `OVERLOAD_SLOW` | 0.5 | speed loss per r over 1 |
| `WALK_SPEED` | 1.6 | m/s, unloaded, flat grass |
| `HURRY_MUL` / `HURRY_DRAIN` | 1.4 / 2.0 | |
| `BRACE_MUL` / `BRACE_K` | 0.5 / 2.0 | |
| `A0` | 6.0 | base tipping |
| `LOAD_A` | 0.9 | how much load and its height add to tipping |
| `K0` | 20.0 | base righting |
| `D` | 4.0 | damping |
| `LEAN_U` | 5.0 | player lean strength |
| `SLOPE_D` | 3.0 | |
| `TURN_D` | 0.8 | |
| `ACC_D` | 0.6 | |
| `WIND_D` | 2.5 | |
| `CURRENT_D` | 6.0 | |
| `SLIP_SLOPE` | 12° | slope where slip noise starts |
| `WOBBLE` / `STUMBLE` / `FALL` | 0.22 / 0.42 / 0.65 | rad |
| `STUMBLE_T` | 0.6 | s recovery window |
| `GETUP_T` | 1.6 | s |
| `FALL_DMG` | 40 | condition lost × fragility |
| `ROLL_SLOPE` | 10° | spilled items roll above this |
| `S_MOVE` | 1.2 | stamina/s base drain |
| `S_LOAD` | 1.5 | |
| `S_UPHILL` | 3.0 | per unit grade |
| `S_CLIMB` | 6.0 | |
| `S_LEAN` | 1.0 | |
| `S_REST` / `S_STAND` / `S_AMBLE` | 12 / 6 / 3 | regen per s |
| `W_HOUR` / `W_CHIP` | 4 / 10 | weariness |
| `FOOD_STAMINA` | 40 | |
| `SLOPE_SLOW` | 0.025 | per degree over 8 |
| `STEEP_DEG` / `TOO_STEEP_DEG` | 20 / 32 | dry |
| `WET_STEEP_DEG` / `WET_TOO_STEEP_DEG` | 20 / 25 | wet |
| `STEP_UP_MAX` | 0.5 | m |
| `MUD_WET` | 0.4 | wetness where soil becomes mud |
| `MUD_SINK` | 0.05 | m/s, max 0.12 |
| `DAY_LEN` | 1440 | s |
| `RAIN_WET` / `DRY_RATE` | 0.02 / 0.003 | per s |
| `CREEK_RISE` | 0.18 | m at full rain |
| `WIND_HEIGHT` | 6 | m |
| `SOAK_RATE` | 0.01 | per s in rain, uncovered |
| `BUILD_T` | 1.0-3.0 | s per piece (per piece kind) |
| `TIP_WELL_LOVED` | 5 | tips for half weathering |
| `LADDER_MAX_R` | 1.2 | |
| `ZIP_SPEED` | 4 + 3 r | m/s, terminal on the line |
| piece costs, wear, weathering | table §6 | |
| prices, ration, pay | §8 | |
