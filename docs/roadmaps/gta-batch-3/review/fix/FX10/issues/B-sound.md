Epic: FX10 wave 1 - B Pardonlin's sound: the steeple bell on the hour, and every district heard (G2#17, G2#18)
Depends on: none

## Environment
Read `docs/roadmaps/gta-batch-3/review/fix/FX10/common.md` first. It applies in full.

## Goal
The bell tolls from the Grand Platz (where there is no steeple) three times every 90 s, heard 400 m away. After this
issue it rings from the steeple of the Church of the Second Helping at (-1537, 335) on the in-game hour, the number of
tolls set by the hour, with a late extra toll as a joke ("the bell is on a go-slow"). The Left Bank, the Jardin, the
Little Gardens, Basin Quay and the streets get their own sounds.

## Read first
- `pardonlin/sound.ts` (SOUND_SPOTS, RANGE, GAIN, `fire`, the pending tolls; `createPardonlinSound(opts)` now takes
  `{ phase?: () => number }`, the world clock: app.ts passes it), `pardonlin/sounds.recipes.ts` (procedural recipes,
  `PEAK_MAX`), `pardonlin/sound.test.ts`, `pardonlin/clock.ts` (`hourOfPhase`).
- `sound/synth.ts` (`burst`, `tone`, `voiced` and whatever else it exports), `sound/bus.ts` (`playAt`, `registerSound`).
- Coordinates: Opera stage door (-1668, -108); Beetle Market (-1733, 150) (stalls x -1762..-1700, z 117..248); a Left
  Bank bistro terrace (find one: `grep -n "euro-bistro" pardonlin/districts/leftBank.ts` or use the Boulevard,
  x about -1712, z -60..60); the Jardin fountain (-1510, -720) and Hubert Secateur the pruner (resident `pl-gd-pruner`
  in `pardonlin/districts/gardens.ts`); the Little Gardens allotments (x -1495..-1405, z 515..885); Basin Quay
  (-1500, 1030); the Rue Haute (x -1462, z -400..400); the Hatwheel (-1555, -30).

## Change
- `pardonlin/sound.ts`:
  - The bell spot moves to (-1537, 335). A pure, exported schedule:
    `export function bellTolls(prevPhase: number, phase: number): { tolls: number; late: boolean } | null`: non-null
    when an in-game hour or half hour was crossed between the two phases (handle wrap-around at 1 -> 0). On the hour:
    `tolls` = the 12-hour count (1..12), `late` true (after the counted tolls, one extra toll comes about 3 s late). On
    the half hour: one toll, `late` false. Quiet hours: nothing from 21:30 to 07:00 (night: the bell is on strike).
    Tolls 1.1 s apart. Range 260 m, gain as today. The bell still rings (quieter) when the player is indoors.
    The 90 s timer goes. Note an in-game hour is 15 real seconds: keep the bell from sounding like an alarm (soft gain
    beyond 120 m is fine).
  - New spot kinds and spots: 'market' (haggling chatter + a stall's hand bell, Beetle Market, two spots), 'cello' (a
    cello practising badly, the same phrase going wrong in a new place each time, at the stage door), 'leftcafe' (cups
    and murmur on a Left Bank terrace; can reuse the café recipes), 'shears' (snip-snip, near the pruner), 'fountain'
    (a trickle loop as short one-shots, Jardin), 'allotment' (a watering can pour, and a tinny radio playing a few notes:
    two spots), 'quay' (rigging clinks and gulls, Basin Quay), 'bicycle' (a bicycle bell ring-ring, three spots on the
    Rue Haute, one on the Hatwheel). Ranges 25-45 m, gaps that feel natural (a bike bell every 8-20 s per spot, a gull
    every 6-15 s). At night most go quiet as today (the fountain and the rigging keep going).
- `pardonlin/sounds.recipes.ts`: new recipe ids (prefixed `pl-`) for the new sounds: e.g. 'pl-haggle',
  'pl-stall-bell', 'pl-cello', 'pl-shears', 'pl-fountain', 'pl-watering', 'pl-radio', 'pl-rigging', 'pl-gull',
  'pl-bike-bell'. Procedural only (no audio files), peaks under PEAK_MAX. Listen to nothing: make each one simple and
  recognisable from its shape (a bike bell: two bright metallic pings; a gull: a falling squawk; shears: two short
  noise clicks).
- `pardonlin/sound.test.ts`: tests for `bellTolls` (13:00 -> 1 toll + late; 12:00 -> 12; 12:30 -> 1, not late;
  02:00 -> null; wrap-around 0.999 -> 0.001; no crossing -> null), every new spot inside Pardonlin, every kind has a
  RANGE and GAIN.

## Contract
- `createPardonlinSound(opts?: { phase?: () => number })` and `PardonlinSound.update(dt, px, pz, night, inside)` keep
  their signatures (app.ts). Do not touch `pardonlin/speakers.ts` or Radio Adagio (GR10 keep list).

## Done when
- `npx tsc --noEmit -p games/gnome-theft-auto` passes; `npx vitest run src/pardonlin` passes (from the game folder).
- Load http://localhost:5510/?at=-1537,320,3.14 (or any spot) in a browser with puppeteer if you can and confirm no
  console errors from the sound module (a headless browser plays nothing; an error-free load is enough).

## Out of scope
Every file except `pardonlin/sound.ts`, `pardonlin/sounds.recipes.ts` and `pardonlin/sound.test.ts`.
