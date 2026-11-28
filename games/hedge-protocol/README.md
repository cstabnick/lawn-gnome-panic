# Metal Gnome

An original top-down stealth game. The New Neighbours over the back fence are the Neatline, a military gnome outfit,
and they have built the **Metal Gnome**, a riding mower on two legs that can step over any fence. Your own gnome
(from the Gnome Creator) swims in through the storm drain in an infiltration mask, pulls it off once ashore, and
sneaks through five areas: the Culvert, the Patio, the Tool Shed, the Greenhouse and the Turf Pit, where the
Metal Gnome is the boss.

- Fixed high-angle follow camera, trooper vision cones, suspicion → **Alert** → **Evasion** → back to sneaking.
- Crawl (smaller view range), stand still as a lawn ornament (troopers ignore statues unless close), throw pebbles to
  draw troopers off, bonk them from behind. Keycard doors, security cameras, glaze rations.
- Hide fast: crawl through tall grass and a trooper walks right past; duck under an upturned flower pot with the act
  button (a trooper who watched you do it lifts the pot). Troopers walk set loops and stop to look at set spots; a
  chasing trooper goes to where he last saw you, so breaking the line of sight ends an alert.
- Radio calls with talking heads (Gaffer Bramblewick, Tansy Wirewick) and scripted cutscenes with mutter voices.
- Boss: dodge the stomp ring, blade sweep and charge; after each attack the exhaust vent opens: throw pebbles into it.

## Run

```sh
npm run dev -w games/hedge-protocol     # http://localhost:5210
npm run build -w games/hedge-protocol
npm test -w games/hedge-protocol
```

URL shortcuts: `?stage=drain|patio|shed|greenhouse|pit` starts a stage, `?scene=<id>` plays a cutscene (`opening`,
`patio-intro`, `shed-intro`, `greenhouse-intro`, `pit-intro`, `ending`), `?skip` skips cutscenes, `?touch=1` forces
touch controls.

## Controls

| Action | Keyboard | Gamepad | Touch |
|---|---|---|---|
| Move | WASD / arrows | left stick | left-side joystick |
| Crawl (toggle) | C | B | CRAWL |
| Stand still as an ornament (hold) | Q | LB / RT | STILL |
| Bonk / use door / hide under a pot / come out | E / Space | A | BONK (relabels to OPEN, HIDE, LEAVE) |
| Throw pebble | F | X | THROW |
| Radio | R | Y | RADIO |
| Pause | Esc / P | Start | II |

## Code map

| Path | What |
|---|---|
| `src/types.ts`, `src/config.ts` | Shared types and every tuning number |
| `src/sim/` | Pure simulation: `stages.ts` (grids), `grid.ts`, `world.ts`, `guards.ts` (vision + alert phases), `boss.ts` |
| `src/view/` | three.js: `stageView.ts`, `actors.ts` (gnomes, cones, marks), `bossView.ts` (the Metal Gnome) |
| `src/cutscene/` | `script.ts` (format), `director.ts` (player), `scenes.ts` (the story) |
| `src/radio/calls.ts`, `src/ui/radio.ts` | Radio call text and the talking-head panel |
| `src/ui/hud.ts`, `src/ui/menus.ts`, `src/input.ts`, `src/audio.ts` | HUD + radar, screens, keyboard/pad/touch, synth audio and voices |
| `src/cast.ts`, `src/achievements.ts` | Characters; achievement wiring |

Online play: not yet. It is a scripted single-player story; co-op sneaking would double the size. Party slice: later
(see `packages/party/README.md`). Lore: `docs/lore/entries/apocrypha/` (`the-neatline`, `lawnstrider`, ...).
