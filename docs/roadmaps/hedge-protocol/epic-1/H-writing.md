Epic: 1 (Hedge Protocol foundation fill)
Depends on: none

## Environment (same for every issue)
- Repo root: `C:\Users\cstab\Documents\gaming` (Git Bash). If `node` is not found: `export PATH="/c/Program Files/nodejs:$PATH"`.
- The game is `games/hedge-protocol`: Vite + TypeScript + three.js 0.187, an original top-down stealth game. The player's
  gnome sneaks into the New Neighbours' yard, held by a military gnome outfit called **the Neatline** (Commandant Sodwell),
  to stop the **Lawnstrider**, a two-legged walking lawn mower that can step over any fence.
- All shared types are in `games/hedge-protocol/src/types.ts`, tuning numbers in `src/config.ts`, grid helpers in
  `src/sim/grid.ts`, the cast in `src/cast.ts`, the cutscene format in `src/cutscene/script.ts`. Read them; do not edit
  them (the planner owns them). `src/app.ts` wires everything; do not edit it either.
- Every other module exists as a STUB with its final exported signature. Twelve other workers are filling the other
  stubs at the same time. Edit ONLY the files this issue lists. Keep every exported signature of your file exactly as the
  stub has it (you may add exports).
- Check your work with `npx tsc --noEmit -p games/hedge-protocol` from the repo root (safe while others edit). If it
  fails ONLY in a file you do not own, ignore that error and say so in your report. If your issue adds a test, run it
  with `npx vitest run <path>` from `games/hedge-protocol`. Do not run `vite build`, do not start a dev server, do not commit.
- Simulation files (`src/sim/*`) are pure: no three.js, no DOM, no `window`.
- Mobile matters: every UI target at least 44 px, works in a 390x844 portrait viewport, respects
  `env(safe-area-inset-*)`. UI modules append their own container to the `ui` element they are given; never restyle or
  hide `#ui` itself.
- All names, story and dialogue are original. Do not reference other video games or their characters.


## Goal
The story: every cutscene script in `games/hedge-protocol/src/cutscene/scenes.ts` and every radio call in
`games/hedge-protocol/src/radio/calls.ts`, written in the dry, grumbly one-liner voice of the repo's Gnome Blackjack.

## Read first
- `games/hedge-protocol/src/cutscene/script.ts`: the scene format (every step kind; positions are 'mark:<name>' or [x,z]).
- `games/hedge-protocol/src/cast.ts`: who exists (`player` = the player's gnome, callsign Thimble; `gaffer`; `tansy`;
  `sodwell`; `trooper`; `lookout`).
- `games/gnome-blackjack/src/banter.ts` lines 18-120: the voice to copy. Short lines (under ~90 characters), dry,
  grumpy, homely garden detail (mushrooms, worms, glaze, chips in the clay, hats), one joke per line, no swearing.
- `docs/lore/canon.md`: gnomes are fired clay (they chip and crack, never bleed); mowers are the great terror; a gnome
  without a hat is hiding something; the Tall Ones are never seen; acorns are treasure.
- `games/hedge-protocol/src/cutscene/scenes.ts` and `src/radio/calls.ts`: the stubs.

## The story (write it in your own words)
The New Neighbours moved in over the back fence: a military gnome outfit called the Neatline, run by Commandant
Sodwell, who thinks every garden should be cut to regulation length. In their yard they have built the Lawnstrider, a
mower on two legs that can step over any fence. Gaffer Bramblewick (old, gruff, retired from the hedge wars, gives
orders over the radio) and Tansy Wirewick (quick, cheerful gadget and map gnome) send in Thimble, the player's gnome,
alone, through the storm drain. Thimble arrives in a black infiltration mask with the hat tucked under it, and pulls the
mask off once ashore: the hat springs up (canon: a gnome without a hat is hiding something; Gaffer should get a line
about it). Thimble sneaks across the patio, finds a keycard in the tool shed, overhears Sodwell's speech in the
greenhouse (the plan: walk the Lawnstrider over every fence at dawn and mow the whole street "neat"), and faces the
Lawnstrider in the Turf Pit. Ending: the Lawnstrider topples; Sodwell climbs out and flees over the fence vowing to
return; Gaffer and Tansy radio in; dawn; title card. Keep it small and funny, with one honest beat (Gaffer once lost a
garden to a mower).

