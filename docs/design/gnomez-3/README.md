# GnomeZ 3: design

Status: design only. Nothing is built yet. This is the document the first roadmap (`docs/roadmaps/gnomez-3*.md`, written
by the decompose skill) will be cut from.

## What it is

GnomeZ 3 is online, third-person 3D survival as a gnome, in a very large, randomly generated country of Tall One gardens
sealed off by **the Long Fence**. Underneath it runs a mass-scale simulation of thousands of gnomes, goblins, Hatless and
critters: they scavenge, trade, betray, found settlements, go to war and claim land whether or not a player is near.
The player is one gnome in it. You can play one life for weeks, drop into a hopeless spawn to see how far you get, or
step out, let the wars run for a season, and drop back in to a changed world.

**The name.** DayG was the first zombie game, Dead Grid the second, so this is the third. Nobody in the world knows why
it is called 3. That is on purpose (a loose thread in the lore, see [Lore](#lore)).

## Pillars

1. **The sim is the game.** The backend is always a mass-scale simulation. The player is a participant, never the
   centre. Everything the player can do, an NPC can also do (and the other way round, where it makes sense).
2. **Huge but not empty.** DayZ-sized or larger, and full of people. You should never walk ten minutes without seeing
   smoke, a caravan, a herd, a camp or a body.
3. **Random every time, with landmarks you can count on.** The map and its layout are random, but the big scripted
   places always exist, are always reachable, and unpack differently each world.
4. **Heavy, free movement and GTA driving.** Free movement with weight. Driving is Gnome Theft Auto's Casual model.
5. **Ambient horror.** DayG's dread: sound, night, fog, the Hatless as a presence before they are a threat.
6. **Endless survival.** No win screen. Winning is stability; losing should still be fun to watch and to retell.
7. **As small or as large as you want.** A lone scavenger, a faction leader, or an observer skipping time and watching
   nations rise and fall.

## Where it comes from

GnomeZ 3 is a **fork**, not a coupling. It copies what it needs from Dead Grid, DayG and Gnome Theft Auto into its own
folder and owns it from then on. Those games are not edited for it and do not have to stay in step with it. Each forked
file starts with a line naming its origin (`// Forked from games/dead-grid/assembly/sim.ts at <sha>`). Code that is
already a shared package is used as a package.

| From | What GnomeZ 3 takes | How |
|---|---|---|
| **Dead Grid** | The WASM kernel and its balance (hordes, infection, Prisoner's Dilemma encounters, reputation, factions, republics, territory, war, economy, industry, research, herds, taming). The open-world pipeline: macro world, regions, settlements, road graph, lots, floor plans, chunk store, deltas, summaries, window streamer, tiered sweep and visits. The headless tooling: scenarios, Lab ML optimizer, history graphs. | Fork `assembly/`, `src/world/`, `src/sim/` |
| **DayG** | Ambient horror: the tension number and music layers (`src/audio/tension.ts`, `layers.ts`), the wind bed (`bed.ts`), the voice budget (`voices.ts`), radios (`radio.ts`), event sounds. The Hatless model built from the gnome model (`src/scene/hatless.ts`). Vignettes and lore notes as a pattern (`scene/vignettes.ts`, `sim/loreNotes.ts`). The simulation-LOD design (`docs/design/dayg/simulation-lod.md`) and survival design notes. | Fork the audio and scene modules; reuse the design docs as reference |
| **Gnome Theft Auto** | Driving, exactly: `@lawn/vehicle` with the **Casual** tune and GTA's stock setups per vehicle class. The on-foot third-person camera and controls as the feel reference. Vehicle and town prefabs. | `@lawn/vehicle` (package); fork the driving glue and camera from `src/simdrive.ts`, `src/handling.ts`, `src/camera.ts` |
| **Packages** | `@lawn/gnome` (player and NPC gnomes), `@lawn/mp` (online), `@lawn/prefabs`, `@lawn/achievements`, `@lawn/depth`, `@lawn/music`, `@lawn/cloudsave` | As packages |

Dead Grid stays what it is: a sandbox and lab. Zombie work moves to GnomeZ 3.

## The world: the Fencelands

### Shape and boundary

The playable world is **the Fencelands**: a country of Tall One gardens, lanes, allotments, parks and waste ground that
the Tall Ones sealed with the Long Fence when the moss got out (see [Lore](#lore)). World generation always produces a
shape that explains its own edges:

| Shape preset | Edges |
|---|---|
| **Peninsula** | Sea on three sides, the Long Fence across the neck (the "fenced-off Florida") |
| **Fenced Basin** | The Long Fence all the way round, hills rising to it |
| **Island** | Sea all round; the Fence only along the harbour |
| **Coast and Fence** | One long coast, the Fence on the other three sides |

The sea is the Saltwater. Beyond the Fence and beyond the sea is **Beyond the Fence**: never shown, always talked about.
Later expansions can push the edge (a breach in the Fence, an island over the water) as long as the lore treats it as
beyond the Fence.

### Scale

Dead Grid scale: 1 tile = 2 m, a region is 2048 tiles (about 4 km), a chunk is 1024 tiles, the kernel window is 2048²
tiles (about 4 km across). World size is a preset:

| Preset | Regions | Size | Area | For |
|---|---|---|---|---|
| Standard | 16×16 | 66 km | about 4,300 km² | the default |
| Large | 32×32 | 131 km | about 17,000 km² | long worlds |
| Huge | 64×64 | 262 km | about 69,000 km² | Dead Grid's ceiling |

For reference, DayZ's Chernarus is about 225 km². On foot (about 1.5 m/s) a Standard world takes about 12 hours to
cross; by car (20 m/s) about 55 minutes.

### Tall landmarks in a gnome country

Gnomes live at gnome scale: their towns, roads, vehicles and buildings are gnome-sized, as in Gnome Theft Auto. The
Tall Ones' leftovers are the landmarks, at the scale DayG uses (1 Tall metre = 11 gm): a Tall greenhouse is a glass
cathedral, a garden shed is a fortress, a water butt is a reservoir, a dropped wheelbarrow is a ruin, a hosepipe is an
aqueduct. Canon fact 1 ("the world is a garden, seen from gnome height") holds at the largest scale; at street level it
is a gnome country.

### Full, not empty

The window (4×4 km around the players) is where people are. Target densities, tuned with the lab:

| Inside the window | Target |
|---|---|
| Living gnomes and goblins | 1,500–4,000 |
| Hatless | 2,000–10,000 (night and season swing it) |
| Animals | 500–2,000 |
| Bases, stashes, camps | 100–400 |
| Within 300 m of a player at any time | 20–80 agents |

Outside the window, chunk summaries carry the same densities at the chunk level, so the world you walk into has
been living, not waiting.

## Key sites: scripted content in a random world

### The idea

The map is random, but certain **key sites** exist in every world: big, hand-designed places with scripted content,
special loot, and a bonus for whoever holds them. Each world places them differently, builds their surroundings
differently, rolls their insides differently, and hands them to different factions. The player has to find them on a
crude map and get there. New sites are added as data, so the game grows by adding more of them.

### A site pack

| Field | What | Example: the Glasshouse |
|---|---|---|
| `id`, name, lore entry | | `glasshouse` |
| Footprint | size in tiles, flatness, water needs | 150×100 tiles, flat, within 1 km of fresh water |
| Placement rules | which third of the world, distance from spawns and other sites, biome, road class | northern half; at least 15 km from any spawn; arterial road access |
| Required | must every world have it? | yes |
| Fixed core | the hand-made part, the same in every world | the glass frame, the boiler house, the seed vault |
| Variable parts | rolled per world from pools | wing layout, which wings collapsed, entrance side, vignettes, loot |
| Starting state | who holds it at the start, its condition | random faction or none; boiler cold |
| Script | quest beats and triggers | restore the boiler; open the vault; the night the glass breaks |
| Ownership bonus | what the holding faction gets in the sim | +food output, unlocks greenhouses for the faction |
| Rumours | how players learn of it | radio, lore notes, NPC talk after cooperation, found maps |

### Placement and the guarantee

Generation order: shape and Fence → terrain and water → **key sites** → settlements → road graph → lots → nature.
Sites go in before towns so towns grow around them, and roads are routed so every site is reachable.

A seed-fuzz test (like Dead Grid's world tests) runs about 1,000 seeds and asserts that every required site is placed,
that its footprint fits its rules, and that it is reachable from every spawn both by road and on foot (bridges count).
That is how "random, but the big stuff is always accessible" becomes a guarantee rather than a hope.

### Sites in the simulation

A site is a special base with a claim area. The kernel already has bases, claims, territory pressure, war targets and
per-faction industry counters, so:

- A faction holding a site gets its bonus through the counters it already has (food, water, works, research, births).
- War-target choice weights a rival's sites by how much the attacker needs that bonus. Sites change hands through the
  same claim contest as any land.
- Player factions are ordinary kernel factions, so players take and hold sites by the same rules.
- Hatless pressure on a site scales with its fame (noise, lights, traffic), so holding one is never free.

### The first sites

| Site | Tall object | Ownership bonus |
|---|---|---|
| **The Glasshouse** | a Tall greenhouse | food output; greenhouses unlocked |
| **The Shed** | a Tall garden shed | metal works, weapons, vehicle parts |
| **The Water Butt** | a rain barrel on a stand | water for the region |
| **The Kiln** | a Tall pottery kiln | firing new gnomes: births up, a respawn point for the faction |
| **The Mast** | a Tall radio aerial | the faction's map is revealed; broadcasts; calls rallies |
| **The Fence Gate** | the one gate in the Long Fence, chained | rumours from Beyond the Fence; traders from outside |
| **The Grey Garden** | a Tall bed of citronella gone wild, grey with moss round its edge | **citronella**: the one thing the Hatless avoid, and the base of the serum (see [Citronella and the serum](#citronella-and-the-serum)) |

### The crude world map

Every player starts with a rough, hand-drawn map: the shape of the land, the Fence, the sea, a few big landmarks and
**fuzzy circles** where sites are rumoured to be. It does not show roads you haven't travelled. Exploring inks it in;
rumours shrink a site's circle; a found map inks in a whole area. Navigation is part of the game: landmarks, the sun,
roads, signposts.

The observer view (below) shows the whole truth. A player's map shows only what that gnome knows.

## The simulation

### Three tiers

The DayG simulation-LOD design on top of the Dead Grid kernel:

| Tier | Where | Rate | Engine |
|---|---|---|---|
| **Near** | 150–300 m around each player | 30 Hz | A real-time JS layer: steering, collision, sight and hearing cones, melee and shots, animation. Agents are promoted out of the kernel and written back each kernel tick. |
| **Window** | the 4×4 km kernel window | 1 Hz, in a Web Worker | The Dead Grid kernel, full tile sim |
| **World** | every other chunk | tiered cadence | Chunk summaries, sweeps and visits (Dead Grid's streamer) |

Kernel change: a per-agent control byte. 0 = the kernel runs it, 1 = the near tier runs it, 2 = a player controls it.
For anything but 0 the kernel skips the agent's decisions and movement but still applies needs, infection and death.
Players are tracked by the kernel's stable agent id (`AG_UID`), never by slot, and are never exported, synthesised or
dropped by a window shift or a visit.

### The clock

- **One world day = 24 real minutes.**
- The kernel ticks at 1 Hz, so a day is 1,440 ticks (Dead Grid: 200). Per-tick speeds already work out to walking pace
  (about 1.1 m/s), so they stay. Per-tick rates (hunger, thirst, infection, births, ageing, research, decay) are
  rescaled by 200/1440 as a starting point, then retuned in the lab against Dead Grid's current outcome curves, so the
  balance you like survives the slower clock.
- Resulting survival rhythm (starting targets): a meal about every 30 real minutes, water a bit more often, about 2
  real minutes from Exposed to past saving after a bite unless treated.
- Seasons: four seasons of 7 days each (a year is about 11 real hours).

### Time skipping and observing

The Dead Grid UI becomes GnomeZ 3's **Watch** mode: the 2D overlays, world map, faction tables, graphs and event log,
plus time warp (5x, 15x, 40x, and "skip a week", "skip a season", run at the kernel's top speed). You can watch a world
before your first life, between lives, or instead of playing. In online play time warp needs every player in Watch
mode or asleep (a vote).

When nobody hosts a world, it does not run. When a host loads it again, it can catch up the days that passed at the
world tier (an option, on by default for solo worlds).

## Folk and factions

### Gnomes and goblins

Two kinds of survivor share the Fencelands. Both are kernel humans with a **folk** flag:

| | Gnomes | Goblins |
|---|---|---|
| Made of | fired clay (canon) | cast concrete (draft, see lore) |
| Hats | a hat is who you are | no hats: big ears, hoods, bare heads |
| Moss | roots fast in cracks | roots slowly, but a goblin that turns is tough to put down |
| Repair | glue and glaze | patch with mortar |
| Society | the kernel's archetypes and ethos as in Dead Grid | the same rules, different starting weights: more nomads and raiders, more trading |

**Relations.** Factions of different folk start in distrust (the kernel's faction relation matrix starts negative).
Mixed-folk Prisoner's Dilemma encounters start at low trust. Relations climb through the existing diplomacy: **truce**
(no raids), **neutrality** (trade, no war), and rarely **friendship** (shared defence, mixed republics only at this
level). A player can broker steps up the ladder: gifts, escorts, keeping a truce when betrayal would pay.

Goblins are NPCs only for now (not playable, not available to take over).

### Factions and players

Kernel factions (up to 32 per window, republics up to 8) found, grow, claim land, war and fall exactly as in Dead Grid.
A player is an agent, so a player can join a faction, found one, lead one, or betray one. Player-led factions are
kernel factions with a player setting their policies and orders. See [Leading a society](#leading-a-society).

## Leading a society

Starting and growing a faction should not be hard: spend resources and recruit the right people, and you are on your
way. The challenge is keeping it alive, not getting permission to start. It is a little RimWorld, not all of it: you
set how the society grows and step in for the objectives you care about; the sim runs the rest.

### Founding

- **Found** at a spot you choose with a founding cost (mats, food, water) and at least a few recruits. No level or
  reputation gate. The kernel's founding rules apply to NPCs; a player pays instead.
- **Recruit** any NPC whose trust you have earned (cooperated in encounters, traded, helped). An offer (food, gear,
  safety, a role) moves trust; their archetype and personality decide what they value. Goblins can be recruited only
  once your faction has a truce with theirs.
- You can **take over** a faction's leader as a spawn, and start with their society.

### Rising inside a faction

Joining an NPC faction and climbing it should feel earned but reachable in a few in-game days of real effort.
The same rules run for NPCs, so NPC factions have their own successions, votes and coups to watch.

**Standing** (0–255 per member) is earned by deeds the faction can see, and lost by the opposite:

| Earns | Loses |
|---|---|
| giving food, water, mats, meds or Sourdraught to the stores | taking from the stores beyond your ration |
| putting down Hatless near the faction's land | running from a fight your squad is in |
| completing an order (a squad goal, an escort, a scouting run) | failing or abandoning an order |
| recruiting someone who stays | a recruit you brought deserting or betraying |
| defending a base or site when it is attacked | defecting against a faction member in an encounter |
| curing or saving a member (meds, Sourdraught, a carry) | being caught stealing, or attacking a member |

**Ranks** come from standing and from appointment:

| Rank | How | Can |
|---|---|---|
| Member | joined | follow policy, take orders |
| Trusted | standing 60+ | draw from the stores, recruit (if recruiting is open) |
| Officer | appointed by the leader (NPC leaders appoint the highest-standing Trusted for an empty role) | run a role: recruiting, a base, trade or a squad, within the leader's policies |
| Council | standing 150+ and an officer for 1+ day | vote in a Reckoning, stand as a candidate |
| Leader | succession, Reckoning, coup or founding | everything: policies, orders, appointments, diplomacy |

**Approval** (0–100 per faction) is the members' view of the leader, recomputed every in-game hour from things the
sim already tracks: food and water per head, deaths and desertions, battles won and lost, sites held and lost, and how
well the policies match the members' ethos and personalities.

**Four ways to the top:**

1. **Succession.** The leader shatters, turns or deserts: the Council member with the most standing takes over (ties
   go to the eldest). If the Council is empty, the highest-standing Trusted.
2. **Reckoning.** When approval falls below 35 for a full day, any Council member may call a Reckoning. Every member
   votes for the candidate they trust most (their Prisoner's Dilemma memory and trust in each candidate, plus the
   candidate's standing, plus how well the candidate's pledged policies match their own personality). A player
   candidate campaigns: gifts, deeds, and **pledges** (policy promises shown to voters; breaking one costs standing
   with everyone who heard it).
3. **Coup.** A Council member with enough **loyal** members (members whose loyalty points at them: earned by gifts,
   saves and leading them through orders) can seize the leadership by force. It always splits the faction: the old
   leader's loyalists leave and found a rival faction at war with the new one. Success needs more loyalists than the
   old leader keeps.
4. **Breakaway.** Any Trusted or higher can leave with whoever is loyal to them and found a new faction at once,
   paying the founding cost from what they carry. Relations with the old faction start hostile.

Loyalty is per member (whom they follow), separate from standing (how the faction sees them). Players see both on the
faction board: their own standing and rank, and a rough read of who is loyal to whom.

### Growing it your way: policies

Policies are knobs on the decisions the kernel already makes for every faction. Each has an **Auto** setting (the
kernel's own logic, as in Dead Grid), so a society left alone keeps running.

| Policy | Choices | Kernel hook |
|---|---|---|
| Size | population cap; recruit / pause / closed | founding and recruit checks |
| Who | recruit filters: archetypes (scavenger, builder, guard, trader), skills (handler, chemist, engineer), folk | the recruit check |
| Recruiting | you only / delegate to an officer / open (anyone with trust may join) | an officer agent runs recruit encounters |
| Work | priorities: scavenge, farm, guard, build, research, haul, trade | archetype and state weights |
| Rationing | normal / lean / feast; Sourdraught: hoard / ration / sell | faction stock rules |
| Stance | ethos (cooperative, fortified, raider), war stance (never / defend / opportunist), diplomacy per faction | `FAC_ETHOS`, war-target choice, relations |
| Expansion | grow claims / hold / pull back; target site | territory pressure, war target |
| Build | queue: walls, farms, works, clinics, towers, roads | the industry and road steps |

### Micromanaging an objective

When you want something specific, give orders, and the sim carries them out with its own agents:

- **Squads**: pick members (or "best N guards") and give an order: take a site, escort a caravan, clear a horde,
  scout a rumour, guard a place, raid a rival. Squad members follow orders until done or broken, then return to policy.
- **Officers**: name a gnome to run recruiting, a base, trade or a squad. Officers follow your policies when you're
  away.
- **Direct**: walk with a squad and lead it in person (the near tier runs them around you).

Everything ordered is visible on the faction board (a notebook in the world, the full UI on desktop and phone). A
society with no orders and every policy on Auto behaves like any kernel faction, so leaving it is always safe.

### What it needs in the kernel

A per-faction policy table (a few bytes per faction: caps, filters, priorities, stances), an order table (squads:
members by uid, goal, target), and an officer slot per role. Dead Grid's faction steps read the policy where they make
a choice today; Auto is the current behaviour, so Dead Grid's balance stays the default.

## Hatless and horror

- Kernel zombies are **Hatless**. Walker, Runner and Alpha become stages and roles: Spreading (slow walker), Rooting
  (fresh, fast), and herd leaders.
- The kernel's infection counter (0–250) maps to DayG's moss stages. Exposed is the window where meds still work, and
  the player's hat shows it.
- Speech follows DayG: Hatless are "put down", gnomes are "shattered". No gore: clay cracks and dust.
- **Horror comes from the sim:** music tension rises with real horde proximity read from the kernel; at night horde
  hearing goes up; gunfire leaves a noise trail herds follow; fog, rain and the wind bed follow region and weather;
  lanterns and fires make light and noise; radios carry atmosphere and site rumours.
- The near tier renders the Hatless with DayG's approach (the gnome model, hatless and mossed, no separate model).

### Citronella and the serum

The Grey Garden grows **citronella** (gnomes call it **sourgrass**). Nobody knows what the Grey Garden really is, or
why the moss rings it but never takes it. What everyone knows is what the citronella does:

| Use | Effect | In the sim |
|---|---|---|
| **Sourgrass bundle / torch** (carried, lit) | Hatless will not come within a few metres; they turn aside | a repel field: the kernel subtracts it from the scent the Hatless steer by, around the carrier |
| **Sourgrass candle / brazier** (placed) | a base or a camp edge Hatless walk round | a stamped repel field on tiles; burns down and needs restocking |
| **The Sourdraught** (the serum) | **delays** turning: the moss stops spreading for a while. It does not cure, it buys time. It is disgusting: drinking it costs hunger and thirst, and a gnome on it can't sprint for a while | infection counter frozen for N hours; repeat doses work less well |

The Grey Garden is the source, so it is the most fought-over site: everyone wants a supply line from it. The Hatless
don't go in, so its danger is other gnomes and goblins, not the moss. A faction that holds it can make the Sourdraught
and sell or ration it, which makes it a lever in diplomacy. Citronella grows only there (wild clumps elsewhere are rare
and small), so supply is the limit, not the recipe.

## Playing a life

### Spawning

| Way in | What |
|---|---|
| **Fresh gnome** | a new gnome at a random spawn, with little. Spawn difficulty can be picked: coast, inland, inside a horde region |
| **Take over** | pick any living NPC gnome (not goblins, for now) and become them: their inventory, group, home base, reputation, infection, everything. A bad character in a bad place is a challenge mode for free |
| **Kiln** | if your faction holds a Kiln, a freshly fired gnome at the Kiln |

### Dying

You shatter. Your body may rise as a Hatless with your gear (Dead Grid's turn chance). You go back to the spawn
screen, or to Watch mode, and can skip ahead before taking over someone else.

### Between lives

**Nothing carries over** from one life to the next: no items, skills or stats. What stays is outside the life:
the **chronicle** (every life, how long it lasted, what it did: factions joined, sites taken, gnomes saved or
betrayed), the world itself (your faction, your base, your Hatless), and achievements (cosmetics on the player's gnome,
in every game).

Later idea, not planned yet: a **sacrifice** mechanic, where a gnome gives something up at the end (a life spent at the
Kiln, an item left at the Grey Garden) to pass a little forward to the next life.

### Winning

There is no win. Stability is the goal: a base that holds, a faction that lasts, a site kept through a winter. Losing
should make a story: the chronicle, the world's event log, and your own Hatless walking off with your coat.

## Moving and driving

### On foot: free, with weight

The feel target is Gnome Theft Auto's third-person on foot, made heavier:

| Knob | Starting target |
|---|---|
| Top speeds | about 70% of GTA's on-foot speeds (walk, jog, sprint) |
| Accel | about 0.35 s to a walk, 0.8 s to a sprint |
| Turning | rate limited by speed: a sprinting gnome leans and arcs, it does not snap round |
| Stopping | a planted step, a short slide on wet ground |
| Slopes | uphill slows, downhill speeds and is harder to stop |
| Load | carried weight lengthens accel, shortens the sprint and changes the stride and lean |
| Freedom | free movement in all directions, vault low obstacles; climbing later |

Animation in the spirit of Death Stranding: weight shifts from foot to foot, feet planted on uneven ground, a lean
under load, a stumble when overloaded on a slope. This is gnome animation, so it is built in `@lawn/gnome` where every
game's gnome can use it, not as a one-off in the game. A cheap far-LOD gnome for crowds also belongs there.

### Driving: GTA Casual, exactly

Every ground vehicle drives with `@lawn/vehicle` using GTA's **Casual** tune and GTA's stock setup for its class. The
acceptance test is feel parity: the same vehicle on the same slope and corner behaves the same as in GTA (a test
drives a scripted course in both configs and compares the traces). The game supplies its own ground probe (the
kernel's elevation, smoothed so 2 m steps don't jolt the wheels) and its own collision (buildings, walls, trees).

In the sim, vehicles are found, not bought: wrecks in yards, garages and car parks, repaired with mats and parts, run
on **Black Dew** (petrol; the GTA lore's word), a new loot type. Vehicles are loud: engines leave a noise trail. NPC
factions with a Shed can field vehicles later.

At 20 m/s a chunk (2 km) passes in about 100 s. Chunk generation takes about 1.4 s and region generation about 6 s, so
streaming keeps up; expect a short hitch on each chunk eviction until admit work moves to a worker.

## Online

- **8 players by default, up to 16.** Not an MMO.
- **One player's browser hosts** (desktop): it runs the kernel in a worker and the near tier for every player. The
  relay server stays a relay (`@lawn/mp` rules). A phone can join, not host.
- **Clients rebuild the world from the seed** (generation is deterministic) and get deltas and nearby agent snapshots
  from the host, at a few Hz per player, interpolated (`@lawn/mp` `Interp`).
- **Each player's movement and driving are client-authoritative** (GTA's pattern); the host validates hits loosely.
- **Split windows, by default.** Players go wherever they like. The host runs one kernel window per cluster of
  players, each in its own worker (so on its own core), all ticking together at 1 Hz:
  - Players within about 1.5 km of each other share a window. A player who walks away splits off into a new window;
    two windows whose areas would overlap merge into one (with hysteresis so a player on the edge doesn't churn).
  - There is **one chunk store** on the host, the single truth. A chunk lives in at most one window at a time; split
    and merge use the streamer's existing evict and admit. The world-tier sweep runs once for the whole world.
  - Each window is a full kernel, 1,536 WASM pages (96 MB). Default cap: **4 windows** (about 400 MB on the host).
    Past the cap, the smallest clusters get a light window: the near tier around the player over world-tier summaries
    (fewer agents, no full tile sim) until a slot frees up. A later small-window kernel build (1024², about a quarter
    of the memory) can raise the cap.
  - Time warp needs every player to agree (Watch mode or asleep), wherever they are.
- **Persistence.** Worlds are saved by the host locally and in the cloud (DayG's owned-world pattern). Friends join a
  running world. A player who logs off leaves the world (their gnome is not lootable while away).

## Mobile

Touch for everything: a move stick, sprint and crouch buttons, use and attack, a vehicle mode with steer and pedal
buttons (as GTA's), the crude map full-screen. Portrait and landscape layouts with safe-area insets. Checked at 390×844.
Phones join; hosting needs a desktop.

## Keeping it full: the lab

Dead Grid's tools come along as the game's balance lab:

- **Headless worlds**: run a world for N days without rendering, at kernel speed.
- **Targets**: population curves, faction count and lifetime, wars per season, site turnover, Hatless pressure per
  region, the share of the world that is still dangerous after 30 days.
- **The optimizer** (Lab ML) tunes the kernel config against those targets.
- **Telemetry** from real games (how long lives last, how far players travel between sights of other agents) feeds the
  targets.

## Achievements (first ideas)

Survive 1, 7 and 28 days; cure an infection at Exposed; put down a herd leader; take over a gnome on their last legs
and survive a day; broker a truce with a goblin faction; hold a site through a winter; drive across the Fencelands;
reach the Fence Gate; watch a republic fall in Watch mode. Rewards as gear for the player's gnome.

## Lore

Recorded in `docs/lore/` (apocrypha setting):

- `the-fencelands` (place): the country inside the Long Fence.
- `the-long-greying` (event): the moss got out of Mossgrave into the Verge; the Tall Ones fenced off a whole country.
- `garden-goblins` (faction): the goblins, cast not fired, distrusted because they wear no hats.
- `the-grey-garden` (place): the citronella bed, sourgrass and the Sourdraught.
- Ruling R-293: citronella repels the Hatless; the Sourdraught delays turning, never cures.
- Ruling R-292: what GnomeZ 3 is in the lore, the order of the three games, and why it is called 3 (nobody knows).

## Phases (for the roadmap, not started)

| Phase | Done when |
|---|---|
| P0 Fork | `games/gnomez-3` exists with the forked kernel and world pipeline; Dead Grid's tests pass in the fork |
| P1 Fencelands | shape presets, the Fence, Tall landmarks; site placement and the seed-fuzz reachability test |
| P2 One gnome | the control byte, the 1 Hz clock and rescaled rates, the near tier, 3D terrain, buildings and gnomes around the player, on-foot movement with weight |
| P3 Survive | inventory and use, scavenging and search, Hatless and the moss stages, spawning, take over, death |
| P4 Horror | the forked DayG audio (tension, wind bed, radios), night, fog, lanterns |
| P5 Drive | `@lawn/vehicle` Casual, wrecks, repair, Black Dew, feel-parity test against GTA |
| P6 Sites | the site-pack format, the first sites with scripts and bonuses, the crude map and rumours |
| P7 Folk | goblins (NPC), relations ladder, player diplomacy |
| P8 Society | founding, recruiting, policies with Auto, officers, squads and orders, the faction board |
| P9 Online | host and clients, 8–16 players, split and merged windows, light windows past the cap, saves |
| P10 Watch | Watch mode, time warp, catch-up, the chronicle |

## Decided

- Goblins are NPCs only for now.
- Nothing carries between lives (a sacrifice mechanic may come later).
- The Grey Garden grows citronella: it repels the Hatless and makes the Sourdraught, which delays turning. What the
  Grey Garden really is stays open.
- Online play splits the world into windows per cluster of players by default.
- Founding a faction costs resources and recruits, nothing more. Policies with Auto, plus orders for objectives.

- Rising: standing from deeds, ranks (Member, Trusted, Officer, Council, Leader), approval, and four routes to the top
  (succession, Reckoning, coup, breakaway). NPC factions run the same politics.

## Open questions

- The sacrifice mechanic, if it comes.
- How many windows a typical host can really run at 1 Hz (measure in P9).
