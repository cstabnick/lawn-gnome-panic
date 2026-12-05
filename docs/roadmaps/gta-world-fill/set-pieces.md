# Scripted set-piece quests: chases where you shoot from the passenger seat, and more like them

Request (user): quests where you are chased and you shoot as a passenger; more scripted, silly set-pieces to play through;
they should carry character development. Driving around can deliver exposition while there is something to say or listen to.
Reference: the in-engine trailer in the Gnomeplex Cinema (`src/cutscene/`, opened from Club Gnome).

## What already exists (to confirm in code before writing issues)
- Chase quests: `chase-follow` and `followWatchdog.ts` (quests/objectivesDrive.ts). The player follows a leader.
- Passenger and gunfire: `player.ts`, `gunHold.ts`, `gun` and `gta-getaway.ts` (a party slice). The passenger-seat shot is the thing to check.
- Street events with scripts: `src/events/` (`director.ts`, `kit.ts`, `catalog/*.ts`). A scripted event is an `EventDef` with `start(kit, at)`.
- Cutscene scripts: `src/cutscene/` (scenes, actors, director). The trailer is one of them.

## Epic S1: passenger chase (Engine + Story)
- A "gunfight from the passenger seat" objective kind: the player sits in a seat (`seatPos`, `mount.ts`), the driver is an
  NPC, and enemy cars chase. The player aims and fires with the existing gun, on touch and keyboard (and controller where
  supported). The driver keeps driving on a route the player does not steer.
- Two or three quest uses, silly and character-led (one ends with the chaser giving up, one with a bet, one with a
  sales-pitch on the radio). Lore: `npm run lore -- find <word>` and the game's settings.
- Checks: `npm test -w games/gnome-theft-auto`; `bash tools/smoke.sh`; a passenger-shot check at 390x844 in landscape and
  portrait.

## Epic S2: scripted street and car set-pieces (Content + Engine)
- 12–20 new `EventDef`s in the event catalog, with a short story each (a robbery in progress, a wedding car that broke down,
  a pursuit of a runaway goat, a townsgnome racing to a bench). Each one has a twist and a payoff, and at least one
  introduces a character the player meets again.
- Driving exposition: radio and comms lines that play while driving, pick up a thread from earlier quests, and reward
  listening. Use the existing radio/comms system (`src/radio/`, comms).

## Epic S3: character threads (Story)
- Each set-piece adds a line to one character's arc (a `persona` file in `src/anim/persona.ts` or the story bible), so
  the cast grows over the game. Record new names in `docs/lore/` before use.

## Order and checks
S1 first (the passenger shot is the new mechanic). S2 and S3 after S1 lands. Every epic: build, tests, smoke, phone check.