## Change
`games/hedge-protocol/src/cutscene/scenes.ts`: `export const SCENES: Record<string, SceneScript>` with exactly these ids:
- `opening` (set 'drain', ~60-90 s): title card 'HEDGE PROTOCOL' / 'Next door, after dark'; wide orbit over
  'mark:overlook'; two troopers (actor ids `t1` cast 'trooper' at 'mark:guardA', `t2` cast 'lookout' at 'mark:guardB')
  trade 3-4 bored banter lines, then walk off to 'mark:guardExit' (async); cut to the water at 'mark:emerge': the player
  actor (id `you`, cast 'player', `masked: true`, `hidden: true`, at 'mark:emerge') spawns and `emerge`s, walks to
  'mark:land'; radio exchange with Gaffer and Tansy (they are not on stage: give them actors with `hidden: true` at any
  mark, and `say` with `radio: true`); close-up dolly on `you`, `unmask` (the reveal), a line or two about the hat;
  Tansy explains: Crawl, stand still as a lawn ornament (troopers ignore garden statues unless close), throw pebbles to
  distract, bonk from behind; end on a `cam` `{kind:'game'}`.
- `patio-intro` (set 'patio', 15-25 s): Tansy over the radio while the camera dollies over 'mark:lights'.
- `shed-intro` (set 'shed', 20-35 s): from 'mark:peek', the player overhears two troopers at 'mark:talkA'/'mark:talkB'
  near 'mark:door' grumbling that the door needs the keycard and someone left it in the side room.
- `greenhouse-intro` (set 'greenhouse', 40-60 s): Sodwell at 'mark:sodwell' addresses troopers at 'mark:troopA/B/C';
  the player watches from 'mark:hide'. The plan is revealed; troopers salute (gesture 'salute').
- `pit-intro` (set 'pit', 30-45 s): mower actor (id `mower`, cast 'mower') at 'mark:mower'; Sodwell beside it at
  'mark:sodwell' climbs in (walk into the mower position, then `hide`); `mower` actions 'rise', 'rev', 'stomp' with
  `shake`; 2-3 exchanged lines; music 'boss' at the end.
- `ending` (set 'pit', 40-60 s): the mower actor stands at 'mark:mower' (it is "down"; do a `shake` and `sfx('stomp')`),
  Sodwell appears beside it, says a parting line and walks off to 'mark:fence' and hides; radio with Gaffer and Tansy;
  music 'ending'; title 'MISSION COMPLETE' / 'The street sleeps uncut'.
Every actor's `at` uses only these marks: drain: emerge, land, guardA, guardB, guardExit, overlook, player; patio:
player, lights; shed: player, talkA, talkB, door, peek; greenhouse: player, sodwell, troopA, troopB, troopC, hide; pit:
player, mower, sodwell, fence. Shots use `offset`/`from`/`to` relative to the subject (e.g. close-up `[0, 1.1, 2.2]`
with lookHeight 0.7; wide `[0, 9, 9]`).

`games/hedge-protocol/src/radio/calls.ts`: `RADIO` with these ids (2-6 lines each, alternating speakers, `who` is a CastId):
'drain-start', 'drain-pebbles', 'drain-guards', 'patio-start', 'patio-camera', 'shed-start', 'shed-key', 'shed-door',
'greenhouse-start', 'greenhouse-ration', 'pit-start' (how to beat it: dodge the stomp ring, the blade sweep and the
charge; the exhaust vent pops open after each attack; throw pebbles at it then), and the hints 'hint-drain',
'hint-patio', 'hint-shed', 'hint-greenhouse', 'hint-pit' (Tansy or Gaffer repeat the stage's tip in a fresh way).
`RADIO_HINTS = { drain: 'hint-drain', patio: 'hint-patio', shed: 'hint-shed', greenhouse: 'hint-greenhouse', pit: 'hint-pit' }`.
Keep `RadioLine`, `RadioCall` exported as they are. Controls named in lines must be generic ("crawl", "the ornament
pose", "throw") not specific keys.

Also `games/hedge-protocol/src/cutscene/scenes.test.ts` (new, vitest): every scene's `set` is a StageId or 'none';
every step's `who` is a declared actor id; every `'mark:x'` used is in the allowed list for that scene's set (paste
the list above into the test); every RADIO call has >= 2 lines with non-empty text under 120 characters; every
`RADIO_HINTS` value exists in `RADIO`; all 6 scene ids and all 16 call ids exist.

## Contract
`export const SCENES: Record<string, SceneScript>`; `export interface RadioLine { who: CastId; text: string }`,
`export interface RadioCall { id: string; lines: RadioLine[] }`, `export const RADIO: Record<string, RadioCall>`,
`export const RADIO_HINTS: Record<string, string>`.

## Done when
- `npx vitest run src/cutscene/scenes.test.ts` (from `games/hedge-protocol`) passes.
- `npx tsc --noEmit -p games/hedge-protocol` has no errors in your files.

## Out of scope
`src/cutscene/director.ts`, `src/cutscene/script.ts`, `src/cast.ts`, `src/sim/stages.ts`, `docs/lore` (the planner writes lore).
